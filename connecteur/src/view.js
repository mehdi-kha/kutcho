// Les cartes affichées dans la conversation (MCP Apps) : quelles photos prendre, vérifier les murs, ouvrir dans Kutcho.
// Elles parlent à Claude par messages, sans bibliothèque ni adresse extérieure. Un bouton de réponse écrit à la place de la personne ;
// si l'appli ne le permet pas, la carte dit quoi répondre.
import { PHOTOS, DRAWINGS } from '../../js/two-photos.js';
export const VIEW_URI = 'ui://kutcho/maison';
export const VIEW_MIME = 'text/html;profile=mcp-app';
export const VIEW = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kutcho</title>
<style>
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  body { margin: 0; padding: 14px; background: #fff; color: #0c0d10; font: 16px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  h1 { margin: 0 0 10px; font-size: 20px; line-height: 1.25; letter-spacing: -.01em; }
  img { display: block; width: 100%; max-height: 440px; object-fit: contain; margin-bottom: 12px; }
  #photos { display: flex; gap: 14px; } figure { flex: 1; max-width: 240px; margin: 0; } figure svg { display: block; width: 100%; } figcaption { margin-top: 6px; } figcaption b { color: #2443e0; }
  button { display: block; width: 100%; min-height: 52px; margin-top: 8px; padding: 10px 16px; border: 0; border-radius: 26px; background: #f2f3f5; color: #0c0d10; font: inherit; font-size: 17px; font-weight: 600; cursor: pointer; }
  button.main { background: #2443e0; color: #fff; }
  button:disabled { opacity: .45; }
  #note { margin: 10px 0 0; color: #686b73; font-size: 14px; }
  #rooms { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 14px 0 0; padding: 0; }
  #rooms li { margin: 0; padding: 4px 10px; border-radius: 14px; background: #f2f3f5; color: #686b73; font-size: 14px; }
</style></head><body>
<h1 id="name">Un instant…</h1><img id="plan" alt="Plan" hidden><div id="photos" hidden>${DRAWINGS.map((d, i) => `<figure>${d}<figcaption><b>${i + 1}.</b> ${PHOTOS[i]}</figcaption></figure>`).join('')}</div><div id="buttons"></div><p id="note" role="status" hidden></p><ul id="rooms" aria-label="Pièces" hidden></ul>
<script>
  const $ = id => document.getElementById(id), waiting = new Map(); let next = 1, canAnswer = false, data = null;
  const post = m => parent.postMessage({ jsonrpc: '2.0', ...m }, '*');
  const ask = (method, params) => new Promise((ok, no) => { const id = next++; waiting.set(id, [ok, no]); post({ id, method, params }); });
  const size = () => post({ method: 'ui/notifications/size-changed', params: { height: Math.ceil(document.documentElement.getBoundingClientRect().height) } });
  addEventListener('message', e => {
    if (e.source !== parent) return;
    const m = e.data; if (!m || m.jsonrpc !== '2.0') return;
    if (m.method === 'ui/notifications/tool-result') { data = m.params || {}; return show(); }
    if (m.method && m.id !== undefined) return post(m.method === 'ping' || m.method === 'ui/resource-teardown' ? { id: m.id, result: {} } : { id: m.id, error: { code: -32601, message: 'Method not found' } });
    const w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); m.error ? w[1](m.error) : w[0](m.result);
  });
  const note = t => { $('note').textContent = t; $('note').hidden = !t; size(); };
  function button(label, main, act) { const b = document.createElement('button'); b.textContent = label; if (main) b.className = 'main'; b.onclick = () => act(b); $('buttons').append(b); }
  // Répondre à la place de la personne. Une seule réponse par carte.
  const answer = (label, main, text) => button(label, main, b => {
    const all = [...document.querySelectorAll('#buttons button')]; all.forEach(x => { x.disabled = true; });
    ask('ui/message', { role: 'user', content: [{ type: 'text', text }] }).then(r => { if (r && r.isError) throw r; note('Envoyé à Claude.'); }).catch(() => { all.forEach(x => { x.disabled = false; }); note('Le bouton ne marche pas ici. Écris à Claude : « ' + text + ' »'); });
  });
  function show() {
    const d = data.structuredContent || {}, pic = (data.content || []).find(c => c.type === 'image'), rooms = d.rooms || [];
    $('buttons').textContent = $('rooms').textContent = ''; $('photos').hidden = true; note('');
    if (d.kind === 'photos') {
      $('name').textContent = (d.room ? d.room + ' : ' : '') + (d.photo ? 'il manque cette photo' : d.room ? '2 photos' : '2 photos dans chaque pièce');
      document.querySelectorAll('figure').forEach((f, i) => { f.hidden = !!d.photo && d.photo !== i + 1; }); $('photos').hidden = false;
      if (!d.photo) note('Téléphone couché, à hauteur des yeux. Envoie-les ici, une pièce après l\\'autre.');
    } else if (d.kind === 'check') {
      $('name').textContent = 'Ça ressemble à chez toi ?';
      if (canAnswer) { answer('Oui, continue', true, 'Le plan est bon, continue.'); note('Une mesure ou une porte est fausse ? Écris-le à Claude.'); }
      else note('Réponds à Claude : « oui », ou dis-lui ce qui est faux.');
    } else if (/^https:\\/\\/mehdi-kha\\.github\\.io\\/kutcho\\//.test(d.link || '')) {
      $('name').textContent = d.name || 'Ta maison';
      button('Ouvrir dans Kutcho', true, () => ask('ui/open-link', { url: d.link }).then(r => { if (r && r.isError) throw r; }).catch(() => note('Le lien ne s\\'ouvre pas ici. Touche celui que Claude a écrit sous cette carte.')));
      if (canAnswer) answer('Il y a une erreur', false, 'Il y a une erreur dans ma maison.');
      note((d.waits ? 'Tu as l\\'appli Kutcho ? Rouvre-la : ta maison t\\'y attend. ' : '') + 'Elle s\\'ouvre dans un nouveau projet. Tes autres projets ne changent pas.');
    } else { $('name').textContent = 'Claude corrige quelque chose…'; return size(); }
    if (pic) { $('plan').onload = size; $('plan').src = 'data:image/png;base64,' + pic.data; $('plan').hidden = false; }
    if (rooms.length > 1 && d.kind === 'photos' && !d.room) { $('rooms').hidden = false; for (const r of rooms) { const li = document.createElement('li'); li.textContent = r.name; $('rooms').append(li); } }
    size();
  }
  new ResizeObserver(size).observe(document.body);
  ask('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'Kutcho', version: '1.1.0' }, appCapabilities: {} }).then(r => { canAnswer = !!(r && r.hostCapabilities && r.hostCapabilities.message); post({ method: 'ui/notifications/initialized' }); if (data) show(); size(); }, () => {});
</script></body></html>`;
