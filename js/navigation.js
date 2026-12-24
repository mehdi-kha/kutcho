// Déplacement de la vue, avec les gestes de Google Earth et d'Apple Plans.
//
// Vue 3D et Plan (comme une carte) : un doigt déplace l'appart, deux doigts zooment et tournent,
//   deux doigts glissés ensemble vers le haut ou le bas inclinent la vue (3D seulement).
// Visite (comme Look Around) : un doigt regarde autour de soi (l'image suit le doigt), deux doigts zooment ; walkAlong() marche.
// Souris : glisser = déplacer, clic droit ou Ctrl + glisser = tourner, molette = zoomer.
//
// La vue est décrite par : target (le point regardé), r (distance), phi (0 = vu de dessus,
// 90° = à l'horizontale), theta (rotation) et fov. La caméra en découle toujours.
import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp, TAU = Math.PI * 2;
const ease = t => t * t * (3 - 2 * t);
const EYE_R = 1.5; // en visite, le point regardé est à 1,5 m devant les yeux

export function createNavigation(camera, canvas, { onStart = () => {}, onArrive = () => {} } = {}) {
  camera.rotation.order = 'YXZ';
  const S = { target: new THREE.Vector3(), r: 10, phi: 0.8, theta: 0, fov: 50 };
  const limits = { minR: 1.2, maxR: 40, maxPhi: 1.3, area: null };
  const fingers = new Map(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let mode = '3d', changed = true, flight = null, glide = null, g = null; // g : geste en cours

  function apply() {
    const s = Math.sin(S.phi);
    camera.position.set(S.target.x + S.r * s * Math.sin(S.theta), S.target.y + S.r * Math.cos(S.phi), S.target.z + S.r * s * Math.cos(S.theta));
    camera.rotation.set(S.phi - Math.PI / 2, S.theta, 0);
    if (camera.fov !== S.fov) { camera.fov = S.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    changed = true;
  }
  function limit() {
    if (mode === 'eye') { S.phi = clamp(S.phi, 0.8, 2.2); S.fov = clamp(S.fov, 30, 90); return; }
    S.r = clamp(S.r, limits.minR, limits.maxR); S.phi = mode === 'plan' ? 0 : clamp(S.phi, 0, limits.maxPhi);
    if (limits.area) { // l'appart ne sort jamais de l'écran
      S.target.x = clamp(S.target.x, limits.area.min.x, limits.area.max.x);
      S.target.z = clamp(S.target.z, limits.area.min.y, limits.area.max.y);
    }
  }
  // Point du sol sous le doigt (null vers l'horizon)
  function groundAt(p) {
    const b = nav.areaAt?.(p) || canvas.getBoundingClientRect(); // écran partagé en deux : voir compare.js
    ndc.set((p.x - b.left) / b.width * 2 - 1, 1 - (p.y - b.top) / b.height * 2);
    ray.setFromCamera(ndc, camera);
    const q = ray.ray.intersectPlane(ground, new THREE.Vector3());
    return q && q.distanceTo(ray.ray.origin) < S.r * 4 + 5 ? q : null;
  }
  // Ramène sous le doigt le point du sol qui y était : l'appart suit le doigt
  function pin(point, p) {
    const now = point && groundAt(p); if (!now) return false;
    S.target.x += point.x - now.x; S.target.z += point.z - now.z;
    limit(); apply();
    return true;
  }
  const perPixel = () => 2 * S.r * Math.tan(S.fov * Math.PI / 360) / canvas.clientHeight;
  function panBy(dx, dy) { // quand le doigt vise au-delà du sol
    const k = perPixel(), f = dy * k / Math.max(0.35, Math.cos(S.phi)), c = Math.cos(S.theta), s = Math.sin(S.theta);
    S.target.x -= dx * k * c + f * s; S.target.z -= -dx * k * s + f * c;
    limit(); apply();
  }
  function look(dx, dy) { // en visite, on tourne la tête sans bouger
    // l'image suit le doigt, dans les deux sens et à la même vitesse (un peu plus vite que lui, pour se retourner sans s'y reprendre à dix fois)
    const k = 2 * Math.tan(S.fov * Math.PI / 360) / canvas.clientHeight * 1.3, eye = camera.position.clone();
    S.theta += dx * k; S.phi += dy * k; limit(); placeEye(eye);
  }
  function placeEye(eye) {
    const s = Math.sin(S.phi);
    S.target.set(eye.x - S.r * s * Math.sin(S.theta), eye.y - S.r * Math.cos(S.phi), eye.z - S.r * s * Math.cos(S.theta));
    apply();
  }
  function turn(dx, dy) { S.theta -= dx * 0.008; if (mode === '3d') S.phi -= dy * 0.006; limit(); apply(); }
  function zoomAt(k, p) {
    if (mode === 'eye') { const eye = camera.position.clone(); S.fov /= k; limit(); placeEye(eye); return; }
    const at = groundAt(p); S.r /= k; limit(); apply(); pin(at, p);
  }

  const pair = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  const wrap = a => a - TAU * Math.round(a / TAU);
  function begin() { // (re)part de la position actuelle des doigts
    glide = null;
    if (!fingers.size) { g = null; return; }
    if (fingers.size === 1) { const [p] = fingers.values(); g = { n: 1, from: { ...p }, last: { ...p }, right: p.right, v: { x: 0, y: 0 }, t: performance.now() }; }
    else g = { n: 2, first: [...fingers.values()].slice(0, 2).map(p => ({ ...p })), from: pair(), last: pair(), kind: null, turning: 0 };
  }
  function moveOne(p) {
    if (!g.on) {
      if (Math.hypot(p.x - g.from.x, p.y - g.from.y) < 8) return; // un simple toucher ne fait pas trembler la vue
      g.on = true; g.last = { ...p }; g.point = groundAt(p); g.t = performance.now(); onStart(); return;
    }
    const dx = p.x - g.last.x, dy = p.y - g.last.y, now = performance.now(), dt = Math.max(now - g.t, 4);
    g.last = { ...p }; g.t = now;
    const w = Math.min(1, dt / 50); g.v.x += (dx / dt - g.v.x) * w; g.v.y += (dy / dt - g.v.y) * w;
    if (mode === 'eye') look(dx, dy);
    else if (g.right) turn(dx, dy);
    else if (!pin(g.point, p)) { panBy(dx, dy); g.point = null; }
  }
  function moveTwo() {
    const now = pair(), f = g.from;
    if (!g.kind) {
      const [d1, d2] = [...fingers.values()].slice(0, 2).map((p, i) => ({ x: p.x - g.first[i].x, y: p.y - g.first[i].y }));
      const spread = Math.abs(now.d - f.d), twist = Math.abs(wrap(now.a - f.a)) * f.d;
      const together = d1.y * d2.y > 0 && Math.min(Math.abs(d1.y), Math.abs(d2.y)) > 7 && Math.abs(d1.y + d2.y) > 1.5 * Math.abs(d1.x + d2.x);
      if (mode === '3d' && together && spread < 14 && twist < 18) g.kind = 'tilt';
      else if (spread > 14 || twist > 18 || Math.hypot(now.x - f.x, now.y - f.y) > 14) g.kind = 'map';
      else return;
      g.last = now; g.point = mode === 'eye' ? null : groundAt(now); onStart(); return;
    }
    const l = g.last; g.last = now;
    if (g.kind === 'tilt') { S.phi -= (now.y - l.y) * 0.007; limit(); apply(); return; }
    if (mode === 'eye') { zoomAt(now.d / l.d); look(now.x - l.x, now.y - l.y); return; }
    S.r *= l.d / now.d;
    if (mode === '3d') { // la rotation ne démarre qu'après un vrai mouvement de torsion : zoomer reste droit
      const da = wrap(now.a - l.a); g.turning += da;
      if (g.free) S.theta += da; else if (Math.abs(g.turning) > 0.14) g.free = true;
    }
    limit(); apply();
    if (!pin(g.point, now)) { panBy(now.x - l.x, now.y - l.y); g.point = null; }
  }

  canvas.addEventListener('pointerdown', e => {
    if (!nav.enabled) return;
    if (flight) { flight = null; apply(); } // le doigt arrête le mouvement en cours
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, right: e.pointerType === 'mouse' && (e.button === 2 || e.ctrlKey || e.metaKey) });
    begin();
  });
  canvas.addEventListener('pointermove', e => {
    const p = fingers.get(e.pointerId); if (!p || !g) return;
    p.x = e.clientX; p.y = e.clientY;
    if (!nav.enabled) return;
    if (g.n === 1) moveOne(p); else moveTwo();
  });
  function end(e) {
    if (!fingers.delete(e.pointerId)) return;
    const was = g; begin();
    // on lâche en plein élan : la vue continue un peu
    if (e.type === 'pointerup' && !fingers.size && was?.n === 1 && was.on && !was.right && performance.now() - was.t < 60 && Math.hypot(was.v.x, was.v.y) > 0.15) glide = { ...was.v };
  }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); if (!nav.enabled) return;
    flight = glide = null; onStart();
    zoomAt(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1) * (e.ctrlKey ? 5 : 1), -200, 200) * 0.0016), { x: e.clientX, y: e.clientY });
  }, { passive: false });

  function walk(f, s) { // à s mètres du départ
    let i = 1, d = 0;
    for (; i < f.points.length - 1; i++) { d = Math.hypot(f.points[i][0] - f.points[i - 1][0], f.points[i][1] - f.points[i - 1][1]); if (s <= d) break; s -= d; }
    const [p, q] = [f.points[i - 1], f.points[i]], k = clamp(s / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1), 0, 1);
    placeEye(new THREE.Vector3(p[0] + (q[0] - p[0]) * k, camera.position.y, p[1] + (q[1] - p[1]) * k));
  }
  let lastT = 0;
  const nav = {
    enabled: true, target: S.target, limits, areaAt: null,
    get theta() { return S.theta; },
    // À appeler à chaque image ; renvoie vrai si la vue a bougé
    update() {
      const now = performance.now(), dt = Math.min(now - lastT, 50); lastT = now;
      if (flight) {
        const f = flight, t = clamp((now - f.t0) / f.ms, 0, 1), k = ease(t);
        if (f.points) { walk(f, k * f.length); if (t === 1) { flight = null; onArrive(); } changed = false; return true; }
        S.target.lerpVectors(f.a.target, f.b.target, k);
        for (const x of ['r', 'phi', 'theta', 'fov']) S[x] = f.a[x] + (f.b[x] - f.a[x]) * k;
        apply();
        if (t === 1) { flight = null; onArrive(); }
      } else if (glide) {
        if (mode === 'eye') look(glide.x * dt, glide.y * dt); else panBy(glide.x * dt, glide.y * dt);
        const k = Math.exp(-dt / 160); glide.x *= k; glide.y *= k;
        if (Math.hypot(glide.x, glide.y) < 0.02) glide = null;
      }
      const c = changed; changed = false; return c;
    },
    // Va à une vue donnée par la position de la caméra et le point regardé ; ms = 0 : tout de suite
    go(next, position, target, fov, ms = 0) { // renvoie la rotation d'arrivée
      const from = { ...S, target: S.target.clone() };
      mode = next; g = glide = flight = null; fingers.clear();
      const d = position.clone().sub(target), r = d.length();
      const to = { target: target.clone(), r, phi: next === 'plan' ? 0 : Math.acos(clamp(d.y / r, -1, 1)), theta: Math.atan2(d.x, d.z), fov };
      if (next === 'eye') { to.r = EYE_R; to.target = position.clone().addScaledVector(d, -EYE_R / r); }
      to.theta = from.theta + wrap(to.theta - from.theta); // par le chemin le plus court
      if (ms) { flight = { a: from, b: to, t0: performance.now(), ms }; return to.theta; }
      S.target.copy(to.target); Object.assign(S, { r: to.r, phi: to.phi, theta: to.theta, fov }); apply(); onArrive(); return to.theta;
    },
    moveBy(x, z) { flight = glide = null; S.target.x += x; S.target.z += z; apply(); },
    get walking() { return !!flight?.points; },
    // En visite : marche le long d'un chemin [[x, z]…], sans tourner la tête
    walkAlong(path) {
      const points = [[camera.position.x, camera.position.z], ...path]; let length = 0;
      for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      flight = { points, length, t0: performance.now(), ms: clamp(length * 480, 400, 4000) };
      glide = null;
    },
    setFov(fov) { const eye = camera.position.clone(); S.fov = fov; limit(); placeEye(eye); },
  };
  return nav;
}
