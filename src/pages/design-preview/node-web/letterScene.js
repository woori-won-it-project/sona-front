// Original SONA geometry and animation. No external 3D runtime or reference-site code.
const vertexSource = `attribute vec3 position; attribute vec3 normal;
uniform mat4 model; uniform mat4 projection; varying vec3 n; varying vec3 world;
void main(){ vec4 p=model*vec4(position,1.); world=p.xyz; n=mat3(model)*normal; gl_Position=projection*p; }`;
const fragmentSource = `precision highp float; varying vec3 n; varying vec3 world;
void main(){ vec3 N=normalize(n); vec3 V=normalize(vec3(0.,0.,12.)-world);
vec3 L=normalize(vec3(-3.,5.,8.)); vec3 H=normalize(L+V);
float diff=max(dot(N,L),0.); float spec=pow(max(dot(N,H),0.),110.);
float rim=pow(1.-max(dot(N,V),0.),3.);
float strip=pow(max(dot(N,normalize(vec3(3.,1.,5.))),0.),35.);
vec3 blue=vec3(0.0,.405,.675); vec3 color=blue*(.46+.64*diff)+vec3(.67,.86,1.)*(spec*.95+strip*.5)+vec3(.08,.36,.5)*rim;
gl_FragColor=vec4(color,1.); }`;

