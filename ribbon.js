// A folded, two-sided ribbon for each chapter in the selector.
(() => {
  const stage = document.querySelector('.ribbon-stage');
  const catalog = stage.parentElement;
  const ctx = stage.getContext('2d');
  if (!ctx) return;
  const tau = 2 * Math.PI;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forms = [
    [1, .21, 2, .42, -.33], [2, .08, 3, .22, .17],
    [3, .22, 2, .48, -.14], [2, .27, 1, .68, -.56]
  ];
  let width = 0, height = 0, frame = 0, visible = false, phase = 0, last = 0;
  let rotation = 0, selected = 0, targetRotation = 0;
  function draw() {
    ctx.clearRect(0, 0, width, height);
    const compact = width < 760;
    const size = Math.min(compact ? width * .30 : width * .192, height * (compact ? .20 : .36));
    const cx = width * (compact ? .57 : .73), cy = height * (compact ? .30 : .49);
    const [twist, pulse, waves, lift, tilt] = forms[selected];
    const faces = [];
    const N = 110, M = 7;
    function vertex(i, j) {
      const a = i / N * tau, u = (j / M - .5) * .74;
      const b = twist * a / 2 + phase * .35 + .6;
      const r = 1 + pulse * Math.cos(waves * a + .2) + u * Math.cos(b);
      const x = r * Math.cos(a), y = r * Math.sin(a);
      const z = lift * Math.sin(waves * a + phase * .24) + u * Math.sin(b);
      const yaw = rotation + phase * .14;
      const xx = x * Math.cos(yaw) - y * Math.sin(yaw);
      const yy = x * Math.sin(yaw) + y * Math.cos(yaw);
      const py = yy * .53 - z * .848, depth = yy * .848 + z * .53;
      const k = size * 4.8 / (4.8 - depth);
      return [cx + k * (xx * Math.cos(tilt) - py * Math.sin(tilt)), cy + k * (xx * Math.sin(tilt) + py * Math.cos(tilt)), depth];
    }
    let left = Array.from({length:M+1}, (_, j) => vertex(0, j));
    for (let i = 0; i < N; i++) {
      const right = Array.from({length:M+1}, (_, j) => vertex(i+1, j));
      for (let j = 0; j < M; j++) faces.push([left[j],right[j],right[j+1],left[j+1],i,j]);
      left = right;
    }
    faces.sort((a,b) => (a[0][2]+a[2][2])-(b[0][2]+b[2][2]));
    for (const [a,b,c,d,i,j] of faces) {
      const front = (b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]) > 0;
      const light = .5+.5*Math.sin(i/N*tau*2+rotation+phase*.3+j/M*.54);
      const color = front
        ? 'hsl('+ (40+8*light) +' 64% '+ (49+41*light) +'%)'
        : 'hsl(236 73% '+ (30+33*light) +'%)';
      ctx.fillStyle=color; ctx.strokeStyle=color; ctx.lineWidth=.65;
      ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]);
      ctx.lineTo(c[0],c[1]); ctx.lineTo(d[0],d[1]); ctx.closePath();ctx.fill();ctx.stroke();
      if(j===0 || j===M-1) {
        const e = j===0?a:d, f = j===0?b:c;
        ctx.beginPath();ctx.moveTo(e[0],e[1]);ctx.lineTo(f[0],f[1]);ctx.strokeStyle='#e8d590';ctx.lineWidth=.85;ctx.stroke();
      }
    }
  }
  function tick(time) {
    frame = 0;
    if (!visible || document.hidden) return;
    const delta = last ? Math.min((time-last)/1000,.07) : 0;
    last = time;
    if (!reduced.matches) phase += delta;
    rotation += (targetRotation-rotation)*(reduced.matches?1:Math.min(1,.05+delta*3));
    draw();
    if (!reduced.matches) frame=requestAnimationFrame(tick);
  }
  function request() {
    if (visible && !document.hidden && !frame) {last=0;frame=requestAnimationFrame(tick);}
  }
  new ResizeObserver(() => {
    width=stage.clientWidth;height=stage.clientHeight;
    const pixelRatio=Math.min(devicePixelRatio||1,1.6);
    stage.width=Math.round(width*pixelRatio);stage.height=Math.round(height*pixelRatio);
    ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);request();
  }).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request();}).observe(stage);
  catalog.addEventListener('chapterselect', e=>{selected=e.detail;targetRotation=selected*1.18;request();});
  reduced.addEventListener('change',request);
  document.addEventListener('visibilitychange',request);
  selected=Number(catalog.dataset.selected||0);targetRotation=selected*1.18;
})();
