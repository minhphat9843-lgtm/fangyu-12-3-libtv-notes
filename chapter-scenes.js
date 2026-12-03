// Animate the four illustrated poses in their own image coordinates.
(() => {
  const chapters = document.getElementById('chapters');
  const scenes = [...chapters.querySelectorAll('.chapter-scene')];
  const images = scenes.map(scene => scene.querySelector('img'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;

  const vertex = `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = position * vec2(.5, -.5) + .5;
      gl_Position = vec4(position, 0., 1.);
    }`;
  const fragment = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D portrait;
    uniform float time;
    uniform int chapter;
    float region(vec2 p, vec2 center, vec2 radius) {
      vec2 d = (p - center) / radius;
      return exp(-dot(d, d)*1.8);
    }
    vec2 turn(vec2 p, vec2 center, float angle) {
      vec2 d = p-center;
      float s = sin(angle), c = cos(angle);
      return center + vec2(c*d.x - s*d.y, s*d.x + c*d.y);
    }
    vec2 reel(vec2 p, vec2 center, float radius) {
      float inside = 1. - smoothstep(radius*.79, radius, distance(p,center));
      return mix(p,turn(p,center,time*1.4),inside);
    }
    void main() {
      vec2 p = uv;
      float breath = sin(time*1.65);
      if (chapter == 0) {
        // The reels turn while the operator leans into the stationary camera.
        p -= vec2(.014,.006)*breath*region(uv,vec2(.54,.19),vec2(.23,.27));
        p -= vec2(.012,-.005)*sin(time*1.65-.5)*region(uv,vec2(.44,.31),vec2(.16,.16));
        p = reel(p,vec2(.289,.095),.044);
        p = reel(p,vec2(.374,.084),.043);
      } else if (chapter == 1) {
        // The loose paper curls out from the binding; the hand follows its tip.
        float lift = .5-.5*cos(time*1.55);
        p -= vec2(.023,-.040)*lift*region(uv,vec2(.61,.28),vec2(.22,.21));
        p -= vec2(.008,.014)*breath*region(uv,vec2(.35,.17),vec2(.20,.20));
        p -= vec2(.015,.004)*sin(time*1.55-.4)*region(uv,vec2(.76,.40),vec2(.17,.17));
      } else if (chapter == 2) {
        // Her raised arm traces an arc; a travelling wave continues along the silk.
        float reach = .050*sin(time*1.2);
        float arm = smoothstep(.65,.82,uv.x)*(1.-smoothstep(.27,.45,uv.y));
        p = mix(p,turn(p,vec2(.67,.36),reach),arm);
        float silk = region(uv,vec2(.19,.55),vec2(.31,.15));
        p.y -= .036*sin(time*2.1 + uv.x*12.)*silk;
        p.x -= .017*sin(time*1.2-.5)*region(uv,vec2(.39,.69),vec2(.23,.15));
      } else {
        // The speaker leans in and punctuates the phrase with an open hand.
        p -= vec2(.016,-.007)*breath*region(uv,vec2(.49,.20),vec2(.21,.23));
        p -= vec2(.012,-.027)*sin(time*2.05)*region(uv,vec2(.68,.34),vec2(.13,.11));
        p -= vec2(.008,.006)*sin(time*1.65-.5)*region(uv,vec2(.46,.48),vec2(.17,.13));
      }
      gl_FragColor = texture2D(portrait,p);
    }`;
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const time = gl.getUniformLocation(program, 'time');
  const chapter = gl.getUniformLocation(program, 'chapter');
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);

  let frame = 0, selection = -1, selectedAt = 0, lastPaint = 0, visible = false;
  function active() { return Number(chapters.dataset.selected || 0); }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    canvas.remove();
  }
  function draw(now) {
    frame = 0;
    const index = active(), scene = scenes[index], img = images[index];
    if (!visible || document.hidden || reduced.matches || gl.isContextLost() || !img.complete || !img.naturalWidth) return stop();
    if (index !== selection) {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.uniform1i(chapter,index);
      selection = index;
      selectedAt = now;
      lastPaint = 0;
    }
    if (now-lastPaint >= 32 || !canvas.isConnected) {
      const size = Math.min(960, Math.max(1, Math.round(scene.clientWidth*Math.min(devicePixelRatio||1,1.5))));
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = canvas.height = size;
        gl.viewport(0,0,size,size);
      }
      gl.uniform1f(time, (now-selectedAt)/1000);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      if (canvas.parentNode !== scene) scene.append(canvas);
      lastPaint = now;
    }
    frame = requestAnimationFrame(draw);
  }
  function update() {
    stop();
    if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; update(); }).observe(chapters);
  chapters.addEventListener('chapterselect',update);
  for (const img of images) img.addEventListener('load',update);
  reduced.addEventListener('change',update);
  document.addEventListener('visibilitychange',update);
  canvas.addEventListener('webglcontextlost',stop);
})();
