// Les cartes affichées dans la conversation (MCP Apps) : où prendre les photos, vérifier ensemble, ouvrir dans Kutcho.
// Elles parlent à Claude par messages, sans bibliothèque ni adresse extérieure. Un bouton de réponse écrit à la place de la personne ;
// si l'appli ne le permet pas, la carte dit quoi répondre.
export const VIEW_URI = 'ui://kutcho/maison';
export const VIEW_MIME = 'text/html;profile=mcp-app';
export const VIEW = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kutcho</title>
<style>
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  body { margin: 0; padding: 14px; background: #fff; color: #0c0d10; font: 16px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  #step { margin: 0 0 2px; color: #686b73; font-size: 14px; }
  h1 { margin: 0 0 10px; font-size: 20px; line-height: 1.25; letter-spacing: -.01em; }
  img { display: block; width: 100%; max-height: 440px; object-fit: contain; margin-bottom: 12px; }
  ol { margin: 0 0 14px; padding-left: 24px; } li { margin-bottom: 8px; padding-left: 4px; } li::marker { font-weight: 700; color: #2443e0; }
  button { display: block; width: 100%; min-height: 52px; margin-top: 8px; padding: 10px 16px; border: 0; border-radius: 26px; background: #f2f3f5; color: #0c0d10; font: inherit; font-size: 17px; font-weight: 600; cursor: pointer; }
  button.main { background: #2443e0; color: #fff; }
  button:disabled { opacity: .45; }
  #note { margin: 10px 0 0; color: #686b73; font-size: 14px; }
  #rooms { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 14px 0 0; padding: 0; }
  #rooms li { margin: 0; padding: 4px 10px; border-radius: 14px; background: #f2f3f5; color: #686b73; font-size: 14px; } #rooms li.on { background: #e4e9fd; color: #2443e0; font-weight: 600; }
</style></head><body>
<p id="step" hidden></p><h1 id="name">Un instant…</h1><img id="plan" alt="Plan" hidden><ol id="how" hidden></ol><div id="buttons"></div><p id="note" role="status" hidden></p><ul id="rooms" aria-label="Pièces" hidden></ul>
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
    $('buttons').textContent = $('rooms').textContent = $('how').textContent = ''; $('how').hidden = true; note('');
    const step = t => { $('step').textContent = t; $('step').hidden = false; };
    if (d.kind === 'photos') {
      const last = d.photos, one = d.spot, sees = n => { const l = (d.sees || [])[n - 1] || []; return ['le sol', ...l.slice(0, -1)].join(', ') + (l.length ? ' et ' + l[l.length - 1] : ''); };
      step('Étape 2 sur 3 · Les meubles'); $('name').textContent = one ? d.room + ' : photo ' + one + ' sur ' + last : 'Photographie : ' + d.room;
      const line = t => { const li = document.createElement('li'); li.textContent = t; $('how').append(li); };
      if (!one || one === 1) line(d.entry ? 'Entre par « Tu entres ici ». Le coin 1 est tout de suite à ta gauche.' : 'Repère le coin 1 sur le dessin, grâce aux portes et aux fenêtres.');
      else line('Va au coin ' + one + ', le suivant dans le sens des aiguilles d\\'une montre.');
      line('Mets-toi dos au coin ' + (one || 1) + ', téléphone à hauteur des yeux et bien droit. Vise le milieu de la pièce : on doit voir ' + sees(one || 1) + '.');
      if (!one) line('Fais pareil ' + (last > 2 ? 'aux coins 2 à ' + last : 'au coin 2') + ', en suivant les numéros.');
      line(one ? 'Envoie la photo ici.' : 'Envoie les ' + last + ' photos ensemble, dans l\\'ordre.');
      $('how').hidden = false;
      if (canAnswer) {
        if (!one) answer('Me guider photo par photo', false, d.room + ' : guide-moi photo par photo.');
        answer(one ? 'Ce coin est inaccessible' : 'Un coin est inaccessible', false, d.room + ' : je ne peux pas me mettre ' + (one ? 'au coin ' + one : 'dans tous les coins') + '.');
        if (!one) answer('Passer cette pièce', false, 'On passe cette pièce : ' + d.room + '.');
      }
    } else if (d.kind === 'check') {
      step(d.room ? 'Étape 2 sur 3 · Les meubles' : 'Étape 1 sur 3 · Les murs'); $('name').textContent = d.room ? d.room + ' : tout est à sa place ?' : 'C\\'est bien chez toi ?';
      if (canAnswer) {
        answer('Oui, on continue', true, d.room ? d.room + ' : c\\'est bon, on continue.' : 'Le plan est bon, on continue.');
        for (const [l, t] of d.room ? [['Un meuble est mal placé', 'un meuble est mal placé.'], ['Il manque un meuble', 'il manque un meuble.']] : [['Une pièce est fausse', 'une pièce est fausse.'], ['Une porte ou une fenêtre est fausse', 'une porte ou une fenêtre est fausse.']]) answer(l, false, (d.room || 'Le plan') + ' : ' + t);
      } else note('Réponds à Claude : « oui », ou dis-lui ce qui ne va pas.');
    } else if (/^https:\\/\\/mehdi-kha\\.github\\.io\\/kutcho\\//.test(d.link || '')) {
      step('Étape 3 sur 3 · Ouvrir dans Kutcho'); $('name').textContent = d.name || 'Ta maison';
      button('Ouvrir dans Kutcho', true, () => ask('ui/open-link', { url: d.link }).then(r => { if (r && r.isError) throw r; }).catch(() => note('Le lien ne s\\'ouvre pas ici. Touche celui que Claude a écrit sous cette carte.')));
      note('Elle s\\'ouvre dans un nouveau projet. Tes autres projets ne changent pas.');
    } else { $('name').textContent = 'Claude corrige quelque chose…'; return size(); }
    if (pic) { $('plan').onload = size; $('plan').src = 'data:image/png;base64,' + pic.data; $('plan').hidden = false; }
    if (rooms.length > 1 && (d.kind !== 'check' || d.room)) { $('rooms').hidden = false; for (const r of rooms) { const li = document.createElement('li'); li.textContent = (r.pieces ? '✓ ' : '') + r.name; if (r.name === d.room) li.className = 'on'; $('rooms').append(li); } }
    size();
  }
  new ResizeObserver(size).observe(document.body);
  ask('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'Kutcho', version: '1.1.0' }, appCapabilities: {} }).then(r => { canAnswer = !!(r && r.hostCapabilities && r.hostCapabilities.message); post({ method: 'ui/notifications/initialized' }); if (data) show(); size(); }, () => {});
</script></body></html>`;
