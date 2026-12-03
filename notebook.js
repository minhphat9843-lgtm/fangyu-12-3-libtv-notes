(() => {
  const frame = document.querySelector('.film-opening iframe');
  const opening = document.querySelector('.film-opening');
  const chapters = document.getElementById('chapters');
  const panels = [...chapters.querySelectorAll('.chapter-panel')];
  const tabs = [...chapters.querySelectorAll('.chapter-links button')];
  let active = 0;
  function select(index) {
    active = (index + panels.length) % panels.length;
    chapters.dataset.selected = String(active);
    chapters.dispatchEvent(new CustomEvent('chapterselect', { detail: active }));
    panels.forEach((panel, i) => { panel.hidden = i !== active; });
    tabs.forEach((button, i) => button.setAttribute('aria-pressed', String(i === active)));
    chapters.querySelector('output').textContent = String(active + 1).padStart(2,'0') + ' / 04';
  }
  tabs.forEach((b, i) => b.addEventListener('click', () => select(i)));
  chapters.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => select(active + Number(b.dataset.step))));
  chapters.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    select(active + (e.key === 'ArrowRight' ? 1 : -1));
    tabs[active].focus({preventScroll:true});
  });
  let touch;
  chapters.addEventListener('touchstart', e => {touch = e.changedTouches[0];}, {passive:true});
  chapters.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX, dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.3) select(active + (dx<0?1:-1));
    touch = null;
  }, {passive:true});
  const readingIds = ['course', 'slides', 'myth', 'interview'];
  const sections = readingIds.map(id => document.getElementById(id));
  function route() {
    const id = location.hash.slice(1);
    // Preserve bookmarks from earlier versions of the notes.
    const aliases = { originals: 'myth-original', top: 'chapters' };
    const target = document.getElementById(aliases[id] || id);
    const owner = target?.closest('main > section');
    const index = owner?.id === 'review' ? 3 : sections.indexOf(owner);
    document.body.classList.toggle('is-reading', index >= 0);
    for (const section of sections) {
      section.hidden = section !== sections[index];
      if (section.hidden) section.querySelectorAll('video,audio').forEach(player => player.pause());
    }
    document.getElementById('review').hidden = index !== 3;
    document.querySelectorAll('.bar nav a').forEach(link => {
      if (link.hash === '#' + readingIds[index]) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    });
    if (index >= 0) select(index);
    if (target && (index >= 0 || id === 'chapters' || id === 'top')) {
      let ancestor = target.parentElement;
      while (ancestor) {
        if (ancestor.tagName === 'DETAILS') ancestor.open = true;
        ancestor = ancestor.parentElement;
      }
      target.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  window.addEventListener('hashchange',route);
  route();
  window.addEventListener('message', e => {
    if(e.source !== frame.contentWindow || e.origin !== location.origin || e.data?.scope !== 'libtv-opening') return;
    if(e.data.type==='chapters' && window.scrollY < opening.offsetHeight) location.hash='chapters';
  });
  const observer = new IntersectionObserver(entries => {
    if(entries[0].isIntersecting) {
      if (!frame.hasAttribute('src')) frame.src='opening.html?v=marimba-4ff2b493';
    } else if (frame.hasAttribute('src')) {
      frame.removeAttribute('src');
    }
  });
  observer.observe(opening);
})();

(() => {
  const covers = [...document.querySelectorAll('.story-span')];
  const near = new Set();
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const clip = document.querySelector('.shot-scrub');
  const scrubBox = clip.closest('.shot-player');
  let frame = 0;
  let wantedTime = 0, requestedTime = -1;
  let loading = false, manual = false;
  function takeManualControl() { manual = true; }
  for (const event of ['pointerdown', 'keydown', 'play']) {
    clip.addEventListener(event, takeManualControl, { capture: true });
  }
  async function loadScrub() {
    if (loading || manual) return;
    loading = true;
    if (location.protocol !== 'file:') {
      try {
        const response = await fetch(clip.currentSrc || clip.src);
        if (response.ok) {
          const blob = await response.blob();
          if (manual) return;
          clip.src = URL.createObjectURL(blob);
        }
      } catch { /* Fall back to the local media URL. */ }
    }
    if (!manual) { clip.preload = 'auto'; clip.load(); }
  }
  function seek() {
    if (manual || !motion.matches || clip.seeking || !Number.isFinite(clip.duration)) return;
    const time = Math.min(.5 + wantedTime * (clip.duration - .6), clip.duration - .1);
    if (Math.abs(requestedTime - time) <= 1 / 24) return;
    requestedTime = time;
    clip.currentTime = time;
  }
  clip.addEventListener('loadeddata', seek);
  clip.addEventListener('seeked', () => {
    if (!manual && motion.matches) clip.removeAttribute('poster');
    seek();
  });
  function paint() {
    frame = 0;
    if (!motion.matches) return;
    for (const cover of near) {
      if (cover === scrubBox) {
        if (!manual) {
          const bounds = cover.getBoundingClientRect();
          wantedTime = Math.max(0, Math.min(1, (innerHeight - bounds.top) / (innerHeight + bounds.height)));
          loadScrub();
          seek();
        }
        continue;
      }
      const screen = cover.firstElementChild;
      const rect = cover.getBoundingClientRect();
      const stickyTop = parseFloat(getComputedStyle(screen).top) || 0;
      const progress = Math.max(0, Math.min(1, (stickyTop - rect.top) / Math.max(1, rect.height - screen.offsetHeight)));
      cover.style.setProperty('--pass', progress.toFixed(4));
    }
  }
  function schedule() {
    if (motion.matches && near.size && !frame) frame = requestAnimationFrame(paint);
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) near.add(entry.target);
      else near.delete(entry.target);
    }
    schedule();
  }, { rootMargin: '160px 0px' });
  covers.forEach(cover => observer.observe(cover));
  observer.observe(scrubBox);
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  motion.addEventListener('change', schedule);

  if (!CSS.supports('animation-timeline: view()') || !CSS.supports('animation-range: entry 0% cover 30%')) {
    const reveal = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !motion.matches) continue;
        const media = target.matches('img,video');
        target.animate([
          { opacity: media ? .5 : .35, transform: media ? 'translateY(14px) scale(.96)' : 'translateY(18px)' },
          { opacity: 1, transform: 'none' }
        ], { duration: 520, easing: 'ease-out' });
        reveal.unobserve(target);
      }
    });
    document.querySelectorAll('main > section :is(h3,h4,figcaption,figure img,video[controls]), main > section > :is(p,aside)').forEach(el => reveal.observe(el));
  }
})();
