// node --experimental-default-type=module tests/releve.test.mjs
import assert from 'node:assert/strict';
import { aimOf, steadyAim, onLevel, heightAt, settleFloor, squareUp, onWall, openingOf, project, dist, areaOf, moveOpening, standingCamera } from '../essais/releve/geo.js';
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m} : ${a} au lieu de ${b}`);
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());

// Caméra posée en o, qui regarde le point q ; matrices comme celles du navigateur
export function look(o, q) {
  const f = q.map((v, i) => v - o[i]), l = Math.hypot(...f), z = f.map(v => -v / l), k = Math.hypot(z[0], z[2]), x = [z[2] / k, 0, -z[0] / k];
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  return { m: [...x, 0, ...y, 0, ...z, 0, ...o, 1], view: [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, ...[x, y, z].map(a => -(a[0] * o[0] + a[1] * o[1] + a[2] * o[2])), 1] };
}
const P = [2.1, 0, 0, 0, 0, 1.05, 0, 0, 0, 0, -1, -1, 0, 0, -0.2, 0], eye = [2, 0.3, 1.7], floor = -1.2;
const aim = (q, o = eye) => aimOf(look(o, q).m, P);

near(onLevel(aim([4, floor, 5]), floor)[0], 4, 1e-6, 'sol x'); near(onLevel(aim([4, floor, 5]), floor)[1], 5, 1e-6, 'sol z');
near(onLevel(aim([0, 1.3, 0]), 1.3)[0], 0, 1e-6, 'plafond'); assert.equal(onLevel(aim([4, 1.3, 5]), floor), null);
near(heightAt(aim([4, 1.3, 5]), [4, 5]), 1.3, 1e-6, 'hauteur');
{ // le point visé est au milieu de l'écran, même si l'image est décalée
  const p = [...P]; p[8] = 0.1; p[9] = -0.05; const c = look(eye, [4, floor, 5]), a = aimOf(c.m, p), g = onLevel(a, floor), s = project([g[0], floor, g[1]], c.view, p);
  near(s[0], 0.5, 1e-6, 'écran x'); near(s[1], 0.5, 1e-6, 'écran y');
}
// Le doigt fait sauter la visée au moment du toucher : ce saut ne compte pas
const moves = Array.from({ length: 20 }, (_, i) => ({ t: i * 33, ...aim(i < 18 ? [4, floor, 5] : [4.6, floor, 5.4]) }));
near(onLevel(steadyAim(moves, 19 * 33), floor)[0], 4, 1e-6, 'toucher');
assert.equal(settleFloor(Array(10).fill(-1.2)), null); near(settleFloor(Array.from({ length: 24 }, (_, i) => i === 3 ? -0.4 : -1.2 + (i % 3) * 0.004)), -1.196, 0.005, 'sol stable');

// Pièces tournées et bruitées : les murs droits le redeviennent, le mur en biais reste
const rot = (pts, a) => pts.map(([x, z]) => [x * Math.cos(a) - z * Math.sin(a) + 3, x * Math.sin(a) + z * Math.cos(a) - 1]);
const L = [[0, 0], [5, 0], [5, 3], [3, 3], [3, 4.5], [0, 4.5]], biais = [[0, 0], [4, 0], [4, 2], [2.8, 3.4], [0, 3.4]];
let worst = 0;
for (const [room, slant] of [[L, []], [biais, [2]]]) for (const a of [0, 0.3, 0.78, 2, -1.2]) for (const flip of [false, true]) for (let k = 0; k < 20; k++) {
  const raw = rot(room, a).map(([x, z]) => [x + gauss() * 0.015, z + gauss() * 0.015]); if (flip) raw.reverse();
  const r = squareUp(raw); assert.equal(r.slanted.filter(Boolean).length, slant.length);
  near(areaOf(r.pts), areaOf(room), 0.45, 'surface');
  r.pts.forEach((p, i) => {
    const q = r.pts[(i + 1) % r.pts.length], src = [r.order[i], r.order[(i + 1) % r.pts.length]].map(j => (flip ? room.length - 1 - j : j));
    if (!r.slanted[i]) assert.ok(Math.min(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) < 1e-9);
    worst = Math.max(worst, Math.abs(dist(p, q) - dist(room[src[0]], room[src[1]])));
  });
}
assert.ok(worst < 0.09, 'écart le plus grand sur un mur : ' + worst);

// Porte visée du bas d'un côté au haut de l'autre, et fenêtre
const box = [[0, 0], [5, 0], [5, 4], [0, 4]], at = (x, y, z) => onWall(aim([x, y, z]), box);
const door = openingOf('door', at(5, floor + 0.02, 1), at(5, floor + 2.04, 1.83), floor);
assert.equal(door.side, 1); near(door.at, 1.415, 1e-6, 'porte'); near(door.width, 0.83, 1e-6, 'largeur'); near(door.height, 2.04, 1e-6, 'haut'); assert.equal(door.sill, 0);
const win = openingOf('window', at(1, floor + 0.9, 0), at(2.2, floor + 2.1, 0), floor); near(win.sill, 0.9, 1e-6, 'allège'); near(win.height, 1.2, 1e-6, 'fenêtre');
assert.equal(openingOf('door', at(5, floor, 1), at(1, floor + 2, 0), floor), null);
// Une porte garde sa place quand le contour change de sens
for (const flip of [false, true]) {
  const raw = rot(L, 0.3); if (flip) raw.reverse(); const r = squareUp(raw);
  for (let i = 0; i < raw.length; i++) {
    const j = (i + 1) % raw.length, len = dist(raw[i], raw[j]), q = moveOpening({ side: i, at: len * 0.25 }, raw, r), a = r.pts[q.side], b = r.pts[(q.side + 1) % raw.length];
    const here = [a[0] + (b[0] - a[0]) * q.at / dist(a, b), a[1] + (b[1] - a[1]) * q.at / dist(a, b)], first = r.pts[r.order.indexOf(i)];
    near(dist(here, first), len * 0.25, 1e-6, 'porte déplacée');
  }
}
// Sans AR, téléphone droit (beta 90) : il regarde l'horizon ; penché de 30° vers le bas, il vise le sol à h / tan(30°)
{
  const flat = aimOf(standingCamera(0, 90, 0, 1.4).m, P); near(flat.d[1], 0, 1e-9, 'horizon'); near(flat.d[2], -1, 1e-9, 'nord');
  const down = aimOf(standingCamera(0, 60, 0, 1.4, 0).m, P); near(dist(onLevel(down, 0), [0, 0]), 1.4 / Math.tan(Math.PI / 6), 1e-6, 'distance');
  const left = onLevel(aimOf(standingCamera(90, 60, 0, 1.4, 0).m, P), 0); assert.ok(left[0] < -2 && Math.abs(left[1]) < 1e-6);
}
console.log('releve : OK');
