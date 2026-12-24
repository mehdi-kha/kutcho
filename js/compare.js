// Comparer deux versions : l'une au-dessus de l'autre, vues du même endroit. Bouger l'une bouge l'autre.
// La scène est fabriquée par main.js (app.take) ; ici, seulement l'écran et le dessin des deux moitiés.
import { icon } from './icons.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// app : { renderer, scene, camera, canvas, versions(), take(id) → { show(), dispose() }, frame(), done(id | null) }
export function openCompare(app, ids) {
  const el = document.createElement('div');
  el.className = 'cmp';
  el.innerHTML = `<div class="cmp-half"></div><div class="cmp-half"></div>
    <div class="cmp-foot"><div class="cmp-head"><p>On continue avec laquelle ? <span>L'autre est gardée.</span></p><button class="round small" data-x aria-label="Fermer">${icon('close')}</button></div>
    <div class="ends"></div></div>`;
  document.getElementById('app').append(el);
  const halves = [...el.querySelectorAll('.cmp-half')], ends = el.querySelector('.ends');
  let looks = ids.map(app.take);

  function draw() {
    const list = app.versions(), name = id => list.find(v => v.id === id).name;
    halves.forEach((h, i) => {
      h.innerHTML = `<label class="pill"><span>${esc(name(ids[i]))}</span>${list.length > 2 ? `<span class="caret">▾</span><select aria-label="Version ${i ? 'du bas' : 'du haut'}">${list.filter(v => v.id !== ids[1 - i]).map(v => `<option value="${esc(v.id)}" ${v.id === ids[i] ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>` : ''}</label>`;
      const s = h.querySelector('select');
      if (s) s.onchange = () => { looks[i].dispose(); ids[i] = s.value; looks[i] = app.take(s.value); draw(); app.frame(); };
    });
    ends.innerHTML = ids.map((id, i) => `<button class="btn" data-pick="${i}"><small>${i ? 'Celle du bas' : 'Celle du haut'}</small>${esc(name(id))}</button>`).join('');
    ends.querySelectorAll('[data-pick]').forEach(b => { b.onclick = () => close(ids[b.dataset.pick]); });
  }
  function close(id = null) { looks.forEach(l => l.dispose()); looks = []; el.remove(); app.done(id); }
  el.querySelector('[data-x]').onclick = () => close();
  draw();

  return {
    close,
    // Moitié de l'écran sous le doigt, pour que les gestes tombent juste
    areaAt(p) { const [a, b] = halves.map(h => h.getBoundingClientRect()); return p.y >= b.top && p.x >= b.left ? b : a; },
    aspect() { const r = halves[0].getBoundingClientRect(); return r.width / r.height; },
    render() {
      const { renderer, scene, camera, canvas } = app, c = canvas.getBoundingClientRect();
      renderer.setScissorTest(true);
      halves.forEach((h, i) => {
        const r = h.getBoundingClientRect(), y = c.bottom - r.bottom;
        renderer.setViewport(r.left - c.left, y, r.width, r.height); renderer.setScissor(r.left - c.left, y, r.width, r.height);
        looks[i].show(); renderer.render(scene, camera);
      });
      renderer.setScissorTest(false); renderer.setViewport(0, 0, c.width, c.height);
    },
  };
}
