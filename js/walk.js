// Marcher dans l'appart (vue « Entrer ») : où l'on peut se tenir, et par où passer pour aller d'un point à un autre.
// Seulement de la géométrie, vue de dessus, en mètres : ni écran ni 3D.
//  - les murs arrêtent toujours, sauf dans une porte, un passage ou une porte-fenêtre qui donne sur une autre pièce ;
//  - les meubles se contournent. S'il n'y a vraiment pas d'autre chemin, on passe quand même entre eux.
const WALL_GAP = 0.2, ITEM_GAP = 0.18, CELL = 0.1;

const inside = (p, x, z) => {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r;
  }
  return r;
};

// rooms : [{ polygon }] ; walls : ceux du plan ; items : [{ x, z, rot (degrés), w, d }] ; holes : contours des trémies d'escalier ;
// leaves : les portes ouvertes [{ x, z, w, d }], qui ne gênent pas la marche mais cachent la vue
export function walkMap({ rooms, walls, wallThickness = 0.1, items = [], holes = [], leaves = [] }) {
  const roomAt = (x, z) => rooms.find(r => inside(r.polygon, x, z));
  const segs = walls.map(w => {
    const [ax, az] = w.from, L = Math.hypot(w.to[0] - ax, w.to[1] - az) || 1, ux = (w.to[0] - ax) / L, uz = (w.to[1] - az) / L, T = w.thickness ?? wallThickness;
    const ways = (w.openings || []).filter(o => o.type !== 'window' || (o.sill ?? 0.95) < 0.1).filter(o => // pas dehors : il faut une pièce de chaque côté
      [1, -1].every(s => roomAt(ax + ux * o.at - uz * s * (T / 2 + 0.3), az + uz * o.at + ux * s * (T / 2 + 0.3)))).map(o => [o.at - o.width / 2 + 0.1, o.at + o.width / 2 - 0.1]);
    return { ax, az, ux, uz, L, T, ways };
  });
  const rects = items.map(i => { const a = (i.rot || 0) * Math.PI / 180; return { x: i.x, z: i.z, c: Math.cos(a), s: Math.sin(a), w: i.w / 2 + ITEM_GAP, d: i.d / 2 + ITEM_GAP }; });

  // Entre les murs ?
  function open(x, z) {
    let way = false;
    for (const s of segs) {
      const px = x - s.ax, pz = z - s.az, off = Math.abs(pz * s.ux - px * s.uz);
      if (off >= s.T / 2 + WALL_GAP) continue;
      const t = px * s.ux + pz * s.uz;
      if (t <= -WALL_GAP || t >= s.L + WALL_GAP) continue;
      if (!s.ways.some(([a, b]) => t > a && t < b)) return false;
      way = true;
    }
    return way || !!roomAt(x, z);
  }
  const onItem = (x, z) => rects.some(r => { const dx = x - r.x, dz = z - r.z; return Math.abs(dx * r.c - dz * r.s) < r.w && Math.abs(dx * r.s + dz * r.c) < r.d; }) || holes.some(h => inside(h, x, z));
  const free = (x, z) => open(x, z) && !onItem(x, z);

  // Un pas. Contre un mur ou un meuble pris de biais, on glisse le long ; de face, on s'arrête.
  function step(x, z, dx, dz) {
    const ok = free(x, z) ? free : open(x, z) ? open : () => true; // coincé dans un meuble : on peut toujours en sortir
    for (const deg of [0, 12, -12, 24, -24, 36, -36, 48, -48, 60, -60]) {
      const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), nx = x + (dx * c - dz * s) * c, nz = z + (dx * s + dz * c) * c;
      if (ok(nx, nz)) return [nx, nz];
    }
    return [x, z];
  }

  // Chemin de a vers b : liste de points après a, vide si on ne peut pas s'en approcher
  function path(a, b) {
    const all = rooms.flatMap(r => r.polygon), x0 = Math.min(...all.map(p => p[0])), z0 = Math.min(...all.map(p => p[1]));
    const W = Math.ceil((Math.max(...all.map(p => p[0])) - x0) / CELL) + 1, H = Math.ceil((Math.max(...all.map(p => p[1])) - z0) / CELL) + 1;
    const at = i => [x0 + (i % W) * CELL, z0 + Math.floor(i / W) * CELL], kinds = new Uint8Array(W * H); // 0 inconnu, 1 libre, 2 meuble, 3 mur
    const kind = i => kinds[i] ||= (([x, z]) => !open(x, z) ? 3 : onItem(x, z) ? 2 : 1)(at(i));
    const near = ([x, z]) => { // la case praticable la plus proche
      let best = -1, bd = 0.6;
      const ci = Math.round((x - x0) / CELL), cj = Math.round((z - z0) / CELL);
      for (let j = Math.max(0, cj - 6); j <= Math.min(H - 1, cj + 6); j++) for (let i = Math.max(0, ci - 6); i <= Math.min(W - 1, ci + 6); i++) {
        const k = j * W + i, q = kind(k); if (q === 3) continue;
        const [px, pz] = at(k), d = Math.hypot(px - x, pz - z) + (q === 2 ? 0.05 : 0); if (d < bd) { bd = d; best = k; }
      }
      return best;
    };
    const from = near(a), goal = near(b); if (from < 0 || goal < 0) return [];
    const [gx, gz] = at(goal), left = i => { const [x, z] = at(i); return Math.hypot(x - gx, z - gz); };
    // recherche du plus court chemin (A*), un meuble traversé coûte cher
    const cost = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), heap = [];
    const push = (f, i) => { let n = heap.push([f, i]) - 1; while (n) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { let m = n; for (const c of [2 * n + 1, 2 * n + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
    cost[from] = 0; push(left(from), from);
    while (heap.length) {
      const [f, i] = pop(); if (i === goal) break;
      if (f > cost[i] + left(i) + 1e-3) continue;
      const cx = i % W, cz = Math.floor(i / W);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || cx + dx < 0 || cx + dx >= W || cz + dz < 0 || cz + dz >= H) continue;
        const j = i + dz * W + dx, q = kind(j); if (q === 3) continue;
        const c = cost[i] + Math.hypot(dx, dz) * CELL * (q === 2 ? 12 : 1);
        if (c < cost[j]) { cost[j] = c; prev[j] = i; push(c + left(j), j); }
      }
    }
    if (cost[goal] === Infinity) return [];
    const cells = []; for (let i = goal; i >= 0; i = prev[i]) cells.unshift(i);
    // on tend le chemin comme une ficelle : tout droit dès que c'est possible
    const pts = cells.map(at), clear = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05); for (let k = 1; k < n; k++) if (!free(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n)) return false; return true; };
    const out = []; let cur = a;
    for (let i = 0; i < pts.length;) { let j = pts.length - 1; while (j > i && !clear(cur, pts[j])) j--; out.push(cur = pts[j]); i = j + 1; }
    return out;
  }

  // Où se placer en entrant : loin du milieu de la pièce pour bien la voir, sans meuble sous les pieds ni sous le nez
  const hidden = (x, z) => leaves.some(l => Math.abs(x - l.x) < l.w / 2 + 0.25 && Math.abs(z - l.z) < l.d / 2 + 0.25);
  function start(room) {
    const xs = room.polygon.map(p => p[0]), zs = room.polygon.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    for (const ok of [free, open]) {
      let best = null;
      for (let x = Math.min(...xs) + 0.05; x < Math.max(...xs); x += 0.15) for (let z = Math.min(...zs) + 0.05; z < Math.max(...zs); z += 0.15) {
        if (!inside(room.polygon, x, z) || !ok(x, z) || (ok === free && hidden(x, z))) continue;
        const d = Math.hypot(cx - x, cz - z) || 0.01; let ahead = 0;
        while (ahead < 1.5 && ok(x + (cx - x) / d * (ahead + 0.1), z + (cz - z) / d * (ahead + 0.1)) && !hidden(x + (cx - x) / d * (ahead + 0.1), z + (cz - z) / d * (ahead + 0.1))) ahead += 0.1;
        const leaf = Math.min(1.1, ...leaves.map(l => Math.hypot(Math.max(0, Math.abs(x - l.x) - l.w / 2), Math.max(0, Math.abs(z - l.z) - l.d / 2))));
        const score = Math.min(d, 3.5) + ahead * 0.8 + leaf * 1.5;
        if (!best || score > best.score) best = { x, z, score };
      }
      if (best) return [best.x, best.z];
    }
    return [cx, cz];
  }
  return { free, open, step, path, start };
}