function glyphMesh(character) {
  const size = 512,
    canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.font = `900 ${(size * 142) / 152}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(character, size / 2, size / 2 + (size * 7) / 152);
  const alpha = ctx.getImageData(0, 0, size, size).data;
  const distance = new Float32Array(size * size);
  for (let i = 0; i < distance.length; i++) distance[i] = alpha[i * 4 + 3] > 100 ? 999 : 0;
  // Chamfer distance gives every glyph a rounded, inflated face and rounded hole edges.
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x;
      distance[i] = Math.min(
        distance[i],
        distance[i - 1] + 1,
        distance[i - size] + 1,
        distance[i - size - 1] + 1.414,
        distance[i - size + 1] + 1.414,
      );
    }
  for (let y = size - 2; y > 0; y--)
    for (let x = size - 2; x > 0; x--) {
      const i = y * size + x;
      distance[i] = Math.min(
        distance[i],
        distance[i + 1] + 1,
        distance[i + size] + 1,
        distance[i + size + 1] + 1.414,
        distance[i + size - 1] + 1.414,
      );
    }
  function sample(values, x, y) {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      fx = x - ix,
      fy = y - iy;
    return (
      values[iy * size + ix] * (1 - fx) * (1 - fy) +
      values[iy * size + ix + 1] * fx * (1 - fy) +
      values[(iy + 1) * size + ix] * (1 - fx) * fy +
      values[(iy + 1) * size + ix + 1] * fx * fy
    );
  }
  const height = (x, y) =>
    0.045 +
    0.255 *
      Math.sqrt(
        Math.max(0, 1 - Math.pow(1 - Math.min(1, sample(distance, x, y) / ((size * 11) / 152)), 2)),
      );
  const coverage = Float32Array.from(distance, (_, i) => alpha[i * 4 + 3] / 255);
  const data = [];
  function point(x, y, back) {
    const z = height(x, y),
      gx = (height(x + 1, y) - height(x - 1, y)) / (4.8 / size),
      gy = (height(x, y + 1) - height(x, y - 1)) / (4.8 / size);
    data.push(
      ((x - size / 2) / size) * 2.4,
      ((size / 2 - y) / size) * 2.4,
      back ? -z : z,
      back ? gx : -gx,
      back ? -gy : gy,
      back ? -1 : 1,
    );
  }
  function triangle(vertices) {
    const clipped = [];
    for (let j = 0; j < 3; j++) {
      const a = vertices[j],
        b = vertices[(j + 1) % 3];
      const ca = coverage[a[1] * size + a[0]],
        cb = coverage[b[1] * size + b[0]];
      if (ca >= 0.5) clipped.push(a);
      if (ca >= 0.5 !== cb >= 0.5) {
        const t = (0.5 - ca) / (cb - ca);
        clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    for (let j = 1; j < clipped.length - 1; j++)
      for (const back of [false, true])
        for (const p of [clipped[0], clipped[j], clipped[j + 1]]) point(p[0], p[1], back);
  }
  // Interpolate contour crossings instead of dropping whole boundary squares.
  // The silhouette follows subpixel glyph coverage, including curved holes.
  for (let y = 2; y < size - 4; y += 2)
    for (let x = 2; x < size - 4; x += 2) {
      triangle([
        [x, y],
        [x + 2, y],
        [x, y + 2],
      ]);
      triangle([
        [x + 2, y],
        [x + 2, y + 2],
        [x, y + 2],
      ]);
    }
  return new Float32Array(data);
}

function matrix(x, y, z, rx, ry, rz, scale) {
  const a = Math.cos(rx),
    b = Math.sin(rx),
    c = Math.cos(ry),
    d = Math.sin(ry),
    e = Math.cos(rz),
    f = Math.sin(rz);
  return new Float32Array([
    c * e * scale,
    (a * f + b * d * e) * scale,
    (b * f - a * d * e) * scale,
    0,
    -c * f * scale,
    (a * e - b * d * f) * scale,
    (b * e + a * d * f) * scale,
    0,
    d * scale,
    -b * c * scale,
    a * c * scale,
    0,
    x,
    y,
    z,
    1,
  ]);
}

export function startLetterScene(canvas, { paused, onReady }) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
  });
  if (!gl) return () => {};
  const program = gl.createProgram(),
    shaders = [];
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      return () => {};
    }
    shaders.push(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => {};
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const meshes = [...'SONA'].map((ch) => {
    const data = glyphMesh(ch),
      buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return { buffer, count: data.length / 6 };
  });
  const position = gl.getAttribLocation(program, 'position'),
    normal = gl.getAttribLocation(program, 'normal');
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(normal);
  const uModel = gl.getUniformLocation(program, 'model'),
    uProjection = gl.getUniformLocation(program, 'projection');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 1,
    height = 1,
    frame = 0,
    last = 0,
    time = 0,
    visible = true,
    scroll = 0;
  const pointer = { x: 0, y: 0, active: false };
  const springs = meshes.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width;
    height = box.height;
    const ratio = Math.min(
      Math.max(window.devicePixelRatio || 1, 2),
      2.5,
      Math.sqrt(12000000 / Math.max(1, width * height)),
    );
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // Homogeneous depth term adds perspective without a library.
    const halfW = width < 700 ? 4.5 : 4.7,
      halfH = (halfW * height) / width;
    gl.uniformMatrix4fv(
      uProjection,
      false,
      new Float32Array([1 / halfW, 0, 0, 0, 0, 1 / halfH, 0, 0, 0, 0, -0.04, -0.045, 0, 0, 0, 1]),
    );
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  io.observe(canvas);
  const move = (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = 1 - ((e.clientY - r.top) / r.height) * 2;
    pointer.active = true;
  };
  const leave = () => {
    pointer.active = false;
    pointer.x = 0;
    pointer.y = 0;
  };
  const onScroll = () => {
    const r = canvas.parentElement.getBoundingClientRect();
    scroll = Math.max(0, Math.min(1, -r.top / r.height));
  };
  const visibility = () => {
    last = 0;
  };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerleave', leave);
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', visibility);
  resize();
  onReady?.();
  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (!visible || document.hidden) {
      last = now;
      return;
    }
    const dt = Math.min(0.035, (now - (last || now)) / 1000);
    last = now;
    const animate = !paused.current && !reduce.matches;
    if (animate) time += dt;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    meshes.forEach((mesh, i) => {
      const baseX = (i - 1.5) * 2.12,
        phase = i * 1.7,
        s = springs[i];
      if (animate) {
        const dx = baseX - pointer.x * 4.7,
          dy = -pointer.y * ((4.7 * height) / width),
          dist = Math.hypot(dx, dy);
        if (pointer.active && dist < 1.5) {
          s.vx += (dx / (dist + 0.1)) * dt * 8;
          s.vy += (dy / (dist + 0.1)) * dt * 8;
        }
        s.vx += (-s.x * 9 - s.vx * 4) * dt;
        s.vy += (-s.y * 9 - s.vy * 4) * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
      const y = [0, -0.25, 0.24, -0.1][i] + Math.sin(time * 0.72 + phase) * 0.12;
      const rx = Math.sin(time * 0.43 + phase) * 0.13 + (animate ? pointer.y * 0.1 : 0);
      const ry = Math.sin(time * 0.51 + phase) * 0.19 + (animate ? pointer.x * 0.1 : 0);
      const rz =
        [-0.13, 0.12, -0.08, 0.16][i] +
        Math.sin(time * 0.6 + phase) * 0.07 +
        (animate ? scroll * (i % 2 ? 0.7 : -0.7) : 0);
      const model = matrix(baseX + s.x, y + s.y + (animate ? scroll * 3 : 0), 0, rx, ry, rz, 1.42);
      gl.uniformMatrix4fv(uModel, false, model);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(normal, 3, gl.FLOAT, false, 24, 12);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    });
  }
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    ro.disconnect();
    io.disconnect();
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerleave', leave);
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', visibility);
    meshes.forEach((m) => gl.deleteBuffer(m.buffer));
    shaders.forEach((s) => gl.deleteShader(s));
    gl.deleteProgram(program);
  };
}
