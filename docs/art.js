// Eigene, verspielte Zeichnungen: jedes Scheinchen hat ein Häuschen mit Gesicht.
const PAPER = {
  500:   { a: '#D5D9D2', b: '#9DA79F', ink: '#4A564F' },
  1000:  { a: '#F6BFB0', b: '#E07F6E', ink: '#8E2B22' },
  2000:  { a: '#BCD8F2', b: '#6FA3DA', ink: '#1F4B85' },
  5000:  { a: '#FBD3A0', b: '#EE9A45', ink: '#8A4A0B' },
  10000: { a: '#C7E6B8', b: '#7FBF71', ink: '#2A632A' },
  20000: { a: '#FBEBA0', b: '#E6C53F', ink: '#756006' },
  50000: { a: '#E2C9EC', b: '#B485CC', ink: '#5D2A78' },
};
const ROOF = {
  500:   '<path d="M84 62 130 32 176 62Z"/>',
  1000:  '<path d="M88 62a42 34 0 0 1 84 0Z"/>',
  2000:  '<path d="M88 62Q122 52 130 22 138 52 172 62Z"/>',
  5000:  '<path d="M94 62a36 26 0 0 1 72 0Z"/><path d="M122 38h16v-9h-16z"/><circle cx="130" cy="25" r="5"/>',
  10000: '<path d="M90 62c0-18 24-12 34-30 2-4 4-8 6-12 2 4 4 8 6 12 10 18 34 12 34 30Z"/>',
  20000: '<path d="M86 62V48l22 10V44l22 10V40l22 10V36l22 10v16Z"/>',
  50000: '<path d="M94 62V44h22V32h28v12h22v18Z"/><path d="M128 32h4V16h-4z"/>',
};
const face = (x, y, ink, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${ink}">
  <circle cx="-13" cy="0" r="3.6"/><circle cx="13" cy="0" r="3.6"/>
  <path d="M-8 7q8 9 16 0" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
  <g fill="#F0705C" opacity=".45"><circle cx="-21" cy="7" r="4.5"/><circle cx="21" cy="7" r="4.5"/></g></g>`;

const star = (x, y) => `<path transform="translate(${x} ${y})" d="M0-6 1.8-1.9 6-1.6 2.8 1.3 3.8 5.6 0 3.3-3.8 5.6-2.8 1.3-6-1.6-1.8-1.9Z"/>`;

export function noteSVG(d) {
  const { a, b, ink } = PAPER[d], n = d / 100;
  let waves = '';
  for (let i = 0; i < 6; i++) waves += `<path d="M0 ${18 + i * 22}q32-18 65 0t65 0 65 0 65 0"/>`;
  return `<svg viewBox="0 0 260 140" aria-hidden="true">
  <rect width="260" height="140" rx="7" fill="${a}"/>
  <path d="M178 0h75a7 7 0 0 1 7 7v126a7 7 0 0 1-7 7h-105Z" fill="${b}" opacity=".55"/>
  <g fill="none" stroke="${b}" opacity=".6">${waves}</g>
  <g fill="${ink}" opacity=".35">${star(72, 50)}${star(62, 72)}${star(70, 94)}${star(190, 50)}${star(200, 72)}${star(192, 94)}</g>
  <g fill="${ink}" opacity=".8">${ROOF[d]}</g>
  <rect x="92" y="62" width="76" height="56" rx="4" fill="${a}" stroke="${ink}" stroke-width="3"/>
  ${face(130, 84, ink)}
  <path d="M82 118h96" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
  <g fill="${ink}" font-family="ui-rounded,-apple-system,system-ui,sans-serif" font-weight="800">
    <text x="12" y="30" font-size="27">${n}</text>
    <text x="248" y="30" font-size="27" text-anchor="end">${n}</text>
    <text x="248" y="129" font-size="21" text-anchor="end">${n} €</text>
    <text x="12" y="128" font-size="11" letter-spacing="1">EURO</text></g>
  <rect x="1" y="1" width="258" height="138" rx="6.5" fill="none" stroke="${ink}" stroke-opacity=".3" stroke-width="1.5"/></svg>`;
}

const METAL = {
  copper: { f: 'url(#g-copper)', e: '#8A4423', ink: '#6A2F14' },
  gold:   { f: 'url(#g-gold)',   e: '#A67A1B', ink: '#73500A' },
  silver: { f: 'url(#g-silver)', e: '#848C91', ink: '#4D565C' },
};
export function coinSVG(d) {
  const outer = d === 200 ? 'silver' : d === 100 ? 'gold' : d >= 10 ? 'gold' : 'copper';
  const inner = d === 200 ? 'gold' : d === 100 ? 'silver' : outer;
  const o = METAL[outer], i = METAL[inner];
  const big = d >= 100 ? d / 100 : d;
  // Das 20-Cent-Stück hat wie das echte sieben Kerben.
  let notch = '';
  if (d === 20) for (let k = 0; k < 7; k++) notch += `<circle cx="50" cy="2.5" r="3" fill="${o.e}" transform="rotate(${k * 360 / 7} 50 50)"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="48" fill="${o.f}" stroke="${o.e}" stroke-width="3"/>${notch}
  <circle cx="50" cy="50" r="${d >= 100 ? 34 : 41}" fill="${i.f}" stroke="${i.e}" stroke-width="1.6" stroke-opacity=".75"/>
  <text x="50" y="${d >= 100 ? 55 : 54}" font-size="${d >= 100 ? 38 : 40}" font-weight="800" text-anchor="middle" fill="${i.ink}" font-family="ui-rounded,-apple-system,system-ui,sans-serif">${big}</text>
  ${face(50, 64, i.ink, d >= 100 ? .55 : .62)}
  <path d="M17 35A37 37 0 0 1 37 16" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="5" stroke-linecap="round"/></svg>`;
}

export const moneySVG = (d) => (d >= 500 ? noteSVG(d) : coinSVG(d));
// Echte Durchmesser in mm, damit die Größen zueinander passen.
export const MM = { 1: 16.25, 2: 18.75, 5: 21.25, 10: 19.75, 20: 22.25, 50: 24.25, 100: 23.25, 200: 25.75 };
