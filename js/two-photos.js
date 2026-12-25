// Les deux photos à prendre dans chaque pièce, toujours les mêmes : depuis la porte, puis depuis le coin le plus loin.
// Un petit dessin par photo, montré dans l'app (from-claude.js) et dans la conversation avec Claude (connecteur/src/view.js).
export const PHOTOS = ['Depuis la porte, photographie la pièce.', 'Va dans le coin le plus loin, photographie la porte.'];

// Une pièce vue de dessus, la porte en bas à gauche. x, y : la personne ; a : où elle regarde, en degrés (0 vers la droite, sens des aiguilles d'une montre)
function photo(n, x, y, a) {
  const far = 118, p = t => { const r = (a + t) * Math.PI / 180; return `${(x + Math.cos(r) * far).toFixed(1)} ${(y + Math.sin(r) * far).toFixed(1)}`; };
  return `<svg viewBox="0 0 160 150" role="img" aria-label="Photo ${n}">
  <clipPath id="tp${n}"><path d="M10 10H150V126H10z"/></clipPath>
  <path d="M10 10H150V126H10z" fill="#f2f3f5"/>
  <path clip-path="url(#tp${n})" d="M${x} ${y}L${p(-32)}A${far} ${far} 0 0 1 ${p(32)}z" fill="#2443e0" fill-opacity=".22"/>
  <g fill="none" stroke="#c3c6ce" stroke-width="2.5" stroke-linejoin="round"><path d="M56 16H100V60H56zM60 16V27H96V16"/><path d="M144 78H130V114H144"/></g>
  <path d="M54 126H150V10H10V126H22" fill="none" stroke="#0c0d10" stroke-width="5" stroke-linecap="square"/>
  <path d="M22 126V96" stroke="#b5713a" stroke-width="5" stroke-linecap="round"/><text x="62" y="144" font-size="13" fill="#b5713a" font-weight="600" font-family="system-ui,sans-serif">porte</text>
  <g transform="translate(${x} ${y}) rotate(${a})" fill="none" stroke="#2443e0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 0H72M62 -9L72 0L62 9"/></g>
  <g transform="translate(${x} ${y}) rotate(${a})"><rect x="9" y="-8" width="5" height="16" rx="1.5" fill="#0c0d10"/><ellipse rx="7" ry="13" fill="#2443e0"/><circle r="6" fill="#fff"/><circle r="4.5" fill="#2443e0"/></g>
</svg>`;
}
export const DRAWINGS = [photo(1, 38, 124, -52), photo(2, 134, 26, 134)];
