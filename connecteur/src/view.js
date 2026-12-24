// La carte affichée dans la conversation (MCP Apps) : le plan, et le bouton qui l'ouvre dans Kutcho.
// Elle parle à Claude par messages, sans bibliothèque ni adresse extérieure.
export const VIEW_URI = 'ui://kutcho/maison';
export const VIEW_MIME = 'text/html;profile=mcp-app';
export const VIEW = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kutcho</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 14px; background: #fff; color: #0c0d10; font: 16px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  h1 { margin: 0 0 10px; font-size: 20px; letter-spacing: -.01em; }
  img { display: block; width: 100%; max-height: 420px; object-fit: contain; margin-bottom: 12px; }
  button { width: 100%; min-height: 52px; border: 0; border-radius: 26px; background: #2443e0; color: #fff; font: 600 17px/1.2 inherit; font-family: inherit; cursor: pointer; }
  p { margin: 10px 0 0; color: #686b73; font-size: 14px; }
</style></head><body>
<h1 id="name">Je prépare ta maison…</h1><img id="plan" alt="Plan de la maison" hidden><button id="open" hidden>Ouvrir dans Kutcho</button><p id="note" hidden>Elle s'ouvre dans un nouveau projet. Tes autres projets ne changent pas.</p>
<script>
  const $ = id => document.getElementById(id), waiting = new Map(); let next = 1, link = '';
  const post = m => parent.postMessage({ jsonrpc: '2.0', ...m }, '*');
  const ask = (method, params) => new Promise((ok, no) => { const id = next++; waiting.set(id, [ok, no]); post({ id, method, params }); });
  const size = () => post({ method: 'ui/notifications/size-changed', params: { height: Math.ceil(document.documentElement.getBoundingClientRect().height) } });
  addEventListener('message', e => {
    if (e.source !== parent) return;
    const m = e.data; if (!m || m.jsonrpc !== '2.0') return;
    if (m.method === 'ui/notifications/tool-result') return show(m.params || {});
    if (m.method && m.id !== undefined) return post(m.method === 'ping' || m.method === 'ui/resource-teardown' ? { id: m.id, result: {} } : { id: m.id, error: { code: -32601, message: 'Method not found' } });
    const w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); m.error ? w[1](m.error) : w[0](m.result);
  });
  function show(r) {
    const d = r.structuredContent || {}, pic = (r.content || []).find(c => c.type === 'image');
    if (!/^https:\\/\\/mehdi-kha\\.github\\.io\\/kutcho\\//.test(d.link || '')) { $('name').textContent = "La maison n'est pas encore prête."; return size(); }
    link = d.link; $('name').textContent = d.name || 'Ta maison'; $('open').hidden = $('note').hidden = false;
    if (pic) { $('plan').onload = size; $('plan').src = 'data:image/png;base64,' + pic.data; $('plan').hidden = false; }
    size();
  }
  $('open').onclick = () => ask('ui/open-link', { url: link }).then(r => { if (r && r.isError) throw r; }).catch(() => { $('note').textContent = 'Le lien ne s\\u2019ouvre pas ici. Touche celui que Claude a écrit sous cette carte.'; size(); });
  new ResizeObserver(size).observe(document.body);
  ask('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'Kutcho', version: '1.0.0' }, appCapabilities: {} }).then(() => { post({ method: 'ui/notifications/initialized' }); size(); }, () => {});
</script></body></html>`;
