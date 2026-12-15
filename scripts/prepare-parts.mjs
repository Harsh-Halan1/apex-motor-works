import { mkdir, writeFile } from 'node:fs/promises';

// Original, schematic illustrations for the fictional Apex demonstration catalog.
const circle = (x, y, r, fill = 'none', extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const ring = (r, inner, fill) => `<path d="M ${r} 0 A ${r} ${r} 0 1 0 -${r} 0 A ${r} ${r} 0 1 0 ${r} 0 M ${inner} 0 A ${inner} ${inner} 0 1 1 -${inner} 0 A ${inner} ${inner} 0 1 1 ${inner} 0" fill="${fill}" fill-rule="evenodd"/>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, i * 360 / n)).join('');
const steel = 'url(#steel)', dark = 'url(#dark)', orange = 'url(#orange)';
const wheel = `<g transform="translate(320 210) rotate(-12) scale(1 .87)">
  ` + circle(12, 14, 151, dark) + ring(151, 127, steel) + ring(128, 115, dark) +
  repeat(10, (_, a) => `<g transform="rotate(${a})"><path d="M -13 -43 L -23 -112 Q -8 -124 8 -120 L 20 -105 L 13 -43 Z" fill="${steel}" stroke="#34434c" stroke-width="2"/><path d="M -8 -54 L -14 -105 L -4 -111 L 5 -57 Z" fill="#53616a"/></g>`) +
  ring(49, 15, steel) + circle(0, 0, 16, dark) +
  repeat(5, (_, a) => `<g transform="rotate(${a})">${circle(0, -31, 6, dark)}</g>`) +
  circle(0, 0, 144, 'none', 'stroke="#edf1ed" stroke-width="2"') + '</g>';
const rotor = `<g transform="translate(318 205) rotate(-15) scale(1 .86)">` +
  circle(12, 12, 147, dark) + ring(147, 63, steel) + ring(105, 101, dark) +
  repeat(24, (_, a) => `<g transform="rotate(${a})"><path d="M 8 -112 Q 22 -123 29 -137" fill="none" stroke="#54636a" stroke-width="3"/></g>`) +
  ring(70, 16, dark) + circle(0, 0, 19, steel) +
  repeat(5, (_, a) => `<g transform="rotate(${a})">${circle(0, -46, 8, '#26363e')}</g>`) + '</g>';
const coil = `<g transform="translate(315 205) rotate(32)">
  <rect x="-13" y="-151" width="26" height="268" rx="7" fill="${steel}"/>
  <rect x="-28" y="-49" width="56" height="163" rx="9" fill="${dark}"/>
  <rect x="-34" y="-55" width="68" height="15" rx="3" fill="${orange}"/>
  <rect x="-35" y="83" width="70" height="18" rx="4" fill="${orange}"/>
  ` + Array.from({length: 10}, (_, i) => `<path d="M -35 ${-36+i*12} Q 0 ${-20+i*12} 35 ${-37+i*12} Q 42 ${-42+i*12} 34 ${-47+i*12}" fill="none" stroke="#b85c28" stroke-width="7" stroke-linecap="round"/><path d="M -33 ${-38+i*12} Q 0 ${-24+i*12} 33 ${-39+i*12}" fill="none" stroke="#f2a35c" stroke-width="2"/>`).join('') +
  circle(0,-157,20,steel) + circle(0,-157,9,dark) + circle(0,133,22,steel) + circle(0,133,10,dark) + '</g>';
const filter = `<g transform="translate(320 205) rotate(-12)">
  <path d="M -123 -55 L 81 -86 L 135 -37 L 135 55 L -76 93 L -123 48 Z" fill="${dark}" stroke="#34434c" stroke-width="3"/>
  <path d="M -123 -55 L 81 -86 L 135 -37 L -76 0 Z" fill="#e7a35c" stroke="#754e30" stroke-width="3"/>
  ` + Array.from({length: 18}, (_, i) => `<path d="M ${-115+i*11} ${-54-i*1.65} l 47 48" stroke="#a36b37" stroke-width="4"/>`).join('') +
  `<path d="M -123 -55 L -76 0 L 135 -37 L 135 55 L -76 93 L -123 48 Z" fill="none" stroke="#35454d" stroke-width="9" stroke-linejoin="round"/>
  <path d="M -76 0 L -76 93" stroke="#657780" stroke-width="5"/></g>`;
const caliper = `<g transform="translate(320 205) rotate(-14)">
  <path d="M -128 -42 Q -113 -95 -62 -100 L 64 -100 Q 108 -91 126 -52 L 139 15 Q 140 59 99 78 L 60 75 L 62 26 L 87 13 L 72 -25 L -62 -25 L -84 12 L -64 36 L -73 81 L -110 67 Q -147 44 -142 2 Z" fill="${dark}" stroke="#34434c" stroke-width="4"/>
  <path d="M -126 -52 Q -112 -92 -60 -94 L 59 -94 Q 103 -87 119 -48 L 104 -23 L 68 -40 L -66 -40 L -94 -15 Z" fill="${orange}" stroke="#814321" stroke-width="3"/>
  <path d="M -58 -72 L 57 -72 M -45 -58 L 45 -58" stroke="#9f4d28" stroke-width="5" stroke-linecap="round"/>
  ` + [-104,104].map(x => circle(x, 22, 12, steel) + circle(x,22,5,dark)).join('') + '</g>';
const intake = `<g transform="translate(320 207) rotate(-16)">
  <path d="M -142 44 Q -160 -20 -107 -63 L -56 -91 Q -18 -108 26 -86 L 95 -50 Q 137 -29 147 10 L 108 35 Q 94 5 68 -8 L 5 -39 Q -17 -51 -40 -39 L -83 -14 Q -105 2 -98 30 Z" fill="${steel}" stroke="#34434c" stroke-width="4"/>
  <ellipse cx="-119" cy="37" rx="29" ry="13" transform="rotate(-18 -119 37)" fill="${dark}" stroke="#34434c" stroke-width="4"/>
  <ellipse cx="127" cy="22" rx="24" ry="13" transform="rotate(-34 127 22)" fill="${dark}" stroke="#34434c" stroke-width="4"/>
  <path d="M -72 -78 Q -48 -55 -42 -40 M -56 -89 Q -30 -64 -25 -47" fill="none" stroke="#d77938" stroke-width="9"/>
  <path d="M -14 -92 Q 5 -91 24 -80 L 87 -48" fill="none" stroke="#eff2ef" stroke-width="3"/></g>`;

const mirror = `<g transform="translate(320 205) rotate(-12)">
  <path d="M -132 31 Q -135 -23 -89 -63 Q -24 -105 52 -72 Q 105 -48 139 5 L 108 37 L -83 75 Z" fill="${dark}" stroke="#293943" stroke-width="4"/>
  <path d="M -132 20 Q -123 -37 -82 -64 Q -15 -98 54 -67 Q 109 -41 135 0 L 104 18 L -74 51 Z" fill="url(#carbon)" stroke="#34434c" stroke-width="3"/>
  <path d="M -111 -4 Q -80 -65 -16 -72 Q 48 -77 89 -36" stroke="#aebbb8" stroke-width="3" fill="none"/>
  <path d="M -82 51 L 104 18 L 108 37 L -83 75 Z" fill="${steel}"/>
  <path d="M -65 55 L 65 30" stroke="#df8a46" stroke-width="4"/>
</g>`;
const grille = `<g transform="translate(320 205) rotate(-7)">
  <path d="M -145 -42 Q -114 -86 0 -84 Q 111 -83 145 -42 L 125 50 Q 72 83 0 83 Q -78 83 -127 50 Z" fill="${dark}" stroke="#34434c" stroke-width="5"/>
  <path d="M -131 -39 Q -103 -71 0 -71 Q 102 -71 131 -39 L 112 41 Q 67 70 0 70 Q -69 70 -113 41 Z" fill="url(#mesh)" stroke="#aeb9b8" stroke-width="4"/>
  <path d="M -7 -70 L -7 70 L 7 70 L 7 -70 Z" fill="${steel}"/>
  <path d="M -116 -52 Q -70 -78 0 -76 Q 70 -78 116 -52" fill="none" stroke="#e2e7e2" stroke-width="3"/>
</g>`;
const splitter = `<g transform="translate(320 205) rotate(-10)">
  <path d="M -156 4 L -111 -51 L -62 -63 Q 0 -37 62 -63 L 111 -51 L 156 4 L 133 45 Q 0 96 -133 45 Z" fill="${dark}" stroke="#34434c" stroke-width="4"/>
  <path d="M -156 -5 L -111 -58 L -62 -70 Q 0 -44 62 -70 L 111 -58 L 156 -5 L 127 23 Q 0 72 -127 23 Z" fill="url(#carbon)" stroke="#34434c" stroke-width="3"/>
  <path d="M -143 6 Q 0 64 143 6" fill="none" stroke="#e49350" stroke-width="4"/>
  <path d="M -109 -50 L -86 -16 M 109 -50 L 86 -16" stroke="#aebbb8" stroke-width="3"/>
</g>`;
const diffuser = `<g transform="translate(320 205) rotate(-12)">
  <path d="M -143 -47 L 94 -73 L 146 -16 L 115 44 L -120 68 L -149 15 Z" fill="url(#carbon)" stroke="#34434c" stroke-width="4"/>
  ` + Array.from({length: 5}, (_, i) => `<path d="M ${-108+i*48} -36 l 19 -3 27 66 -18 33 -16 -21 Z" fill="${dark}" stroke="#34434c" stroke-width="3"/><path d="M ${-107+i*48} -34 l 26 66" stroke="#acb8b5" stroke-width="2"/>`).join('') +
  `<path d="M -140 -44 L 96 -70" stroke="#df8a46" stroke-width="4"/></g>`;
const exhaust = `<g transform="translate(320 205) rotate(-15)">
  ` + [-47,47].map(x => `<g transform="translate(${x} 0)">
    <path d="M -35 35 L -35 -47 Q 0 -73 35 -47 L 35 35 Q 0 65 -35 35 Z" fill="url(#carbon)" stroke="#34434c" stroke-width="3"/>
    <ellipse cy="35" rx="35" ry="20" fill="${steel}" stroke="#34434c" stroke-width="3"/>
    <ellipse cy="35" rx="26" ry="13" fill="${dark}"/>
    <path d="M -27 -48 L -27 18" stroke="#b6c1be" stroke-width="3"/>
  </g>`).join('') + '</g>';
const paddle = `<g transform="translate(320 205) rotate(-14)">
  ` + [-1,1].map(side => `<g transform="translate(${side*66} 0) scale(${side} 1)">
    <path d="M -25 94 L -22 32 Q -14 11 -28 -6 L -36 -79 Q -32 -107 -10 -106 Q 14 -106 26 -75 L 29 -3 Q 25 16 6 36 L 0 95 Z" fill="url(#carbon)" stroke="#34434c" stroke-width="4"/>
    ${circle(-11, 72, 9, steel)}${circle(-11,72,4,dark)}
    <path d="M -27 -68 Q -21 -92 -8 -93" fill="none" stroke="#df8a46" stroke-width="4"/>
  </g>`).join('') + '</g>';

const parts = [
  { code: 'AW-101', title: 'Apex 10-Spoke Alloy Wheel', type: 'Wheels', price: 249, qty: 8, art: 'wheel', drawing: wheel, detail: 'Cast alloy wheel with a ten-spoke face. Confirm diameter, offset and bolt pattern before fitment.' },
  { code: 'AW-201', title: 'Apex Slotted Brake Rotor', type: 'Braking', price: 119, qty: 16, art: 'rotor', drawing: rotor, detail: 'Slotted brake disc for a performance braking setup. Verify disc dimensions and hub pattern against the vehicle.' },
  { code: 'AW-301', title: 'Apex Adjustable Coilover', type: 'Suspension', price: 329, qty: 6, art: 'coilover', drawing: 'COIL', detail: 'Height-adjustable spring and damper assembly. Check mounting points and axle load before installation.' },
  { code: 'AW-401', title: 'Apex Panel Air Filter', type: 'Filtration', price: 39, qty: 24, art: 'filter', drawing: filter, detail: 'Pleated replacement panel filter. Match the airbox dimensions to the vehicle specification.' },
  { code: 'AW-202', title: 'Apex Performance Brake Caliper', type: 'Braking', price: 189, qty: 4, art: 'caliper', drawing: caliper, detail: 'Performance brake caliper assembly. Confirm rotor clearance, mounting and hydraulic compatibility.' },
  { code: 'AW-402', title: 'Apex Intake Coupler Kit', type: 'Intake', price: 59, qty: 12, art: 'intake', drawing: intake, detail: 'Intake pipe coupler kit for a modular intake system. Verify pipe diameters and routing before fitting.' },
  { code: 'AW-501', title: 'Apex Carbon-Style Mirror Caps', type: 'Exterior styling', price: 89, qty: 10, art: 'mirror', drawing: mirror, detail: 'Mirror cap pair with a carbon-style finish. Confirm mirror housing shape and indicator cutouts before fitting.' },
  { code: 'AW-502', title: 'Apex Honeycomb Front Grille', type: 'Exterior styling', price: 145, qty: 7, art: 'grille', drawing: grille, detail: 'Honeycomb grille insert for a sport styling build. Check bumper mounting tabs and sensor positions before fitting.' },
  { code: 'AW-503', title: 'Apex Front Aero Splitter', type: 'Aerodynamics', price: 179, qty: 5, art: 'splitter', drawing: splitter, detail: 'Front splitter with a carbon-style surface. Confirm bumper profile, mounting points and ground clearance.' },
  { code: 'AW-504', title: 'Apex Rear Fin Diffuser', type: 'Aerodynamics', price: 199, qty: 4, art: 'diffuser', drawing: diffuser, detail: 'Rear diffuser with a finned profile. Check bumper shape and exhaust clearance before fitting.' },
  { code: 'AW-505', title: 'Apex Twin Exhaust Tip Set', type: 'Exhaust styling', price: 99, qty: 9, art: 'exhaust', drawing: exhaust, detail: 'Twin exhaust finisher set with a carbon-style sleeve. Verify outlet diameter and mounting clearance.' },
  { code: 'AW-506', title: 'Apex Shift Paddle Extensions', type: 'Interior styling', price: 69, qty: 14, art: 'paddle', drawing: paddle, detail: 'Steering wheel paddle extension pair. Confirm the original paddle shape and attachment method.' },
];
// Demonstration prices in the development store's INR currency.
const inrPrices = [24900, 11900, 32900, 3900, 18900, 5900, 8900, 14500, 17900, 19900, 9900, 6900];
parts.forEach((part, index) => { part.price = inrPrices[index]; });
parts[2].drawing = coil;

function svg(drawing, code) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" fill="none">
  <defs>
    <linearGradient id="steel" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#eef1eb"/><stop offset=".22" stop-color="#aab5b8"/><stop offset=".46" stop-color="#e1e6e2"/><stop offset=".7" stop-color="#89979c"/><stop offset="1" stop-color="#c9d1ce"/></linearGradient>
    <linearGradient id="dark" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#75858b"/><stop offset=".45" stop-color="#3f5059"/><stop offset="1" stop-color="#25343c"/></linearGradient>
    <linearGradient id="orange" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#ffb375"/><stop offset=".5" stop-color="#d97939"/><stop offset="1" stop-color="#a34d22"/></linearGradient>
    <pattern id="carbon" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
      <rect width="12" height="12" fill="#35454d"/><path d="M 0 0 H 6 V 12 H 0 Z" fill="#53646a"/>
      <path d="M 6 0 H 12 M 6 3 H 12 M 6 6 H 12 M 6 9 H 12" stroke="#26363e" stroke-width="2"/>
      <path d="M 2 0 V 12 M 5 0 V 12" stroke="#78868a" stroke-width="1"/>
    </pattern>
    <pattern id="mesh" width="24" height="20" patternUnits="userSpaceOnUse">
      <rect width="24" height="20" fill="#25343c"/><path d="M 0 5 L 6 0 H 18 L 24 5 L 18 10 H 6 Z M -12 15 L -6 10 H 6 L 12 15 L 6 20 H -6 Z M 12 15 L 18 10 H 30 L 36 15 L 30 20 H 18 Z" fill="none" stroke="#76878c" stroke-width="2"/>
    </pattern>
  </defs>
  ${drawing}
  </svg>`;
}

