'use strict';
// Dessins de l'appli : un pictogramme par mouvement et l'illustration de la bannière.
const DESSINS = (() => {
  // Chaque dessin : tête [x,y], corps (traits clairs), matériel (traits rouges), décor (traits gris)
  const alt = (x, y) => `M${x - 6} ${y}H${x + 6}M${x - 7} ${y - 4}V${y + 4}M${x + 7} ${y - 4}V${y + 4}`;
  const altV = (x, y) => `M${x} ${y - 5}V${y + 5}M${x - 4} ${y - 6}H${x + 4}M${x - 4} ${y + 6}H${x + 4}`;
  const barre = y => `M6 ${y}H58M12 ${y - 7}V${y + 7}M52 ${y - 7}V${y + 7}`;
  const P = {
    couche: [[11, 36], 'M19 38H36L46 35L49 54M24 37L25 20', alt(25, 17), 'M8 45H42M14 45V57M37 45V57'],
    incline: [[14, 20], 'M19 27L31 44L46 43L49 57M23 30L37 21', alt(40, 19), 'M10 27L27 51H40M27 51V58'],
    ecarte: [[32, 13], 'M32 22V37M32 24L21 28L13 22M32 24L43 28L51 22M32 37L25 57M32 37L39 57', 'M13 22L4 9M51 22L60 9', 'M3 5V59M61 5V59'],
    militaire: [[32, 17], 'M32 27V39M32 28L20 25L20 10M32 28L44 25L44 10M32 39L26 58M32 39L38 58', barre(9), ''],
    laterale: [[32, 12], 'M32 22V37M32 24L10 23M32 24L54 23M32 37L26 58M32 37L38 58', altV(8, 25) + altV(56, 25), ''],
    triceps: [[25, 12], 'M25 21L24 37L22 58M24 37L30 58M25 23L23 35L37 38', 'M38 38L46 7M35 36L36 44M40 37L42 44', 'M46 5H56V59'],
    squat: [[32, 12], 'M32 21V35M32 22L22 25L18 18M32 22L42 25L46 18M32 35L19 40L22 57M32 35L45 40L42 57', barre(19), ''],
    presse: [[10, 26], 'M15 32L25 49L37 34L50 27', 'M44 15L57 37M50 26L60 20', 'M8 36L22 57H36'],
    jambes: [[20, 11], 'M20 20V39H37L52 31M20 23L28 36', 'M50 24L56 36', 'M12 16V44H40M18 44V58M36 44V58'],
    mollets: [[32, 10], 'M32 19V34M32 21L23 33M32 21L41 33M32 34L28 51M32 34L36 51', altV(20, 35) + altV(44, 35), 'M20 56H44M20 56V60M44 56V60M54 44V26M50 31L54 26L58 31'],
    tirage: [[32, 21], 'M32 30V45M32 31L19 27L15 13M32 31L45 27L49 13M32 45L24 48L23 59M32 45L40 48L41 59', 'M8 15L14 11H50L56 15M32 11V3', 'M24 52H40'],
    traction: [[32, 17], 'M32 27V42M32 28L21 24L18 9M32 28L43 24L46 9M32 42L27 50L30 59M32 42L37 50L34 59', '', 'M5 7H59M9 7V59M55 7V59'],
    rowing: [[12, 24], 'M19 28L39 33L34 46L37 58M22 29L28 42', alt(28, 45), 'M46 58H20'],
    curl: [[28, 11], 'M28 20L27 37L24 58M27 37L32 58M28 22L29 35L42 28', altV(45, 26), ''],
    dips: [[32, 13], 'M32 22V38M32 23L20 27L20 38M32 23L44 27L44 38M32 38L28 48L34 57M32 38L38 47L42 55', '', 'M13 40H27M37 40H51M15 40V59M49 40V59'],
    terre: [[17, 15], 'M22 21L39 31L31 44L35 57M24 23L23 44', 'M14 47H32M23 47m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0', 'M8 58H52'],
    hanche: [[9, 32], 'M15 35L35 34L46 36L46 57', 'M34 29m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0', 'M6 42H20V57M6 42V57'],
    abdos: [[17, 31], 'M22 37L34 49L45 36L52 53M24 38L36 33', '', 'M8 54H57'],
    cardio: [[36, 10], 'M34 19L30 35L40 43L37 57M30 35L22 45L12 44M34 21L24 26L20 34M34 21L42 29L50 26', '', 'M6 59H58'],
    haltere: [null, '', 'M20 32H44M17 20V44M10 25V39M47 20V44M54 25V39', '']
  };
  // Du plus précis au plus général
  const MOTS = [
    [/incline.*(develop|press|couche)|(develop|press|couche).*incline/, 'incline'], [/militaire|epaule.*(press|develop)|(press|develop).*epaule|overhead|arnold|shoulder/, 'militaire'],
    [/triceps|pushdown|barre au front|skull|kickback/, 'triceps'], [/ecarte|vis a vis|pec ?deck|butterfly|fly|crossover|oiseau|face ?pull/, 'ecarte'],
    [/lateral|frontale/, 'laterale'], [/dips?\b/, 'dips'], [/hip ?thrust|fessier|glute|bridge/, 'hanche'], [/souleve|deadlift|roumain|rdl/, 'terre'],
    [/press.*(cuisse|jambe|incline)|leg ?press|presse/, 'presse'], [/leg ?(curl|ext)|ischio|quadri|adduct|abduct/, 'jambes'], [/mollet|calf/, 'mollets'],
    [/squat|fente|lunge|bulgar/, 'squat'], [/traction|pull ?up|chin ?up/, 'traction'], [/rowing|\brow\b|tirage (horizontal|assis|buste)|bucheron/, 'rowing'],
    [/tirage|lat ?pull|pull ?over|pulldown/, 'tirage'], [/curl|biceps|marteau/, 'curl'], [/couche|bench|develop|pompe|push ?up/, 'couche'],
    [/abdo|crunch|gainage|planche|plank|releve/, 'abdos'], [/course|tapis|velo|cardio|rameur|corde a sauter/, 'cardio']
  ];
  const svg = k => { const [t, c, m, d] = P[k]; return `<svg class="pic" viewBox="0 0 64 64" aria-hidden="true"><path class="pd" d="${d}"/><path class="pc" d="${c}"/>${t ? `<circle class="pt" cx="${t[0]}" cy="${t[1]}" r="5.6"/>` : ''}<path class="pm" d="${m}"/></svg>`; };

  // Coups de pinceau rouges, toujours les mêmes (hasard à graine fixe)
  let g = 11; const h = () => (g = g * 16807 % 2147483647) / 2147483647;
  const pinceau = (x, y, n, L, e, c) => Array.from({ length: n }, (_, i) => {
    const a = x + (h() - .5) * 46, b = x + L - h() * 80, yy = y + i * e, w = e * (.55 + h() * .75);
    return `<path d="M${a.toFixed(1)} ${yy.toFixed(1)}L${b.toFixed(1)} ${(yy - 1.5).toFixed(1)}L${(b - 14).toFixed(1)} ${(yy + w).toFixed(1)}L${(a + 9).toFixed(1)} ${(yy + w * .8).toFixed(1)}Z" fill="${c[i % c.length]}"/>`;
  }).join('');
  const banniere = () => `<svg viewBox="0 0 420 220" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    <g transform="rotate(-34 250 110)">${pinceau(40, 20, 16, 330, 5, ['#2b2730', '#332e39', '#26232b'])}${pinceau(130, 92, 20, 300, 5, ['#c4283d', '#e0304a', '#a81f33', '#d42c45'])}${pinceau(230, 196, 12, 230, 4.5, ['#7c1828', '#96203a'])}</g>
    <path d="M276 78L275 97C262 111 238 115 219 124C190 137 178 160 174 190L168 220H420V176C415 152 398 134 372 124C352 116 327 112 317 97L316 78Z" fill="#141217"/>
    <path d="M296 97C305 113 330 121 356 129C338 139 318 152 309 170C304 181 299 190 296 200C293 190 288 181 283 170C274 152 254 139 236 129C262 121 287 113 296 97Z" fill="#2c2833"/>
    <path d="M296 97C300 122 299 160 296 200C293 190 288 181 283 170C274 152 254 139 236 129C262 121 287 113 296 97Z" fill="#221f28"/>
    <path d="M362 131C388 138 404 155 408 184C396 172 380 164 360 163C352 150 354 138 362 131Z" fill="#3b3644"/><path d="M230 131C204 138 189 155 185 184C197 172 213 164 233 163C240 150 238 138 230 131Z" fill="#25222b"/>
    <path d="M314 176C326 160 342 156 358 170C354 190 340 202 318 208C312 198 310 186 314 176Z" fill="#332f3b"/><path d="M278 176C266 160 250 156 234 170C238 190 252 202 274 208C280 198 282 186 278 176Z" fill="#211e27"/>
    <path d="M296 112V220" stroke="#0a090c" stroke-width="3"/><path d="M322 220C328 212 340 208 352 196M270 220C264 212 252 208 240 196" stroke="#0a090c" stroke-width="2.5" fill="none"/>
    <path d="M278 74C280 88 284 96 288 100H304C310 95 313 86 314 74Z" fill="#292530"/><path d="M303 100C309 95 313 86 314 74L306 78Z" fill="#494353"/>
    <path d="M267 58C266 36 279 22 297 22C316 22 328 37 325 59L329 66L321 68L322 80L313 75L309 90L302 79L294 92L288 78L279 86L278 74L268 76L271 67L262 66Z" fill="#0c0b0e"/>
    <path d="M306 27C317 32 323 43 321 58L314 50C314 41 311 33 306 27ZM300 34C306 41 308 50 306 62L299 52Z" fill="#37323f"/>
    <path d="M327 60C331 57 334 61 331 67C330 71 326 73 324 70Z" fill="#494353"/>
    <path d="M317 97C327 112 352 116 372 124C398 134 415 152 420 176" fill="none" stroke="#ff5a70" stroke-width="2.4" stroke-linecap="round"/></svg>`;

  const O = { push: 'M4 12h16M7 7v10M17 7v10M4 10v4M20 10v4', jambes: 'M9 3c-1 5 1 7 0 11-.5 3-1 4-1 6h9c0-2-3-2-3-3 0-3 2-5 2-8 0-2 1-4 1-6z', pull: 'M3 5h18M6 5v16M18 5v16M10 5v3l2 2 2-2V5M12 10v6', upper: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z' };
  const onglet = n => O[/jamb|leg|lower|bas|cuisse|quad|ischio/.test(n) ? 'jambes' : /pull|dos|tirage|biceps/.test(n) ? 'pull' : /upper|haut|full|bras|arm/.test(n) ? 'upper' : 'push'];
  return { exo: n => svg((MOTS.find(m => m[0].test(n)) ?? [, 'haltere'])[1]), tous: () => Object.keys(P).map(k => [k, svg(k)]), banniere: banniere(), onglet };
})();
