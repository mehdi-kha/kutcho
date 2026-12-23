// Couleurs de l'app utilisées dans la 3D. Elles se règlent à un seul endroit : --accent et --lift dans css/style.css.
const css = getComputedStyle(document.documentElement);
export const ACCENT = css.getPropertyValue('--accent').trim();
export const LIFT = css.getPropertyValue('--lift').trim();