await mkdir('client/public/parts', { recursive: true });
for (const part of parts) await writeFile(`client/public/parts/${part.art}.svg`, svg(part.drawing, part.code));
await mkdir('catalog', { recursive: true });
const quote = value => '"' + String(value).replaceAll('"', '""') + '"';
const headers = ['URL handle','Title','Description','Vendor','Product type','Tags','Published on online store','Status','Option1 name','Option1 value','SKU','Price','Inventory tracker','Inventory quantity','Continue selling when out of stock','Fulfillment service','Product image URL','Image alt text'];
const origin = process.env.CATALOG_ASSET_ORIGIN || 'https://raw.githubusercontent.com/Harsh-Halan1/apex-motor-works/preview/apex-catalog-bridge/client/public';
const rows = parts.map(p => [
  p.title.toLowerCase().replaceAll(' ', '-'), p.title, `<p>${p.detail}</p>`, 'Apex Motor Works', p.type,
  `apex-demo, ${p.code}`, 'false', 'active', 'Title', 'Default Title', p.code, p.price.toFixed(2), 'shopify', p.qty, 'deny', 'manual',
  `${origin}/parts/${p.art}.jpg`, `Illustration of ${p.title}`
]);
await writeFile('catalog/apex-parts.csv', [headers, ...rows].map(row => row.map(quote).join(',')).join('\n') + '\n');
