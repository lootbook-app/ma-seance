'use strict';
{
/* ───────── Outils ───────── */
const VERSION = 8; // même numéro que CACHE dans sw.js
const KEY = 'ma-seance-v1';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
const num = v => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0; };
const fr = n => String(Math.round(n * 100) / 100).replace('.', ',');
const grand = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const plur = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const day = (t, o = { weekday: 'short', day: 'numeric', month: 'short' }) => {
  if (!t) return 'Avant l’appli';
  if (new Date(t).getFullYear() !== new Date().getFullYear()) o = { ...o, year: 'numeric' };
  return new Date(t).toLocaleDateString('fr-FR', o);
};
const ago = t => {
  const m = d => new Date(d).setHours(12, 0, 0, 0), n = Math.round((m(Date.now()) - m(t)) / 864e5);
  return n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : n < 14 ? `il y a ${n} jours` : 'le ' + day(t, { day: 'numeric', month: 'long' });
};
const UNITS = { 'kg': 'kg', 'kg/main': 'kg / main', 'pdc': 'poids du corps' };
const rangeTxt = x => !x?.hi ? '' : (x.lo === x.hi ? x.hi : `${x.lo}–${x.hi}`) + (x.sec ? ' s' : '');
const loadTxt = x => x.unit !== 'pdc' && !x.load ? 'Charge à noter' : x.unit === 'pdc' ? 'Poids du corps' + (x.load ? ` + ${fr(x.load)} kg` : '') : `${fr(x.load)} ${UNITS[x.unit]}`;
const I = {
  back: '<path d="m15 5-7 7 7 7"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  pen: '<path d="m4 20 1-4L16 5l3 3L8 19z"/>', up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  cible: '<circle cx="11" cy="13" r="8"/><circle cx="11" cy="13" r="3.5"/><path d="M11 13 20 4M16.5 4.5V8H20"/>', ok: '<path d="m6 12.5 4 4 8-9"/>', temps: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 3h5"/>',
  home: '<path d="M2 12h20M6 7v10M18 7v10M9 9v6M15 9v6"/>', prog: '<path d="M4 19h16M5 15l5-5 3 3 6-7"/>', hist: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', go: '<path d="m9 5 7 7-7 7"/>'
};
const ico = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ───────── Données ───────── */
const newEx = o => ({ id: uid(), name: '', load: 0, unit: 'kg', sets: 3, rest: S?.prefs.rest ?? 120, note: '', lo: 0, hi: 0, ...o });
let S = null, stored = true;
const BARRES = [10, 15, 20];
const PREFS = { rest: 120, sound: true, titre: 'Programme musculation', motto: 'Objectif physique type Toji', barre: 20 };

function first() {
  const ex = [
    ['Développé couché haltères', 30, 'kg/main', 3, 5, 8, [8, 8, 7]],
    ['Développé incliné haltères', 26, 'kg/main', 3, 8, 12, [9, 8, 8]],
    ['Écartés poulie vis-à-vis', 52, 'kg', 2, 12, 15, [15, 15]],
    ['Développé militaire', 32, 'kg', 3, 8, 10, [10, 10]],
    ['Élévations latérales', 0, 'kg/main', 3, 12, 20],
    ['Extension triceps corde', 0, 'kg', 3, 10, 15]
  ].map(([name, load, unit, sets, lo, hi, r]) => ({ x: newEx({ name, load, unit, sets, lo, hi }), r }));
  const s = newSession({ name: 'Push', focus: 'Pecs, épaules, triceps', goal: 'Développer la force et le volume du haut du corps', ex: ex.map(e => e.x) });
  return { v: 2, sessions: [s, newSession({ name: 'Jambes' }), newSession({ name: 'Pull' }), newSession({ name: 'Upper' })], active: null, timer: null, prefs: { ...PREFS },
    logs: [{ id: uid(), sid: s.id, name: 'Séance 1 – Push', start: 0, end: 0, seed: true, items: ex.filter(e => e.r).map(e => item(e.x, e.r)) }] };
}
const newSession = o => ({ id: uid(), name: '', focus: '', goal: '', ex: [], ...o });
function item(x, reps) {
  return { xid: x.id, name: x.name, load: x.load, unit: x.unit, rest: x.rest, reps: reps ?? Array(x.sets).fill(null), ...(x.sec ? { sec: true } : {}) };
}
// Remet d'aplomb des données lues (stockage ou sauvegarde importée)
function clean(d) {
  if (!d || !Array.isArray(d.sessions) || !Array.isArray(d.logs)) return null;
  const id = v => /^[a-z0-9]{4,20}$/.test(v) ? v : uid(), unit = u => UNITS[u] ? u : 'kg';
  const ex = x => ({ id: id(x.id), name: String(x.name ?? 'Exercice').slice(0, 80), load: num(x.load), unit: unit(x.unit), sets: clamp(x.sets | 0, 1, 12), rest: clamp(x.rest | 0, 0, 900), note: String(x.note ?? '').slice(0, 300), lo: clamp(x.lo | 0, 0, 900), hi: clamp(x.hi | 0, 0, 900), ...(x.sec ? { sec: true } : {}) });
  const it = x => ({ xid: id(x.xid), name: String(x.name ?? 'Exercice').slice(0, 80), load: num(x.load), unit: unit(x.unit), rest: clamp(x.rest | 0, 0, 900), reps: (Array.isArray(x.reps) ? x.reps : []).slice(0, 12).map(r => r == null ? null : clamp(r | 0, 0, 999)),
    ...(x.sec ? { sec: true } : {}), ...(x.sub ? { sub: id(x.sub) } : {}), ...(Array.isArray(x.warm) && x.warm.length ? { warm: x.warm.slice(0, 8).map(w => [num(w?.[0]), clamp(w?.[1] | 0, 1, 999)]) } : {}), ...(Array.isArray(x.loads) && x.loads.some(v => v != null) ? { loads: x.loads.slice(0, 12).map(v => v == null ? null : num(v)) } : {}) });
  const log = l => ({ id: id(l.id), sid: id(l.sid), name: String(l.name ?? 'Séance').slice(0, 80), start: +l.start || 0, end: +l.end || 0, ...(l.seed ? { seed: true } : {}), ...(l.note ? { note: String(l.note).slice(0, 500) } : {}), items: (l.items ?? []).map(it) });
  return {
    v: 2, sessions: d.sessions.map(s => ({ id: id(s.id), name: short(s.name).slice(0, 80), focus: String(s.focus ?? '').slice(0, 120), goal: String(s.goal ?? '').slice(0, 160), ex: (s.ex ?? []).map(ex) })),
    logs: d.logs.map(log).sort((a, b) => a.start - b.start), active: d.active ? { ...log(d.active), cur: d.active.cur | 0, ...(+d.active.last ? { last: +d.active.last } : {}) } : null,
    timer: d.timer && +d.timer.end ? { end: +d.timer.end, dur: +d.timer.dur || 120, rang: !!d.timer.rang } : null,
    prefs: { rest: clamp(d.prefs?.rest | 0, 0, 900) || 120, sound: d.prefs?.sound !== false,
      titre: String(d.prefs?.titre ?? PREFS.titre).slice(0, 60), motto: String(d.prefs?.motto ?? PREFS.motto).slice(0, 60), barre: BARRES.includes(d.prefs?.barre) ? d.prefs.barre : 20 }
  };
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { stored = false; }
  if (raw) {
    try {
      const d = JSON.parse(raw);
      // Première version jamais utilisée : on repart du programme complet
      S = d.v === 1 && d.sessions.length === 1 && d.logs.length === 1 && d.logs[0].seed && !d.active ? first() : clean(d);
    } catch { S = null; }
    if (!S) try { localStorage.setItem(KEY + '-abime', raw); } catch {}
  }
  if (!S) { S = first(); save(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); stored = true; } catch { stored = false; }
  const j = JSON.stringify(pourNuage()); // le chrono seul ne compte pas comme une modification
  if (j !== dernier) { dernier = j; nuage?.modifie(); }
}

/* ───────── Sauvegarde en ligne ───────── */
let nuage = null, dernier = '';
const pourNuage = () => clean({ ...S, timer: null });
const sansId = d => JSON.stringify([d.sessions, d.logs, d.prefs], (k, v) => ['id', 'sid', 'xid'].includes(k) ? undefined : v);
// l = ce téléphone, r = en ligne. Rien de ce qui a été noté n'est jeté.
function fusion(l, r, premiere) {
  l = clean(l); r = clean(r); if (!r) return null;
  const neuf = first();
  if (premiere && !l.active && sansId(l) === sansId(clean(neuf))) return r; // appli tout juste installée
  const vrais = [...l.logs.filter(x => !x.seed), ...(l.active ? [l.active] : [])], servi = new Set(vrais.flatMap(x => x.items.map(i => i.xid)));
  if (premiere) { // les identifiants diffèrent après une réinstallation : on rapproche par le nom
    const deBase = new Set(neuf.sessions.flatMap(s => s.ex.map(x => norm(x.name)))), ids = {};
    for (const s of l.sessions) {
      let t = r.sessions.find(o => o.id === s.id) ?? r.sessions.find(o => norm(o.name) === norm(s.name));
      const utiles = s.ex.filter(x => servi.has(x.id) || !deBase.has(norm(x.name)));
      if (!t) { if (!utiles.length) continue; t = { ...s, ex: [] }; r.sessions.push(t); }
      ids[s.id] = t.id;
      for (const x of s.ex) {
        const y = t.ex.find(o => o.id === x.id) ?? t.ex.find(o => norm(o.name) === norm(x.name));
        if (y) ids[x.id] = y.id; else if (utiles.includes(x)) t.ex.push(x);
      }
    }
    for (const g of [...l.logs, ...(l.active ? [l.active] : [])]) { g.sid = ids[g.sid] ?? g.sid; g.items.forEach(i => { i.xid = ids[i.xid] ?? i.xid; if (i.sub) i.sub = ids[i.sub] ?? i.sub; }); }
  } else {
    r.sessions = [...l.sessions, ...r.sessions.filter(o => !l.sessions.some(s => s.id === o.id))]; r.prefs = l.prefs;
  }
  const connus = new Set(r.logs.flatMap(g => g.items.map(i => i.xid))), M = new Map(r.logs.map(g => [g.id, g]));
  for (const g of l.logs) {
    if (g.seed && !M.has(g.id)) { g.items = g.items.filter(i => !connus.has(i.xid)); if (!g.items.length) continue; }
    M.set(g.id, g);
  }
  r.logs = [...M.values()].sort((a, b) => a.start - b.start);
  r.active = [l.active, r.active].find(a => a && !M.has(a.id)) ?? null;
  return r;
}
nuage = creerNuage({
  url: NUAGE_URL, cle: NUAGE_CLE, lire: () => ({ ...pourNuage(), app: VERSION }), fusion,
  ecrire(d) {
    const c = clean(d); if (!c) return false;
    c.timer = c.active && S.active?.id === c.active.id ? S.timer : null;
    S = c; dernier = JSON.stringify(pourNuage());
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
    if (!sheet.open && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) render();
    return true;
  },
  change() { const b = $('#nuage'); if (b && !b.contains(document.activeElement)) b.outerHTML = blocNuage(); }
});
const ETATS = { ok: 'Tout est sauvegardé en ligne.', attente: 'En attente de réseau. Tout est gardé dans le téléphone et partira tout seul.', reconnexion: 'Reconnecte-toi pour que la sauvegarde reprenne. Rien n’est perdu sur ce téléphone.', illisible: 'La sauvegarde en ligne n’a pas pu être lue. Rien n’a été remplacé.' };
function blocNuage() {
  if (!nuage.actif) return '';
  const c = nuage.compte;
  const form = `<form id="fcompte" class="stack"><label>E-mail<input id="cmail" type="email" name="email" autocomplete="username" autocapitalize="off" required value="${esc(c?.email ?? '')}"></label>
    <label>Mot de passe<input id="cpass" type="password" name="password" autocomplete="current-password" minlength="8" required></label>
    <p id="cmsg" class="warn small" role="alert" hidden></p>
    <button class="btn main" value="in">Me connecter</button>${c ? '' : '<button class="btn" value="up">Créer mon compte</button>'}<button type="button" class="btn ghost" data-a="oubli">Mot de passe oublié ?</button></form>`;
  return `<div class="lab" id="nuage">Sauvegarde en ligne${c?.connecte
    ? `<p class="mute small" style="font-weight:400">${ETATS[c.etat]}<br>Compte : ${esc(c.email)}</p><button class="btn" data-a="mdp">Changer mon mot de passe</button><button class="btn ghost" data-a="deco">Me déconnecter</button>`
    : `<p class="mute small" style="font-weight:400">${c ? ETATS.reconnexion : 'Avec un compte, tu retrouves tout même si tu supprimes l’appli ou changes de téléphone. Mot de passe : 8 caractères au moins, laisse l’iPhone le retenir.'}</p>${form}`}</div>`;
}
const REFUS = { invalid_credentials: 'E-mail ou mot de passe incorrect.', user_already_exists: 'Ce compte existe déjà. Touche « Me connecter ».', email_exists: 'Ce compte existe déjà. Touche « Me connecter ».', weak_password: 'Mot de passe trop simple. Essaie plus long.', email_address_invalid: 'Cette adresse e-mail n’est pas acceptée.', validation_failed: 'Vérifie ton adresse e-mail.', signup_disabled: 'La création de compte est fermée.', email_not_confirmed: 'Ce compte attend une confirmation par e-mail.', same_password: 'C’est déjà ton mot de passe actuel.', reconnexion: 'Ta connexion a expiré. Reconnecte-toi, puis réessaie.', reauthentication_needed: 'Déconnecte-toi, reconnecte-toi, puis réessaie.', over_request_rate_limit: 'Trop d’essais. Attends quelques minutes.', over_email_send_rate_limit: 'Trop d’essais. Attends une heure.' };
document.addEventListener('submit', async e => {
  const f = e.target, mdp = f.id === 'fmdp'; if (!mdp && f.id !== 'fcompte') return;
  e.preventDefault();
  const up = e.submitter?.value === 'up', m = f.querySelector('.warn'), b = [...f.querySelectorAll('button')];
  b.forEach(x => { x.disabled = true; }); m.hidden = true;
  try {
    if (mdp) { await nuage.changer($('#nmdp').value); sheet.close(); toast('Mot de passe changé'); }
    else {
      await nuage[up ? 'inscrire' : 'connecter']($('#cmail').value.trim(), $('#cpass').value);
      document.activeElement?.blur(); render();
      toast(nuage.compte?.etat === 'ok' ? 'Connecté. Tes données sont en ligne.' : 'Connecté. La sauvegarde suivra.');
    }
  } catch (x) { m.textContent = REFUS[x.code] ?? (x.http ? 'Le service a refusé. Réessaie plus tard.' : 'Pas de réponse. Vérifie ton réseau.'); m.hidden = false; b.forEach(y => { y.disabled = false; }); }
});

const session = id => S.sessions.find(s => s.id === id);
const short = n => String(n ?? '').replace(/^\s*s[ée]ance\s*\d*\s*[–—:.-]*\s*/i, '').trim();
const label = s => `Séance ${S.sessions.indexOf(s) + 1}` + (s.name ? ' – ' + s.name : '');
const exo = id => { for (const s of S.sessions) for (const x of s.ex) if (x.id === id) return x; };
const done = it => it.reps.some(r => r != null);
const total = it => it.reps.reduce((a, r) => a + (r ?? 0), 0);
// Charge d'une série : la sienne si elle diffère, sinon celle de l'exercice
const ld = (it, k) => it.loads?.[k] ?? it.load;
function setLd(it, k, v) {
  const a = Array.from({ length: Math.max(it.reps.length, k + 1) }, (_, i) => i === k ? v : it.loads?.[i] ?? null).map(x => x === it.load ? null : x);
  if (a.some(x => x != null)) it.loads = a; else delete it.loads;
}
// Nouvelle charge pour la suite : les séries déjà notées gardent la leur
function newLd(it, v) {
  const was = it.reps.map((r, k) => r == null ? null : ld(it, k)); it.load = v; delete it.loads;
  was.forEach((l, k) => { if (l != null) setLd(it, k, l); });
}
const pairs = it => it.reps.flatMap((r, k) => r == null ? [] : [[ld(it, k), r]]);
const topLd = it => Math.max(0, ...pairs(it).map(x => x[0]));
const mixte = it => new Set(pairs(it).map(x => x[0])).size > 1;
const repsTxt = it => it.reps.map((r, k) => r == null ? '–' : r + (ld(it, k) !== it.load ? ` (${fr(ld(it, k))} kg)` : '')).join(' / ') + (it.sec ? ' s' : '');
// Un exercice est reconnu par son identifiant, ou par son nom : le même dans deux séances n'a qu'un suivi
const noms = new Map(), normC = s => { let v = noms.get(s); if (v == null) noms.set(s, v = norm(s)); return v; };
function memeExo(ref) {
  const id = typeof ref === 'string' ? ref : ref.xid;
  let x = typeof ref === 'string' ? exo(id) : ref;
  if (!x) for (const l of S.logs) for (const i of l.items) if (i.xid === id) x = i;
  if (!x) return () => false;
  const n = normC(x.name);
  return i => !!i.sec === !!x.sec && done(i) && (i.xid === id || (i.unit === x.unit && normC(i.name) === n));
}
const hist = (ref, avant) => { const m = memeExo(ref), k = avant ? S.logs.indexOf(avant) : -1; return (k < 0 ? S.logs : S.logs.slice(0, k)).flatMap(log => { const it = log.items.find(m); return it ? [{ log, it }] : []; }); };
// Dernière fois que cet exercice a été fait, avant le log donné
function prev(ref, log) {
  const m = memeExo(ref), i = S.logs.indexOf(log);
  for (let k = (i < 0 ? S.logs.length : i) - 1; k >= 0; k--) { const it = S.logs[k].items.find(m); if (it) return it; }
}
// Record : plus lourd que jamais, ou plus de reps à la charge la plus lourde
function record(it, k, avant) {
  if (it.reps[k] == null || !avant.length) return false;
  const l = ld(it, k), r = it.reps[k], P = [...avant.flatMap(h => pairs(h.it)), ...pairs({ ...it, reps: it.reps.map((v, i) => i < k ? v : null) })], m = Math.max(...P.map(x => x[0]));
  return l > m || (l === m && r > Math.max(...P.filter(x => x[0] === m).map(x => x[1])));
}
// Meilleure série estimée sur une répétition (formule d'Epley)
const rm = it => Math.max(0, ...pairs(it).filter(x => x[1]).map(([l, r]) => r === 1 ? l : l * (1 + r / 30)));
function trend(a, b) { // a = avant, b = maintenant
  if (!a || !b || a.unit !== b.unit) return null;
  const t = (d, u) => ({ up: d > 0, txt: d ? (d > 0 ? '+' : '−') + u(Math.abs(d)) : 'pareil' }), k = topLd(b) - topLd(a);
  if (k) return t(k, v => fr(v) + ' kg');
  if (mixte(a) || mixte(b)) { const vol = i => pairs(i).reduce((n, [l, r]) => n + l * r, 0) * (i.unit === 'kg/main' ? 2 : 1); return t(vol(b) - vol(a), v => fr(v) + ' kg soulevés'); }
  return t(total(b) - total(a), v => b.sec ? v + ' s' : plur(v, 'rep'));
}
function nextSession() {
  const last = S.logs.findLast(l => !l.seed && session(l.sid));
  return last ? S.sessions[(S.sessions.findIndex(s => s.id === last.sid) + 1) % S.sessions.length] : S.sessions[0];
}
// Semaines d'affilée avec au moins une séance ; la semaine en cours ne casse pas la série
function suite() {
  const lundi = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.toDateString(); };
  const W = new Set(S.logs.filter(l => l.start).map(l => lundi(l.start))), d = new Date(); let n = 0;
  if (!W.has(lundi(d))) d.setDate(d.getDate() - 7);
  while (W.has(lundi(d))) { n++; d.setDate(d.getDate() - 7); }
  return n;
}
const lastOf = sid => S.logs.findLast(l => l.sid === sid && !l.seed);

/* ───────── Navigation ───────── */
const framed = (() => { try { return self !== top; } catch { return true; } })();
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const here = () => location.hash.slice(1) || 'accueil';
const go = h => { if (here() === h) render(true); else location.hash = h; };
let shown = '';

function render(topOfPage) {
  const [name, id] = here().split(/-(.*)/s);
  const V = VIEWS[name] ?? VIEWS.accueil, keep = scrollY, foc = document.activeElement?.id;
  const same = shown === here() && !topOfPage;
  shown = here();
  const html = V(id);
  if (html == null) { location.replace('#accueil'); return; }
  $('#app').innerHTML = html;
  document.body.classList.toggle('busy', ['log', 'modif', 'importer', 'reglages', 'exo'].includes(name));
  document.body.classList.toggle('prog', !['log', 'modif', 'importer', 'reglages', 'exo', 'progres', 'historique'].includes(name));
  const cur = { accueil: 0, progres: 1, historique: 2 }[name];
  $('#tabs').innerHTML = '<ul>' + [['accueil', 'home', 'Programme'], ['progres', 'prog', 'Progression'], ['historique', 'hist', 'Historique']]
    .map(([h, i, t], k) => `<li><button data-a="go" data-h="${h}" ${k === cur ? 'aria-current="page"' : ''}>${ico(i)}${t}</button></li>`).join('') + '</ul>';
  scrollTo(0, same ? keep : 0);
  if (same && foc) document.getElementById(foc)?.focus({ preventScroll: true });
  if (name === 'exo') drawChart();
  tick(); awake();
}

/* ───────── Vues ───────── */
const head = (t, back, extra = '') => `<header class="head">${back ? `<button class="ico" data-a="go" data-h="${back}" aria-label="Retour">${ico('back')}</button>` : ''}<h1>${esc(t)}</h1>${extra}</header>`;

const rappel = () => {
  const c = nuage.compte;
  if (!nuage.actif || c?.connecte || framed || (isIOS && !standalone)) return '';
  return `<section class="but"><div style="flex:1"><h3>${c ? 'Sauvegarde arrêtée' : 'Mets tes séances à l’abri'}</h3><p class="mute">${c ? 'Reconnecte-toi pour qu’elle reprenne.' : 'Crée un compte pour ne rien perdre si tu supprimes l’appli.'}</p></div><button class="btn" data-a="go" data-h="reglages">${c ? 'Me connecter' : 'Créer'}</button></section>`;
};
let nouvelle = false, plusTard = 0, touche = 0;
const install = () => {
  if (framed || standalone || !isIOS) return '';
  return `<section class="note"><h2>Installe-la avant de commencer</h2><ol>
    <li>Ouvre cette page dans Safari (pas dans Snapchat ou Insta).</li>
    <li>Touche le bouton Partager. S’il n’est pas visible, il est dans le menu « ··· ».</li>
    <li>Choisis « Sur l’écran d’accueil », puis Ajouter.</li>
    <li>Ouvre l’icône Ma séance.</li></ol>
    <p class="small">Ce que tu notes ici, dans le navigateur, ne suivra pas dans l’appli installée.</p></section>`;
};

const VIEWS = {
  accueil() {
    const s = tabSession(), warn = install() + (stored ? '' : '<section class="note"><h2>Rien n’est enregistré ici</h2><p>Ce navigateur bloque la mémoire de la page. Ouvre l’appli normalement, hors navigation privée.</p></section>');
    const more = '<div class="stack" style="margin-top:12px"><button class="btn wide" data-a="addSession">Créer une séance</button><button class="btn ghost wide" data-a="go" data-h="importer">Coller mon programme</button></div>';
    const top = `${warn}${nouvelle ? '<section class="note"><h2>Nouvelle version prête</h2><p style="margin:6px 0 12px">Tes données et ta séance en cours sont gardées.</p><button class="btn main wide" data-a="maj">Mettre à jour</button></section>' : ''}<header class="titre"><div><h1>${esc(S.prefs.titre)}</h1>${S.prefs.motto ? `<p class="mute">${esc(S.prefs.motto)}</p>` : ''}</div><button class="ico" data-a="go" data-h="reglages" aria-label="Réglages">${ico('gear')}</button></header>`;
    if (!s) return top + rappel() + '<div class="empty"><h2>Crée ta première séance</h2><p>Ajoute tes exercices un par un, ou colle ton programme d’un coup.</p></div>' + more;
    const L = work(), live = L === S.active, all = L.items.flatMap(x => x.reps), n = all.filter(r => r != null).length, pc = all.length ? Math.round(n / all.length * 100) : 0, l = lastOf(s.id);
    return `${top}
      <div class="onglets" role="group" aria-label="Séances">${S.sessions.map((x, i) => `<button id="t-${x.id}" data-a="tab" data-id="${x.id}" aria-pressed="${x === s}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DESSINS.onglet(norm(x.name))}"/></svg><span><b>S${i + 1}</b>${esc(x.name || 'Séance')}${S.active?.sid === x.id ? '<i> en cours</i>' : ''}</span></button>`).join('')}</div>
      <section class="ban ${img ? 'perso' : ''}">${img ? `<img src="${esc(img)}" alt="">` : DESSINS.banniere}<div><h2>Séance ${S.sessions.indexOf(s) + 1}${s.name ? ` – <em>${esc(s.name)}</em>` : ''}</h2>${s.focus ? `<p>${esc(s.focus)}</p>` : ''}${l ? `<p class="mute small">Faite ${ago(l.start)}</p>` : ''}<button class="lien" data-a="go" data-h="modif-${s.id}">${ico('pen')}Modifier</button></div></section>
      ${rappel()}${s.goal ? `<section class="but">${ico('cible')}<div><h3>Objectif de la séance</h3><p class="mute">${esc(s.goal)}</p></div></section>` : ''}
      ${l?.note ? `<section class="but">${ico('hist')}<div><h3>Ta note de la dernière fois</h3><p class="mute">${esc(l.note)}</p></div></section>` : ''}
      ${L.items.length ? cards(L) + `<div class="suivi"><section><h3>Suivi de séance</h3><div class="row"><svg class="rond" viewBox="0 0 80 80" role="img" aria-label="${pc} % des séries notées"><circle cx="40" cy="40" r="34"/><circle class="v" cx="40" cy="40" r="34" pathLength="100" stroke-dasharray="${pc} 100" ${pc ? '' : 'style="display:none"'}/><text x="40" y="46" text-anchor="middle">${pc}%</text></svg>
        <p class="small"><span class="mute">${live ? 'Durée' : 'Durée estimée'}</span><br><b id="dur">${live ? '' : estim(s) + ' min'}</b><br><span class="mute">${n} / ${plur(all.length, 'série')}</span></p></div></section>
        <button class="btn main" data-a="finish" ${live ? '' : 'disabled'}>${ico('ok')}Séance terminée</button></div>
        <h2 class="sec">Ton programme</h2><button class="btn wide" data-a="addExLive">Ajouter un exercice à cette séance</button>`
      : `<div class="empty"><h2>Aucun exercice ici</h2><p>Ajoute-les un par un, ou colle ton programme depuis ChatGPT.</p><button class="btn main" data-a="addExLive">Ajouter un exercice</button><button class="btn" data-a="go" data-h="importer">Coller mon programme</button></div>`}
      ${L.items.length ? more : '<div class="stack fin"><button class="btn wide" data-a="addSession">Créer une séance</button></div>'}`;
  },

  log(id) {
    const L = S.logs.find(l => l.id === id); if (!L) return null;
    return `<header class="sticky"><button class="ico" data-a="go" data-h="historique" aria-label="Retour">${ico('back')}</button><div class="t"><h1>${esc(L.name)}</h1><p class="mute small">${L.seed ? 'Reprise de tes notes d’avant' : day(L.start, { weekday: 'long', day: 'numeric', month: 'long' }) + (L.end > L.start ? ` · ${Math.max(1, Math.round((L.end - L.start) / 6e4))} min` : '')}</p></div></header>
      ${cards(L)}${L.seed ? '' : `<button class="btn wide fin" data-a="partager" data-id="${L.id}">Partager en image</button>`}<label class="fin">Note sur la séance<textarea id="lnote" class="court" data-in="lnote" maxlength="500" placeholder="Ex. mal dormi, épaule sensible">${esc(L.note ?? '')}</textarea></label><div class="fin"><button class="btn ghost warn wide" data-a="delLog" data-id="${L.id}">Supprimer de l’historique</button></div>`;
  },

  modif(id) {
    const s = session(id); if (!s) return null;
    return `${head('Modifier la séance', 'accueil')}
      <div class="stack" style="gap:16px"><label>Nom<input id="sname" data-in="name" data-id="${s.id}" value="${esc(s.name)}" maxlength="80" autocomplete="off" placeholder="Ex. Pull"></label>
      <label>Muscles<input id="sfocus" data-in="focus" data-id="${s.id}" value="${esc(s.focus)}" maxlength="120" autocomplete="off" placeholder="Ex. Dos, biceps"></label>
      <label>Objectif<input id="sgoal" data-in="goal" data-id="${s.id}" value="${esc(s.goal)}" maxlength="160" autocomplete="off" placeholder="Ex. Prendre en largeur de dos"></label></div>
      <h2 class="sec">${s.ex.length ? 'Exercices' : 'Ajoute ton premier exercice'}</h2>
      <ul class="list">${s.ex.map((x, i) => `<li><div class="li" style="gap:8px"><button class="t" style="text-align:start;min-height:44px" data-a="editEx" data-id="${x.id}"><b>${esc(x.name)}</b><span class="mute small">${plur(x.sets, 'série')}${x.hi ? ` de ${rangeTxt(x)}` : ''} · ${loadTxt(x).toLowerCase()} · repos ${mmss(x.rest)}</span></button>
        <span class="move"><button class="ico" data-a="move" data-id="${x.id}" data-d="-1" aria-label="Monter ${esc(x.name)}" ${i ? '' : 'style="visibility:hidden"'}>${ico('up')}</button><button class="ico" data-a="move" data-id="${x.id}" data-d="1" aria-label="Descendre ${esc(x.name)}" ${i < s.ex.length - 1 ? '' : 'style="visibility:hidden"'}>${ico('down')}</button></span></div></li>`).join('')}</ul>
      <div class="stack" style="margin-top:18px"><button class="btn ${s.ex.length ? '' : 'main'} wide" data-a="addEx" data-id="${s.id}">Ajouter un exercice</button>
      ${s.ex.length ? `<button class="btn wide" data-a="dupli" data-id="${s.id}">Dupliquer la séance</button>` : ''}
      <button class="btn ghost warn wide" data-a="delSession" data-id="${s.id}">Supprimer la séance</button></div>`;
  },

  progres() {
    const seen = new Set(), groups = S.sessions.map(s => [label(s), s.ex.map(x => x.id)]);
    groups.forEach(g => g[1].forEach(i => seen.add(i)));
    const old = [...new Set(S.logs.flatMap(l => l.items.filter(done).map(i => i.xid)))].filter(i => !seen.has(i));
    if (old.length) groups.push(['Anciens exercices', old]);
    const vus = new Set();
    const body = groups.map(([n, ids]) => {
      const rows = ids.map(i => {
        const h = hist(i); if (!h.length) return '';
        const cle = h.at(-1).log.id + norm(h.at(-1).it.name); if (vus.has(cle)) return ''; vus.add(cle); // déjà montré dans une autre séance
        const a = h[0].it, b = h.at(-1).it, t = h.length > 1 ? trend(a, b) : null;
        return `<li><button data-a="go" data-h="exo-${i}"><span class="t"><b>${esc(exo(i)?.name ?? b.name)}</b><span class="mute small">${loadTxt(b)} · ${repsTxt(b)}</span></span><span class="r ${t?.up ? 'up' : ''}">${t ? t.txt : ''}<small class="mute">${t ? 'en ' + plur(h.length, 'séance') : '1 séance'}</small></span>${ico('go').replace('<svg', '<svg width="20" height="20" fill="none" stroke="#b0b2b5" stroke-width="2"')}</button></li>`;
      }).join('');
      return rows ? `<h2 class="sec">${esc(n)}</h2><ul class="list">${rows}</ul>` : '';
    }).join('');
    return head('Progression') + (body || '<div class="empty"><h2>Pas encore de courbe</h2><p>Termine une séance et tes exercices apparaissent ici.</p></div>');
  },

  exo(id) {
    const h = hist(id); if (!h.length) return null;
    const b = h.at(-1).it, name = exo(id)?.name ?? b.name, ms = metrics(h), cur = ms.find(m => m[0] === metric) ?? ms[0];
    const P = h.flatMap(x => pairs(x.it)), max = Math.max(...P.map(x => x[0])), br = Math.max(...P.filter(x => x[0] === max).map(x => x[1])) + (b.sec ? ' s' : ' reps');
    return `${head(name, 'progres')}
      ${ms.length > 1 ? `<div class="seg" role="group" aria-label="Mesure">${ms.map(m => `<button id="m-${m[0]}" data-a="metric" data-m="${m[0]}" aria-pressed="${m === cur}">${m[1]}</button>`).join('')}</div>` : ''}
      <div class="read" aria-live="polite"><b id="rv"></b><span class="mute" id="rd"></span></div>
      <svg id="chart" data-id="${esc(id)}" role="img" aria-label="${esc(cur[1])} de ${esc(name)}, séance par séance. Les valeurs sont dans la liste en dessous."></svg>
      <p class="mute small" style="margin-top:6px">${cur[3]}</p>
      <div class="facts"><div><b>${max ? fr(max) + ' kg' : br}</b><span class="mute small">${max ? 'charge max' : 'record'}</span></div>
      <div><b>${br}</b><span class="mute small">meilleure série à cette charge</span></div><div><b>${h.length}</b><span class="mute small">${h.length > 1 ? 'séances notées' : 'séance notée'}</span></div></div>
      <h2 class="sec">Toutes les séances</h2><ul class="list">${[...h].reverse().map(x => { const p = prev(id, x.log), t = trend(p, x.it); return `<li><button data-a="go" data-h="log-${x.log.id}"><span class="t"><b>${loadTxt(x.it)} · ${repsTxt(x.it)}</b><span class="mute small">${day(x.log.start)}</span></span><span class="r ${t?.up ? 'up' : 'mute'}">${t ? t.txt : ''}</span></button></li>`; }).join('')}</ul>`;
  },

  historique() {
    const L = [...S.logs].reverse(), wk = S.logs.filter(l => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return l.start >= d; }).length;
    return head('Historique') + (L.length ? `<p class="mute">${wk ? plur(wk, 'séance') + ' cette semaine' : 'Pas encore de séance cette semaine'}${suite() > 1 ? ` · ${suite()} semaines d’affilée` : ''}</p>
      <ul class="list" style="margin-top:8px">${L.map(l => { const n = l.items.flatMap(i => i.reps).filter(r => r != null).length; return `<li><button data-a="go" data-h="log-${l.id}"><span class="t"><b>${esc(l.name)}</b><span class="mute small">${day(l.start, { weekday: 'long', day: 'numeric', month: 'long' })}</span></span><span class="r">${plur(n, 'série')}<small class="mute">${l.end > l.start ? Math.max(1, Math.round((l.end - l.start) / 6e4)) + ' min' : ''}</small></span></button></li>`; }).join('')}</ul>`
      : '<div class="empty"><h2>Aucune séance terminée</h2><p>Ta première séance apparaîtra ici.</p></div>');
  },

  reglages() {
    return `${head('Réglages', 'accueil')}
      <div class="stack" style="gap:24px"><label>Titre<input id="ptitre" data-in="titre" value="${esc(S.prefs.titre)}" maxlength="60" autocomplete="off"></label>
      <label>Ton objectif<input id="pmotto" data-in="motto" value="${esc(S.prefs.motto)}" maxlength="60" autocomplete="off"></label>
      <div class="lab">Image de la bannière<div class="stack"><label class="btn fichier">Choisir une photo<input id="photo" type="file" accept="image/*"></label>${img ? '<button class="btn ghost" data-a="noImg">Remettre le dessin d’origine</button>' : ''}</div></div>
      <div class="lab">Repos par défaut des nouveaux exercices<div class="step s"><button data-a="defRest" data-d="-15" aria-label="Moins 15 secondes">−15</button><output>${mmss(S.prefs.rest)}</output><button data-a="defRest" data-d="15" aria-label="Plus 15 secondes">+15</button></div></div>
      <div class="lab">Son à la fin du repos<div class="seg" role="group"><button data-a="sound" data-v="1" aria-pressed="${S.prefs.sound}">Activé</button><button data-a="sound" data-v="" aria-pressed="${!S.prefs.sound}">Coupé</button></div>
      <p class="mute small" style="font-weight:400">Garde l’appli ouverte pendant le repos : écran verrouillé, l’iPhone l’empêche de sonner. Le chrono reste juste quand tu reviens.</p></div>
      ${blocNuage()}
      <div class="lab">${nuage.actif ? 'Copie manuelle' : 'Sauvegarde'}<p class="mute small" style="font-weight:400">${nuage.actif ? 'Facultatif si tu as un compte. L’image de la bannière, elle, reste dans ce téléphone.' : 'Tout est rangé dans ce téléphone, nulle part ailleurs. Si tu supprimes l’appli ou changes d’iPhone, il te faut une sauvegarde.'}</p>
      <div class="stack">${framed ? '' : '<button class="btn" data-a="backup">Enregistrer une sauvegarde</button>'}<button class="btn" data-a="copyBackup">Copier la sauvegarde</button><button class="btn" data-a="go" data-h="importer">Coller une sauvegarde ou un programme</button>
      <label class="btn fichier">Ouvrir un fichier de sauvegarde<input id="file" type="file" accept=".json,application/json"></label></div></div>
      <div class="lab">Version ${VERSION}${nouvelle ? '<button class="btn main" data-a="maj">Installer la nouvelle version</button>' : '<button class="btn" data-a="cherche">Chercher une mise à jour</button>'}</div>
      <button class="btn ghost warn" data-a="wipe">Tout effacer</button></div>`;
  },

  importer() {
    return `${head('Coller mon programme', 'accueil')}
      <p>Demande à ChatGPT de sortir tes séances dans le bon format, puis colle sa réponse ici.</p>
      <button class="btn wide" style="margin:14px 0 20px" data-a="copyAsk">Copier la demande pour ChatGPT</button>
      <label>Ton programme<textarea id="paste" data-in="paste" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="# Séance 2 – PULL&#10;Tirage vertical | 60 kg | 3x8-12 | 10/9/8 | repos 2:00&#10;Curl haltères | 14 kg/main | 2x10-15 | 12/11 | repos 1:30"></textarea></label>
      <div id="found"></div>`;
  }
};

// Onglet choisi, sinon la séance en cours, sinon la suivante dans le cycle
let tab = null;
const tabSession = () => session(tab) ?? session(S.active?.sid) ?? nextSession();
// Séance affichée : celle en cours, ou un brouillon tiré du programme (rien n'est créé avant la première série)
function work() {
  const s = tabSession(); if (!s) return null;
  return S.active?.sid === s.id ? S.active : { id: uid(), sid: s.id, name: label(s), start: 0, end: 0, items: s.ex.map(x => item(x)) };
}
function estim(s) {
  const l = S.logs.filter(l => l.sid === s.id && !l.seed && l.end > l.start).slice(-3);
  const m = l.length ? l.reduce((a, x) => a + x.end - x.start, 0) / l.length / 6e4 : s.ex.reduce((a, x) => a + x.sets * (x.rest + 45), 0) / 60;
  return Math.max(5, Math.round(m / 5) * 5);
}
const taille = (reps, n) => { const r = reps.slice(); while (r.length < n) r.push(null); while (r.length > n && r.at(-1) == null) r.pop(); return r; };
// Le programme a changé pendant la séance : on garde ce qui est déjà noté
function sync() {
  const A = S.active, s = A && session(A.sid); if (!s) return;
  const old = A.items, cur = old[A.cur];
  const vus = new Set();
  A.items = s.ex.flatMap(x => {
    const o = old.find(i => i.xid === x.id && !i.sub), subs = old.filter(i => i.sub === x.id);
    [o, ...subs].forEach(i => vus.add(i));
    if (subs.length) return [...(o && done(o) ? [o] : []), ...subs]; // remplacé pour aujourd'hui
    if (!o) return [item(x)];
    const c = { ...o, name: x.name, unit: x.unit, rest: x.rest, reps: taille(o.reps, x.sets) };
    if (!done(o)) { if (x.sec) c.sec = true; else delete c.sec; }
    if (c.load !== x.load) newLd(c, x.load);
    return [c];
  }).concat(old.filter(o => done(o) && !vus.has(o)));
  A.cur = cur ? A.items.findIndex(i => i.xid === cur.xid) : -1;
}

function cards(L) {
  const past = S.logs.includes(L), nx = past ? null : nextSet(L);
  return '<div class="exos">' + L.items.map((it, i) => {
    const av = hist(it, past ? L : null), p = av.at(-1)?.it, x = past ? null : exo(it.xid), n = it.reps.length, k = it.reps.filter(r => r != null).length, same = p && p.load === it.load, up = p?.load && it.load > p.load;
    const monte = x?.hi && same && !mixte(p) && p.reps.length >= n && p.reps.every(r => r != null && r >= x.hi) && !k;
    return `<section class="exo"><div class="h">${DESSINS.exo(norm(it.name))}<div class="t"><h3>${esc(it.name)}</h3><p class="mute">${past ? plur(n, 'série') : `${plur(n, 'série')}${x?.hi ? ` de ${rangeTxt(x)}${x.sec ? '' : ' reps'}` : ''}`}${it.sub && !past ? ' · remplace pour aujourd’hui' : ''}</p></div>
      <svg class="etat ${k === n ? 'fait' : ''}" viewBox="0 0 28 28" role="img" aria-label="${k} sur ${n} notées"><circle cx="14" cy="14" r="11.5"/>${k === n ? '<path d="m9 14.5 3.5 3.5 7-8"/>' : k ? `<circle class="v" cx="14" cy="14" r="11.5" pathLength="100" stroke-dasharray="${k / n * 100} 100"/>` : ''}</svg></div>
      <div class="info"><button class="charge" id="c-${i}" data-a="opt" data-i="${i}" aria-label="${esc(loadTxt(it))}, modifier">${loadTxt(it)}${up ? ` <span class="up">+${fr(it.load - p.load)} kg</span>` : ''}${ico('pen')}</button>
      <span class="${p ? '' : 'mute'}">${p ? `Dernière : ${repsTxt(p)}${same ? '' : ` à ${p.unit === 'pdc' ? '+' : ''}${fr(p.load)} kg`}` : 'Première fois'}</span></div>
      ${monte ? `<div class="conseil"><p class="up small">${x.sec && !it.load ? 'Haut de la fourchette atteint la dernière fois : vise plus long.' : 'Haut de la fourchette atteint la dernière fois.'}</p>${x.sec && !it.load ? '' : `<button class="btn" data-a="monter" data-i="${i}">Passer à ${it.unit === 'pdc' ? '+' : ''}${fr(it.load + pas(it))} kg</button>`}</div>` : ''}${x?.note ? `<p class="memo">${esc(x.note)}</p>` : ''}
      ${it.warm?.length || (nx?.i === i && !k) ? `<button class="lien chauffe" id="w-${i}" data-a="warm" data-i="${i}">${it.warm?.length ? `<span><span class="mute">Échauffement :</span> ${warmTxt(it)}</span>${ico('pen')}` : '+ Échauffement'}</button>` : ''}
      <div class="sets" style="grid-template-columns:repeat(${Math.min(n, 5)},minmax(0,1fr))">${it.reps.map((r, j) => {
        const isN = nx && nx.i === i && nx.k === j, c = r != null ? ld(it, j) : proposee(it, j, p), q = p && ld(p, j) === c ? p.reps[j] : null, d = r != null && q != null ? r - q : null, R = r != null && record(it, j, av);
        const autre = c !== it.load ? fr(c) + ' kg' : '';
        return `<button id="p-${i}-${j}" class="set ${r != null ? 'done' : isN ? 'next' : ''}" data-a="set" data-i="${i}" data-k="${j}" aria-label="${esc(it.name)}, série ${j + 1}, ${r != null ? (it.sec ? r + ' secondes' : plur(r, 'rep')) : 'à noter'}${autre ? ', ' + autre : ''}${R ? ', record' : ''}">${r != null
          ? `<b>${r}${it.sec ? '<i>s</i>' : ''}</b>${autre ? `<small>${autre}</small>` : ''}${autre && d == null && !R ? '' : `<small class="${d > 0 || R ? 'up' : ''}">${R ? 'Record' : d == null ? (it.sec ? 'tenu' : 'reps') : d > 0 ? '+' + d : d < 0 ? '−' + -d : 'pareil'}</small>`}` : `<small>Série ${j + 1}</small><span>${isN ? 'Noter' : it.sec ? 'Durée' : 'Reps'}</span>${autre ? `<small>${autre}</small>` : ''}`}</button>`;
      }).join('')}</div></section>`;
  }).join('') + '</div>';
}
// Palier habituel pour monter : 2 kg par haltère, 2,5 kg sinon, 1 kg quand c'est léger
const pas = it => it.unit === 'pdc' ? 2.5 : it.load < 10 ? 1 : it.unit === 'kg/main' ? 2 : 2.5;
const warmTxt = it => it.warm.map(([l, r]) => (l ? fr(l) + ' kg × ' : '') + r + (it.sec ? ' s' : l ? '' : ' reps')).join(' · ');
// Échauffement conseillé : celui de la dernière fois à la même charge, sinon 50 %, 70 % puis 85 %
function warmIdee(it, p) {
  const n = it.warm?.length ?? 0, a = p?.load === it.load && p.warm?.[n]; if (a) return a;
  const [q, r] = [[.5, 10], [.7, 6], [.85, 3]][Math.min(n, 2)], u = it.load < 10 ? 1 : it.unit === 'kg/main' ? 2 : 2.5;
  return it.unit === 'pdc' || it.sec || !it.load ? [0, it.sec ? 20 : 10] : [Math.round(it.load * q / u) * u, r];
}
function warmSheet(i) {
  const L = current(), it = L.items[i], W = it.warm ?? [], [l, r] = warmIdee(it, prev(it, L)), vals = Array.from({ length: it.sec ? 12 : 20 }, (_, n) => it.sec ? n * 5 + 5 : n + 1);
  open(title('Échauffement', esc(it.name) + '. Ne compte ni dans les records ni dans la progression.') +
    (W.length ? `<ul class="list">${W.map(([a, b], k) => `<li><div class="li"><span class="t"><b>${a ? fr(a) + ' kg × ' : ''}${b}${it.sec ? ' s' : a ? '' : ' reps'}</b></span><button class="ico" style="background:var(--iron)" data-a="warmDel" data-i="${i}" data-k="${k}" aria-label="Retirer cette série d’échauffement">${ico('x')}</button></div></li>`).join('')}</ul>` : '') +
    (W.length >= 8 ? '' : `<div class="lab">Charge<div class="step"><button data-a="rl" data-d="-2.5">−2,5</button><button data-a="rl" data-d="-1">−1</button><input id="rl" inputmode="decimal" aria-label="Charge d’échauffement en kilos" value="${fr(l)}" autocomplete="off"><button data-a="rl" data-d="1">+1</button><button data-a="rl" data-d="2.5">+2,5</button></div></div>
    <div class="lab">${it.sec ? 'Secondes' : 'Reps'}<div class="reps" role="group" aria-label="${it.sec ? 'Secondes' : 'Nombre de reps'}">${vals.map(n => `<button data-a="warmAdd" data-i="${i}" data-n="${n}" class="${n === r ? 'vise' : ''}">${n}</button>`).join('')}</div></div>`));
}
// Charge proposée : celle de cette série la dernière fois, si la charge de base n'a pas changé
const proposee = (it, k, p) => it.loads?.[k] ?? (p && p.load === it.load && p.reps[k] != null ? ld(p, k) : it.load);
// Prochaine série vide : d'abord dans l'exercice où l'on vient de noter, sinon la première de la liste
function nextSet(L = S.active) {
  if (!L) return null;
  const order = [...L.items.keys()], c = L.cur ?? -1;
  if (c >= 0 && c < order.length) order.unshift(...order.splice(c));
  for (const i of order) { const k = L.items[i].reps.indexOf(null); if (k >= 0) return { i, k }; }
  return null;
}

/* ───────── Progression ───────── */
let metric = 'rm';
const metrics = h => [
  ...(h.some(x => x.it.load && x.it.unit !== 'pdc' && !x.it.sec) ? [['rm', 'Force estimée', it => rm(it), 'Ce que tu pourrais soulever sur une seule rep, calculé depuis ta meilleure série (formule d’Epley). C’est une estimation, plus fiable sous 10 reps.', 'kg']] : []),
  ...(h.some(x => x.it.load) ? [['load', 'Charge', it => topLd(it), 'La charge la plus lourde de chaque séance.', 'kg']] : []),
  h.at(-1).it.sec ? ['reps', 'Durée', it => total(it), 'Toutes tes séries additionnées, séance par séance.', 's'] : ['reps', 'Reps', it => total(it), 'Toutes tes reps additionnées, séance par séance.', 'reps']
];
let pick = null;
function drawChart() {
  const el = $('#chart'); if (!el) return;
  const h = hist(el.dataset.id), ms = metrics(h), m = ms.find(x => x[0] === metric) ?? ms[0];
  const W = el.clientWidth, H = 220, L = 40, R = 14, T = 14, B = 30, v = h.map(x => m[2](x.it));
  let lo = Math.min(...v), hi = Math.max(...v);
  const pad = Math.max((hi - lo) * .2, m[4] === 'kg' ? 2 : 2); lo = Math.max(0, lo - pad); hi += pad;
  const raw = (hi - lo) / 3, st = [1, 2, 5, 10, 20, 50, 100, 200].find(s => s >= raw) ?? 500;
  lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
  const X = i => h.length < 2 ? (L + W - R) / 2 : L + 8 + i * (W - R - L - 16) / (h.length - 1), Y = n => T + (hi - n) / (hi - lo) * (H - T - B);
  const s = pick == null ? h.length - 1 : clamp(pick, 0, h.length - 1), pt = h.length > 40 ? 0 : 4.5;
  let g = '';
  for (let n = lo; n <= hi + 1e-9; n += st) g += `<path class="g" d="M${L} ${Y(n)}H${W - R}"/><text x="${L - 8}" y="${Y(n) + 4}" text-anchor="end">${fr(n)}</text>`;
  const dl = l => l.start ? new Date(l.start).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'Avant';
  g += h.length < 2 ? `<text x="${X(0)}" y="${H - 8}" text-anchor="middle">${dl(h[0].log)}</text>` : `<text x="${L}" y="${H - 8}">${dl(h[0].log)}</text><text x="${W - R}" y="${H - 8}" text-anchor="end">${dl(h.at(-1).log)}</text>`;
  if (pick != null) g += `<path class="x" d="M${X(s)} ${T}V${H - B}"/>`;
  g += `<path class="ln" d="M${v.map((n, i) => X(i).toFixed(1) + ' ' + Y(n).toFixed(1)).join('L')}"/>`;
  g += v.map((n, i) => i === s || pt ? `<circle class="${i === s ? 'on' : ''}" cx="${X(i)}" cy="${Y(n)}" r="${i === s ? 6.5 : pt}"/>` : '').join('');
  el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.innerHTML = g;
  $('#rv').textContent = (m[0] === 'rm' ? fr(Math.round(v[s] * 2) / 2) : fr(v[s])) + ' ' + m[4];
  $('#rd').textContent = day(h[s].log.start) + ' · ' + repsTxt(h[s].it) + (h.length < 2 ? ' · la courbe démarre à la 2e séance' : '');
  const move = e => {
    const r = el.getBoundingClientRect(), x = e.clientX - r.left, i = h.reduce((a, _, k) => Math.abs(X(k) - x) < Math.abs(X(a) - x) ? k : a, 0);
    if (i !== pick) { pick = i; drawChart(); }
  };
  el.onpointerdown = move; el.onpointermove = move;
}
addEventListener('resize', () => drawChart());

/* ───────── Panneaux ───────── */
const sheet = $('#sheet');
let onClose = null;
function open(html, closed) {
  onClose = closed ?? null;
  sheet.innerHTML = `<div class="in">${html}</div>`;
  if (!sheet.open) sheet.showModal();
}
sheet.addEventListener('close', () => { const f = onClose; onClose = null; f?.(); });
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
const title = (t, sub = '') => `<div class="tt"><div><h2>${esc(t)}</h2>${sub ? `<p class="mute">${sub}</p>` : ''}</div><button class="ico" style="background:var(--iron)" data-a="close" aria-label="Fermer">${ico('x')}</button></div>`;

const current = () => S.logs.find(l => 'log-' + l.id === here()) ?? work();

function repSheet(i, k) {
  const L = current(), it = L.items[i], p = prev(it, L), last = p?.reps[k], cur = it.reps[k], x = exo(it.xid), c = cur != null ? ld(it, k) : proposee(it, k, p);
  const vals = it.sec ? [...new Set([...Array.from({ length: 60 }, (_, n) => n * 5 + 5), last, cur])].filter(Boolean).sort((a, b) => a - b) : Array.from({ length: 100 }, (_, n) => n + 1);
  open(title(it.name, `Série ${k + 1}${x?.hi ? ` · vise ${rangeTxt(x)}` : ''}`) +
    `<div class="lab">Charge de cette série${it.unit === 'kg/main' ? ' (par main)' : it.unit === 'pdc' ? ' (en plus du corps)' : ''}<div class="step"><button data-a="rl" data-d="-2.5">−2,5</button><button data-a="rl" data-d="-1">−1</button><input id="rl" inputmode="decimal" aria-label="Charge de cette série en kilos" value="${fr(c)}" autocomplete="off"><button data-a="rl" data-d="1">+1</button><button data-a="rl" data-d="2.5">+2,5</button></div></div>
    <div class="lab">${it.sec ? 'Secondes tenues' : 'Reps'}<div class="reps" role="group" aria-label="${it.sec ? 'Secondes' : 'Nombre de reps'}">${vals.map(n => `<button data-a="rep" data-i="${i}" data-k="${k}" data-n="${n}" class="${n === cur ? 'cur' : ''} ${n === last ? 'last' : ''} ${x?.hi && n >= x.lo && n <= x.hi ? 'vise' : ''}">${n}${n === last ? '<small>dernière</small>' : ''}</button>`).join('')}</div></div>
    ${cur != null ? `<div class="row"><button class="btn" data-a="rep" data-i="${i}" data-k="${k}" data-n="${cur}">Garder ${cur}${it.sec ? ' s' : ' reps'}</button><button class="btn ghost warn" data-a="rep" data-i="${i}" data-k="${k}" data-n="">Effacer</button></div>` : ''}`);
  const box = sheet.querySelector('.reps'), aim = cur ?? last ?? it.reps.findLast(r => r != null) ?? (it.sec ? 30 : 8), b = box.children[Math.max(0, vals.findIndex(v => v >= aim))];
  if (b) { box.scrollTop = b.offsetTop - box.offsetTop - 70; b.focus({ preventScroll: true }); }
}

// Un seul panneau pour créer / modifier un exercice, dans le programme ou en pleine séance
let D = null;
function exSheet(o) {
  D = o;
  const x = D.x, names = [...new Set(S.sessions.flatMap(s => s.ex.map(e => e.name)))].sort((a, b) => a.localeCompare(b, 'fr'));
  open(title(D.live ? x.name : D.isNew ? 'Nouvel exercice' : 'Modifier l’exercice') +
    (D.live ? '' : `<label>Nom<input id="xn" list="names" value="${esc(x.name)}" maxlength="80" autocomplete="off" placeholder="Ex. Tirage vertical"></label><datalist id="names">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>`) +
    `<div class="lab">Charge<div class="step"><button data-a="dl" data-d="-2.5">−2,5</button><button data-a="dl" data-d="-1">−1</button><input id="xl" inputmode="decimal" aria-label="Charge en kilos" value="${fr(x.load)}" autocomplete="off"><button data-a="dl" data-d="1">+1</button><button data-a="dl" data-d="2.5">+2,5</button></div>
      <div class="seg" role="group" aria-label="Unité">${Object.entries(UNITS).map(([u, t]) => `<button data-a="du" data-u="${u}" aria-pressed="${x.unit === u}">${u === 'pdc' ? 'corps + kg' : t}</button>`).join('')}</div>
      <div id="dq" ${x.unit === 'kg' ? '' : 'hidden'}><button class="lien" data-a="disques">Quels disques mettre ?</button></div></div>
    <div class="two"><div class="lab">Séries<div class="step s"><button data-a="ds" data-d="-1" aria-label="Une série de moins">−</button><output id="xs">${x.sets}</output><button data-a="ds" data-d="1" aria-label="Une série de plus">+</button></div></div>
    <div class="lab">Repos<div class="step s"><button data-a="dr" data-d="-15" aria-label="15 secondes de moins">−</button><output id="xr">${mmss(x.rest)}</output><button data-a="dr" data-d="15" aria-label="15 secondes de plus">+</button></div></div></div>
    ${D.past ? '' : `<div class="lab">Compter en<div class="seg" role="group" aria-label="Compter en"><button data-a="dc" data-v="" aria-pressed="${!x.sec}">Reps</button><button data-a="dc" data-v="1" aria-pressed="${!!x.sec}">Secondes</button></div></div>
    <div class="lab"><span id="xt">${x.sec ? 'Secondes visées' : 'Reps visées'}</span><div class="fourch"><input id="xa" inputmode="numeric" aria-label="Minimum" value="${x.lo || ''}" placeholder="8" autocomplete="off"><span class="mute">à</span><input id="xb" inputmode="numeric" aria-label="Maximum" value="${x.hi || ''}" placeholder="12" autocomplete="off"></div></div>`}
    ${D.past ? '' : `<label>Note<input id="xo" value="${esc(x.note)}" maxlength="300" autocomplete="off" placeholder="Ex. banc cran 3, prise neutre"></label>`}
    <button class="btn main" data-a="exOk">${D.isNew ? 'Ajouter' : 'Enregistrer'}</button>
    ${D.i == null ? '' : `<button class="btn" data-a="warm" data-i="${D.i}">Noter un échauffement</button>`}
    ${D.i == null ? '' : D.sub ? (D.fait ? '' : `<button class="btn ghost" data-a="revenir" data-i="${D.i}">Remettre l’exercice prévu</button>`) : `<button class="btn ghost" data-a="rempl" data-i="${D.i}">Remplacer pour aujourd’hui</button>`}
    ${D.del ? `<button class="btn ghost warn" data-a="exDel">Supprimer l’exercice</button>` : ''}`,
    () => { const d = D; D = null; if (d && !d.isNew) { d.ok(d.x); save(); render(); } });
  if (D.isNew) $('#xn')?.focus();
}
// Disques à mettre de chaque côté de la barre
function disques(ouvre) {
  const el = $('#dq'); if (!el || (!ouvre && !el.dataset.on)) return; el.dataset.on = 1;
  const B = S.prefs.barre; let c = (num($('#xl').value) - B) / 2; const D1 = [];
  if (c > 0) for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (c >= p - 1e-9) { D1.push(p); c -= p; }
  el.innerHTML = `<div class="seg" role="group" aria-label="Poids de la barre">${BARRES.map(b => `<button data-a="barre" data-b="${b}" aria-pressed="${b === B}">Barre ${b} kg</button>`).join('')}</div>
    <p role="status" class="disques">${c < 0 ? 'C’est plus léger que la barre.' : !D1.length && c < .01 ? 'La barre seule.' : `${D1.length ? `<b>${D1.map(fr).join(' + ')}</b> de chaque côté` : 'Aucun disque ne convient'}${c > .01 ? `<br><span class="mute">Il manque ${fr(c * 2)} kg au total : pas de disques assez petits.</span>` : ''}`}</p>`;
}
function readDraft() {
  if (!D) return;
  const n = $('#xn'); if (n) D.x.name = n.value.trim() || D.x.name;
  D.x.load = num($('#xl').value); if ($('#xo')) D.x.note = $('#xo').value.trim();
  if ($('#xa')) {
    const a = clamp(parseInt($('#xa').value) || 0, 0, 900), b = clamp(parseInt($('#xb').value) || 0, 0, 900);
    D.x.lo = Math.min(a || b, b || a); D.x.hi = Math.max(a, b);
  }
}

/* ───────── Repos ───────── */
let actx = null;
function unlock() { // iOS n'autorise le son qu'après un geste
  if (!S.prefs.sound) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // ne coupe pas la musique
    actx ??= new (self.AudioContext ?? self.webkitAudioContext)();
    if (actx.state !== 'running') actx.resume();
  } catch {}
}
function beep() {
  try { navigator.vibrate?.([200, 100, 200]); } catch {}
  if (!S.prefs.sound || !actx) return;
  try {
    [0, .22, .44].forEach((t, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), a = actx.currentTime + t;
      o.frequency.value = i === 2 ? 1320 : 880; g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(.6, a + .015); g.gain.exponentialRampToValueAtTime(.0001, a + (i === 2 ? .5 : .16));
      o.connect(g).connect(actx.destination); o.start(a); o.stop(a + .55);
    });
  } catch {}
}
function startRest(s) { S.timer = s > 0 ? { end: Date.now() + s * 1000, dur: s, rang: false } : null; restKey = ''; }
let restKey = '';
function tick() {
  const T = S.timer, A = S.active, box = $('#rest'), on = !!(T && A);
  document.body.classList.toggle('resting', on); box.hidden = !on;
  const du = $('#dur');
  if (du && A && A === work() && here() === 'accueil') du.textContent = mmss((Date.now() - A.start) / 1000);
  if (!on) { restKey = ''; return; }
  const left = (T.end - Date.now()) / 1000, over = left <= 0, nx = nextSet(), it = nx && A.items[nx.i];
  const key = [over, nx?.i, nx?.k, it?.load].join();
  if (key !== restKey) {
    restKey = key; box.classList.toggle('go', over);
    box.innerHTML = `<div class="fill"></div><div class="in"><div class="l1"><time></time><div class="n" ${over ? 'role="status"' : ''}><b>${over ? 'C’est reparti' : 'Repos'}</b>${it ? `Série ${nx.k + 1} · ${esc(it.name)}, ${loadTxt(it).toLowerCase()}` : 'Toutes les séries sont notées'}</div></div>
      <div class="l2">${over ? '<button data-a="restAdd" data-d="30">+30 s</button>' : '<button data-a="restAdd" data-d="-15">−15 s</button>'}${over ? '<button data-a="restStop">Fermer</button>' : '<button data-a="restAdd" data-d="15">+15 s</button>'}${over && nx ? `<button class="k" data-a="setNext">Noter la série ${nx.k + 1}</button>` : '<button class="k" data-a="restStop">Passer</button>'}</div></div>`;
  }
  box.querySelector('time').textContent = over ? '+' + mmss(-left) : mmss(Math.ceil(left));
  box.querySelector('.fill').style.transform = `scaleX(${over ? 0 : clamp(1 - left / T.dur, 0, 1)})`;
  if (over && !T.rang) { T.rang = true; save(); if (left > -3) beep(); }
  if (over && left < -1800) { S.timer = null; save(); }
}
setInterval(tick, 250);

// Garde l'écran allumé pendant la séance
let lock = null;
async function awake() {
  const want = S.active && !document.hidden && Date.now() - S.active.start < 108e5;
  try {
    if (want && !lock) { lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null; }); }
    else if (!want && lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { tick(); awake(); });

/* ───────── Import de texte ───────── */
const ASK = `Donne-moi TOUTES mes séances de muscu dans ce format exact, sans rien écrire d'autre, avec un # devant le nom de chaque séance et une ligne par exercice :

# Séance 1 – PUSH
Développé couché haltères | 30 kg/main | 3x5-8 | 8/8/7 | repos 2:00
Dips | poids du corps | 3x8-12 | 12/10/9 | repos 1:30

Dans l'ordre : nom de l'exercice | charge | séries x reps visées | répétitions de ma dernière séance, série par série | temps de repos.
Écris "kg/main" quand la charge est par haltère. Pour un exercice au temps comme le gainage, écris 3x45s. Si tu ne connais pas une info, mets un tiret et n'invente rien.`;

function parse(text) {
  const out = []; let s = null, x = null;
  const reKg = /(\d+(?:[.,]\d+)?)\s*kgs?\b(\s*(?:\/|par|chaque)\s*(?:main|halt[èe]re|bras|c[ôo]t[ée]))?/i, reBody = /poids\s+(?:du|de)\s+corps|\bpdc\b/i,
    reSets = /(?<![\d,.:])(\d{1,2})\s*(?:[x×*]|s[ée]ries?\s+(?:de|x))\s*(\d{1,3})(?![\d]|\s*kg)/i, reReps = /(?<![\d,.:])\d{1,3}(?:\s*[\/,;-]\s*\d{1,3})+(?![\d.:]|\s*kg)/,
    reRange = /(?<![\d,.:\/-]|\d\s)(\d{1,3})\s*(?:[-–]|à)\s*(\d{1,3})(?!\d|\s*kg|\s*[-–\/]\s*\d)/i,
    reRest = /(?:repos|rest)\D{0,6}(\d+)\s*(?::|min(?:utes?)?|m|['’])\s*(\d{1,2})?|(?:repos|rest)\D{0,6}(\d+)|(?<!\d)(\d{1,2}):([0-5]\d)(?!\d)/i;
  for (let l of text.split(/\r?\n/)) {
    l = l.replace(/\*\*|__|`/g, '').trim();
    if (!l || /^[|\s:–—-]+$/.test(l)) continue;
    l = l.replace(/^\|\s*|\s*\|$/g, '');
    const hash = /^#+\s*/.test(l), bullet = /^(?:[-•–*]\s+|\d{1,2}\s*[.)]\s*)/.test(l);
    l = l.replace(/^#+\s*/, '').replace(/^(?:[-•–*]\s+|\d{1,2}\s*[.)]\s*)/, '').trim();
    if (/^exercices?\s*\|/i.test(l)) continue;
    const pipe = l.includes('|'), cells = l.split('|').map(c => c.trim()), info = pipe ? cells.slice(1).join(' | ') : l;
    const kg = info.match(reKg), body = info.match(reBody), rt = info.match(reRest), sans = info.replace(reRest, ' '), st = sans.match(reSets), rg = sans.match(reRange);
    if (rg && +rg[1] >= +rg[2]) rg.length = 0;
    const rs = (rg?.length ? sans.replace(rg[0], ' ') : sans).match(reReps), hits = [kg, body, rs, st, rg?.length ? rg : null, rt].filter(Boolean);
    if (hash || (!pipe && !hits.length && (/^(?:s[ée]ance|jour|day)\b/i.test(l) || (!bullet && /^(?:push|pull|legs?|jambes|upper|lower|full\s*body|haut|bas)\b/i.test(l))))) {
      s = { name: l.replace(/\s*:$/, '').slice(0, 80), ex: [] }; out.push(s); x = null; continue;
    }
    let name = pipe ? cells[0] : hits.length ? l.slice(0, Math.min(...hits.map(m => l.indexOf(m[0])))) : l;
    name = name.replace(/(?:charge|derni[èe]re?|reps?|r[ée]p[ée]titions?|s[ée]ries?|repos)\s*:?\s*$/i, '').replace(/[\s:|,(–—-]+$/, '').trim();
    if (!name) { if (!x) continue; } // ligne « Charge : 30 kg » sous le nom de l'exercice
    else {
      if (!pipe && !hits.length && !bullet && !s) continue; // blabla avant la première séance
      if (/^(?:objectif|s[ée]rie \d|total|note)\b/i.test(name)) continue;
      if (!s) { s = { name: 'Séance ' + (S.sessions.length + 1), ex: [] }; out.push(s); }
      x = { name: name.slice(0, 80), load: 0, unit: 'kg', sets: 3, rest: S.prefs.rest, lo: 0, hi: 0, reps: null, sure: pipe || bullet || hits.length > 0 }; s.ex.push(x);
    }
    if (body) x.unit = 'pdc';
    if (kg) { x.load = num(kg[1]); if (kg[2] && !body) x.unit = 'kg/main'; }
    if (rs) { x.reps = rs[0].match(/\d+/g).slice(0, 12).map(Number); x.sets = x.reps.length; }
    if (st) x.sets = clamp(+st[1], 1, 12);
    if (rg?.length) { x.lo = +rg[1]; x.hi = +rg[2]; } else if (st && +st[2]) x.lo = x.hi = +st[2];
    if (rt) x.rest = clamp(rt[1] ? rt[1] * 60 + (+rt[2] || 0) : rt[3] ? (+rt[3] < 10 ? rt[3] * 60 : +rt[3]) : rt[4] * 60 + +rt[5], 0, 900);
    if (st && /\d\s*s(?:ec(?:ondes?)?)?(?![a-zà-ÿ])/i.test(sans)) x.sec = true;
    if (hits.length) x.sure = true;
  }
  // Une phrase sans chiffre ni puce n'est pas un exercice
  out.forEach(s => { s.ex = s.ex.filter(x => x.sure || (x.name.length < 45 && !/[.!?]$/.test(x.name))); });
  return out.filter(s => s.ex.length);
}
let found = null;
function showFound() {
  const t = $('#paste').value.trim(), box = $('#found'); found = null;
  if (!t) { box.innerHTML = ''; return; }
  if (t[0] === '{') {
    try { found = { backup: clean(JSON.parse(t)) }; } catch {}
    box.innerHTML = found?.backup ? `<h2 class="sec">Sauvegarde reconnue</h2><p>${plur(found.backup.sessions.length, 'programme')}, ${plur(found.backup.logs.length, 'séance')} dans l’historique. Elle remplace tout ce qui est dans l’appli.</p><button class="btn main wide" style="margin-top:14px" data-a="restore">Restaurer la sauvegarde</button>`
      : '<p class="sec">Cette sauvegarde est incomplète ou abîmée. Recopie-la en entier.</p>';
    return;
  }
  const list = parse(t);
  if (!list.length) { box.innerHTML = '<p class="sec">Je ne trouve pas d’exercice là-dedans. Mets un exercice par ligne, comme dans l’exemple.</p>'; return; }
  found = { list };
  box.innerHTML = list.map(s => `<h2 class="sec">${esc(s.name)}</h2>${match(s)?.ex.length ? '<p class="mute small">Tu as déjà cette séance : elle sera mise à jour, ton historique est gardé.</p>' : ''}<ul class="list">${s.ex.map(x => `<li><div class="li"><span class="t"><b>${esc(x.name)}</b><span class="mute small">${plur(x.sets, 'série')}${x.hi ? ` de ${rangeTxt(x)}` : ''} · ${loadTxt(x).toLowerCase()} · repos ${mmss(x.rest)}</span></span><span class="r">${x.reps ? x.reps.join(' / ') : ''}</span></div></li>`).join('')}</ul>`).join('')
    + `<p class="mute small" style="margin:14px 0">Vérifie avant d’ajouter. Tu pourras tout corriger ensuite.</p><button class="btn main wide" data-a="import">Ajouter ${list.length > 1 ? 'ces ' + list.length + ' séances' : 'cette séance'}</button>`;
}
// Séance du même nom, sinon celle du même numéro si elle est encore vide
function match(p) {
  const n = norm(short(p.name)), k = p.name.match(/^\s*s[ée]ance\s*(\d+)/i);
  const o = S.sessions.find(o => n && norm(o.name) === n) ?? (k && S.sessions[k[1] - 1]);
  return o && (norm(o.name) === n || !o.ex.length) ? o : undefined;
}
function importList(list) {
  for (const p of list) {
    let s = match(p);
    if (!s) { s = newSession({ name: short(p.name) }); S.sessions.push(s); }
    const old = s.ex, seed = [];
    s.ex = p.ex.map(({ reps, sure, ...x }) => {
      const o = old.find(e => norm(e.name) === norm(x.name)), e = newEx({ ...x, ...(o ? { id: o.id, note: o.note } : {}) });
      if (reps && !hist(e.id).length) seed.push(item(e, reps));
      return e;
    });
    if (seed.length) S.logs.unshift({ id: uid(), sid: s.id, name: label(s), start: 0, end: 0, seed: true, items: seed });
  }
}

/* ───────── Messages ───────── */
let toastT = 0, snap = null;
function toast(t, undo) {
  snap = undo ?? null; const b = $('#toast');
  b.innerHTML = `<span>${esc(t)}</span>${undo ? '<button data-a="undo">Annuler</button>' : ''}`; b.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { b.hidden = true; snap = null; }, undo ? 7000 : 3000);
}
const shot = () => { const j = JSON.stringify(S), h = here(); return { j, h }; };
async function copy(t, ok) {
  try { await navigator.clipboard.writeText(t); toast(ok); }
  catch { open(title('Copie ce texte', 'Appuie longtemps dessus, puis Tout sélectionner et Copier.') + `<textarea readonly>${esc(t)}</textarea>`); }
}

/* ───────── Actions ───────── */
// La séance démarre au premier geste ; une seule à la fois
function commence(L) {
  if (L === S.active || S.logs.includes(L)) return true;
  if (S.active) { open(title('Une séance est déjà en cours', esc(S.active.name) + '. Termine-la avant d’en commencer une autre.') + '<button class="btn main" data-a="resume">Revenir à cette séance</button><button class="btn" data-a="close">Fermer</button>'); return false; }
  L.start = Date.now(); S.active = L; tab = L.sid; navigator.storage?.persist?.().catch(() => {}); return true;
}
/* ───────── Bilan de fin de séance ───────── */
const duree = L => L.end > L.start ? Math.max(1, Math.round((L.end - L.start) / 6e4)) : 0;
const dureeTxt = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0');
function bilan(L) {
  const records = L.items.flatMap(it => { const av = hist(it, L), R = it.reps.map((r, k) => record(it, k, av) ? k : -1).filter(k => k >= 0); return R.length ? [{ it, k: R.at(-1) }] : []; });
  return { min: duree(L), series: L.items.flatMap(i => i.reps).filter(r => r != null).length, records,
    kg: Math.round(L.items.filter(i => !i.sec).reduce((n, i) => n + pairs(i).reduce((a, [l, r]) => a + l * r, 0) * (i.unit === 'kg/main' ? 2 : 1), 0)) };
}
const recTxt = ({ it, k }) => `${ld(it, k) ? fr(ld(it, k)) + ' kg × ' : ''}${it.reps[k]}${it.sec ? ' s' : ld(it, k) ? '' : ' reps'}`;
function bilanSheet(L) {
  const b = bilan(L), n = nextSession(), mieux = L.items.filter(it => trend(prev(it, L), it)?.up).length; image(L).catch(() => {}); // prête avant qu'il touche « Partager »
  open(title('Séance enregistrée', n && S.sessions.length > 1 ? `La prochaine : ${esc(n.name || label(n))}` : '') +
    `<div class="facts bilan">${b.min ? `<div><b>${dureeTxt(b.min)}</b><span class="mute small">durée</span></div>` : ''}<div><b>${b.series}</b><span class="mute small">${b.series > 1 ? 'séries' : 'série'}</span></div>${b.kg ? `<div><b>${grand(b.kg)} kg</b><span class="mute small">soulevés</span></div>` : ''}</div>
    ${b.records.length ? `<div><h3 class="up">${plur(b.records.length, 'record')}</h3><ul class="list">${b.records.map(r => `<li><div class="li"><span class="t"><b>${esc(r.it.name)}</b></span><span class="r up">${recTxt(r)}</span></div></li>`).join('')}</ul></div>` : mieux ? `<p>${plur(mieux, 'exercice')} en progrès par rapport à la dernière fois.</p>` : ''}
    <button class="btn main" data-a="close">Terminé</button><button class="btn" data-a="partager" data-id="${L.id}">Partager en image</button>`);
}
// Sans les séries laissées vides
const faites = it => { const K = it.reps.flatMap((r, k) => r == null ? [] : [k]); return { ...it, reps: K.map(k => it.reps[k]), loads: K.map(k => ld(it, k)) }; };
const images = new Map();
function image(L) { // une image par séance, refaite si la séance a changé
  const cle = JSON.stringify(L); if (!images.has(cle)) { images.clear(); images.set(cle, dessine(L)); images.get(cle).catch(() => images.delete(cle)); }
  return images.get(cle);
}
async function dessine(L) {
  await Promise.all(['400', '600', '700', 'italic 700'].map(f => document.fonts.load(f + ' 40px Barlow')));
  const N = L.items.length > 7 ? 6 : L.items.length, W = 1080, H = Math.max(1080, 590 + (N < L.items.length ? N + 1 : N) * 104 + 20), M = 84, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), b = bilan(L);
  const txt = (t, x, y, font, coul, max, align = 'left') => { g.font = font + ' Barlow, sans-serif'; g.fillStyle = coul; g.textAlign = align; if (max && g.measureText(t).width > max) { while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); t = t.trimEnd() + '…'; } g.fillText(t, x, y); return g.measureText(t).width; };
  g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, W, H);
  [[760, 70, '#cf2a42'], [862, 26, '#ff5a70'], [920, 118, '#8f1c2e'], [1070, 60, '#cf2a42']].forEach(([x, l, f]) => { g.fillStyle = f; g.beginPath(); g.moveTo(x + 150, 0); g.lineTo(x + 150 + l, 0); g.lineTo(x + l - 110, 400); g.lineTo(x - 110, 400); g.fill(); });
  const f = g.createLinearGradient(0, 120, 0, 400); f.addColorStop(0, '#0a0a0c00'); f.addColorStop(1, '#0a0a0c'); g.fillStyle = f; g.fillRect(0, 0, W, 401);
  const o = g.createLinearGradient(420, 0, 960, 0); o.addColorStop(0, '#0a0a0c'); o.addColorStop(1, '#0a0a0c00'); g.fillStyle = o; g.fillRect(0, 0, W, 401);
  g.fillStyle = '#cf2a42'; g.fillRect(0, 0, 16, H);
  txt(day(L.start, { weekday: 'long', day: 'numeric', month: 'long' }), M, 150, '600 38px', '#ff5a70');
  let t = 92; g.font = `700 ${t}px Barlow`; while (t > 52 && g.measureText(L.name).width > W - 2 * M) g.font = `700 ${--t}px Barlow`;
  txt(L.name, M, 252, `700 ${t}px`, '#fff', W - 2 * M);
  const F = [...(b.min ? [[dureeTxt(b.min), 'durée']] : []), [String(b.series), b.series > 1 ? 'séries' : 'série'], ...(b.kg ? [[grand(b.kg) + ' kg', 'soulevés']] : [])], lw = (W - 2 * M - 24 * (F.length - 1)) / F.length;
  F.forEach(([v, n], i) => { const x = M + i * (lw + 24); g.fillStyle = '#17171c'; g.beginPath(); g.roundRect ? g.roundRect(x, 326, lw, 176, 28) : g.rect(x, 326, lw, 176); g.fill(); txt(v, x + 30, 416, '700 62px', '#fff', lw - 44); txt(n, x + 30, 466, '400 34px', '#a7a2b2'); });
  const rec = new Map(b.records.map(r => [r.it, r]));
  L.items.slice(0, N).forEach((it, i) => {
    const y = 590 + i * 104, r = rec.get(it), w = r ? txt('Record', W - M, y, '700 36px', '#5fd08a', 0, 'right') + 30 : 0;
    txt(it.name, M, y, '600 40px', '#fff', W - 2 * M - w); txt(`${loadTxt(it)} · ${repsTxt(faites(it))}`, M, y + 42, '400 33px', '#a7a2b2', W - 2 * M);
  });
  if (N < L.items.length) txt(`et ${L.items.length - N} autres exercices`, M, 590 + N * 104, '400 36px', '#a7a2b2');
  const blob = await new Promise((ok, non) => c.toBlob(b => b ? ok(b) : non(new Error('image')), 'image/png'));
  return new File([blob], 'ma-seance.png', { type: 'image/png' });
}
// Séance jamais terminée : on propose de la clore à l'heure de la dernière série
let ignoree = '';
function oubliee() {
  const A = S.active; if (!A || sheet.open || document.hidden || ignoree === A.id || !A.items.some(done)) return;
  const t = A.last || A.start; if (Date.now() - t < 108e5) return;
  ignoree = A.id;
  open(title('Tu as oublié de terminer ta séance ?', `${esc(A.name)}. Dernière série notée ${ago(t)} à ${new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.`) +
    `<button class="btn main" data-a="keep" data-end="${t}">Enregistrer, finie à cette heure-là</button><button class="btn" data-a="close">Je continue la séance</button>`);
}
const ACT = {
  go: d => go(d.h),
  close: () => sheet.close(),
  tab(d) { tab = d.id; render(); document.getElementById('t-' + d.id)?.scrollIntoView({ block: 'nearest', inline: 'center' }); },
  set: d => repSheet(+d.i, +d.k),
  setNext() {
    const n = nextSet(); if (!n) return;
    tab = S.active.sid; if (here() !== 'accueil') history.pushState(null, '', '#accueil'); render();
    document.getElementById(`p-${n.i}-${n.k}`)?.scrollIntoView({ block: 'center' }); repSheet(n.i, n.k);
  },
  resume() { tab = S.active?.sid; sheet.close(); go('accueil'); },
  rep(d) {
    const L = current(), it = L.items[+d.i], was = it.reps[+d.k], n = d.n === '' ? null : +d.n;
    const v = num($('#rl')?.value ?? ld(it, +d.k));
    if (!commence(L)) return;
    it.reps[+d.k] = n;
    if (n == null) setLd(it, +d.k, it.load);
    else if (!it.load && it.unit !== 'pdc' && it.reps.filter(r => r != null).length === 1) { it.load = v; const x = L === S.active && exo(it.xid); if (x) x.load = v; } // première charge connue
    else setLd(it, +d.k, v);
    if (L === S.active) {
      if (n != null) { L.cur = +d.i; L.last = Date.now(); }
      if (n != null && was == null) { unlock(); if (nextSet()) startRest(it.rest); else S.timer = null; }
    }
    save(); sheet.close(); render();
    const nx = L === S.active && n != null && was == null ? nextSet() : null; // exercice fini : on montre le suivant
    if (nx && nx.i !== +d.i) document.getElementById(`p-${nx.i}-${nx.k}`)?.closest('.exo').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    if (L === S.active && n != null && was == null && record(it, +d.k, hist(it))) toast(`Record ! ${v ? fr(v) + ' kg × ' : ''}${n}${it.sec ? ' s' : ' reps'}`);
  },
  warm(d) { if (D) { readDraft(); const x = D; D = null; onClose = null; x.ok(x.x); save(); render(); } warmSheet(+d.i); },
  warmAdd(d) {
    const L = current(), it = L.items[+d.i], v = num($('#rl').value); if (!commence(L)) return;
    (it.warm ??= []).push([v, +d.n]);
    if (L === S.active) { L.cur = +d.i; L.last = Date.now(); unlock(); startRest(Math.min(60, it.rest)); }
    save(); sheet.close(); render();
  },
  warmDel(d) { const it = current().items[+d.i]; it.warm.splice(+d.k, 1); if (!it.warm.length) delete it.warm; save(); render(); warmSheet(+d.i); },
  monter(d) {
    const it = current().items[+d.i], x = exo(it.xid); if (!x) return;
    const u = shot(); x.load = it.load + pas(it); sync(); save(); render(); toast(`${x.name} : ${loadTxt(x).toLowerCase()}`, u);
  },
  dupli(d) {
    const s = session(d.id), c = { ...s, id: uid(), name: (s.name || 'Séance') + ' (copie)', ex: s.ex.map(x => ({ ...x, id: uid() })) };
    S.sessions.splice(S.sessions.indexOf(s) + 1, 0, c); tab = c.id; save(); go('modif-' + c.id); scrollTo(0, 0); toast('Séance dupliquée. Change son nom si tu veux.');
  },
  async partager(d) {
    const L = S.logs.find(l => l.id === d.id); if (!L) return;
    let f; try { f = await image(L); } catch { return toast('L’image n’a pas pu être créée.'); }
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') toast('Le partage n’a pas marché. Réessaie.'); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Image téléchargée');
  },
  rl(d) { $('#rl').value = fr(Math.max(0, num($('#rl').value) + +d.d)); },
  dc(d, b) { D.x.sec = !!d.v; b.parentNode.querySelectorAll('button').forEach(e => e.setAttribute('aria-pressed', e === b)); $('#xt').textContent = d.v ? 'Secondes visées' : 'Reps visées'; },
  rempl(d) {
    D = null; const L = current(), it = L.items[+d.i], pris = new Set(L.items.map(i => norm(i.name))), noms = new Map();
    [...S.sessions.flatMap(s => s.ex), ...S.logs.flatMap(l => l.items)].forEach(x => { if (!pris.has(norm(x.name))) noms.set(norm(x.name), x.name); });
    open(title('Remplacer ' + it.name, 'Pour cette séance seulement. Ton programme ne change pas.') +
      `<label>Exercice à la place<input id="rn" maxlength="80" autocomplete="off" placeholder="Ex. Développé couché machine"></label><button class="btn main" data-a="remplOk" data-i="${d.i}">Remplacer</button>
      ${noms.size ? `<div class="lab">Ou un exercice que tu fais déjà<div class="choix">${[...noms.values()].sort((a, b) => a.localeCompare(b, 'fr')).map(n => `<button class="btn" data-a="remplOk" data-i="${d.i}" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div></div>` : ''}`);
  },
  remplOk(d) {
    const name = (d.n ?? $('#rn').value).trim(); if (!name) return $('#rn').focus();
    const L = current(), it = L.items[+d.i], n = norm(name); if (!commence(L)) return;
    const src = S.logs.flatMap(l => l.items).findLast(i => norm(i.name) === n) ?? S.sessions.flatMap(s => s.ex).find(x => norm(x.name) === n);
    const faites = it.reps.filter(r => r != null).length;
    const neuf = { xid: uid(), name, load: src?.load ?? 0, unit: src?.unit ?? 'kg', rest: it.rest, reps: Array(Math.max(1, it.reps.length - faites)).fill(null), sub: it.sub ?? it.xid, ...(src?.sec ? { sec: true } : {}), ...(!faites && it.warm ? { warm: it.warm } : {}) };
    if (faites) it.reps = taille(it.reps, 0);
    L.items.splice(+d.i, 1, ...(faites ? [it] : []), neuf); L.cur = L.items.indexOf(neuf);
    save(); sheet.close(); render();
  },
  revenir(d) { D = null; S.active.items.splice(+d.i, 1); sync(); save(); sheet.close(); render(); },
  maj() { save(); location.reload(); },
  async cherche() {
    try { const r = await navigator.serviceWorker?.getRegistration(); if (!r) return toast('Installe d’abord l’appli sur ton écran d’accueil.'); await r.update(); if (!r.installing && !r.waiting && !nouvelle) toast('Tu as la dernière version'); else if (!nouvelle) toast('Mise à jour en téléchargement…'); }
    catch { toast('Pas de réseau. Réessaie plus tard.'); }
  },
  opt(d) {
    const L = current(), it = L.items[+d.i], live = !S.logs.includes(L), x = exo(it.xid);
    exSheet({ live: true, past: !live || !x, i: live ? +d.i : null, sub: it.sub, fait: done(it), x: { sec: it.sec, name: it.name, load: it.load, unit: it.unit, sets: it.reps.length, rest: it.rest, note: x?.note ?? '', lo: x?.lo ?? 0, hi: x?.hi ?? 0 }, ok(v) {
      if (live && x) { Object.assign(x, { sec: v.sec, load: v.load, unit: v.unit, sets: v.sets, rest: v.rest, note: v.note, lo: v.lo, hi: v.hi }); return sync(); }
      if (it.load !== v.load) { if (live) newLd(it, v.load); else { it.load = v.load; if (it.loads) setLd(it, 0, it.loads[0] ?? v.load); } }
      it.unit = v.unit; it.rest = v.rest; it.reps = taille(it.reps, v.sets);
    } });
  },
  finish() {
    const A = S.active; if (!A) return;
    const all = A.items.flatMap(x => x.reps), n = all.filter(r => r != null).length;
    if (!n) return open(title('Aucune série notée') + '<button class="btn main" data-a="close">Continuer la séance</button><button class="btn ghost warn" data-a="drop">Quitter sans enregistrer</button>');
    open(title('Séance terminée ?', `${Math.max(1, Math.round((Date.now() - A.start) / 6e4))} min · ${n} séries sur ${all.length}`) +
      `<ul class="list">${A.items.filter(done).map(it => { const t = trend(prev(it, A), it); return `<li><div class="li"><span class="t"><b>${esc(it.name)}</b><span class="mute small">${loadTxt(it)} · ${repsTxt(it)}</span></span><span class="r ${t?.up ? 'up' : 'mute'}">${t ? t.txt : '1re fois'}</span></div></li>`; }).join('')}</ul>
      <label>Note sur la séance<textarea id="snote" class="court" data-in="lnote" maxlength="500" placeholder="Ex. mal dormi, épaule sensible">${esc(A.note ?? '')}</textarea></label>
      <button class="btn main" data-a="keep">Enregistrer la séance</button><button class="btn" data-a="close">Continuer</button><button class="btn ghost warn" data-a="drop">Abandonner sans enregistrer</button>`);
  },
  keep(d) {
    const A = S.active; A.end = +d.end || Date.now(); delete A.cur; delete A.last; A.items = A.items.filter(done);
    S.logs.push(A); S.active = null; S.timer = null; tab = null; save(); sheet.close(); go('accueil'); scrollTo(0, 0); bilanSheet(A);
  },
  drop() { const u = shot(); S.active = null; S.timer = null; save(); sheet.close(); go('accueil'); toast('Séance abandonnée', u); },
  addSession() { const s = newSession(); S.sessions.push(s); tab = s.id; save(); go('modif-' + s.id); },
  delSession(d) { const u = shot(); S.sessions = S.sessions.filter(s => s.id !== d.id); tab = null; save(); go('accueil'); toast('Séance supprimée', u); },
  delLog(d) { const u = shot(); S.logs = S.logs.filter(l => l.id !== d.id); save(); go('historique'); toast('Séance retirée de l’historique', u); },
  addEx(d) { exSheet({ isNew: true, x: newEx(), ok(x) { session(d.id).ex.push(x); sync(); } }); },
  addExLive() { exSheet({ isNew: true, x: newEx(), ok(x) { tabSession().ex.push(x); sync(); } }); },
  editEx(d) {
    const x = exo(d.id); exSheet({ x: { ...x }, ok(v) { Object.assign(x, v); sync(); }, del() { const u = shot(); S.sessions.forEach(s => { s.ex = s.ex.filter(e => e !== x); }); sync(); toast('Exercice supprimé', u); } });
  },
  exOk() {
    readDraft();
    if (D.isNew) { if (!D.x.name) { $('#xn').focus(); $('#xn').placeholder = 'Donne-lui un nom'; return; } D.ok(D.x); D = null; save(); sheet.close(); render(); } else sheet.close();
  },
  exDel() { const d = D; D = null; d.del(); save(); sheet.close(); render(); },
  dl(d) { $('#xl').value = fr(Math.max(0, num($('#xl').value) + +d.d)); disques(); },
  disques() { disques(true); },
  barre(d) { S.prefs.barre = +d.b; save(); disques(true); },
  du(d, b) { D.x.unit = d.u; $('#dq').hidden = d.u !== 'kg'; b.parentNode.querySelectorAll('button').forEach(e => e.setAttribute('aria-pressed', e === b)); },
  ds(d) { D.x.sets = clamp(D.x.sets + +d.d, 1, 12); $('#xs').textContent = D.x.sets; },
  dr(d) { D.x.rest = clamp(D.x.rest + +d.d, 0, 900); $('#xr').textContent = mmss(D.x.rest); },
  move(d) { const s = S.sessions.find(s => s.ex.some(x => x.id === d.id)), i = s.ex.findIndex(x => x.id === d.id), j = i + +d.d; if (!s.ex[j]) return; [s.ex[i], s.ex[j]] = [s.ex[j], s.ex[i]]; sync(); save(); render(); },
  metric(d) { metric = d.m; render(); },
  restAdd(d) { const T = S.timer, n = Date.now(); if (!T) return; unlock(); T.end = Math.max(n, T.end) + d.d * 1000; T.dur = Math.max(T.dur, (T.end - n) / 1000); T.rang = T.end <= n; restKey = ''; save(); tick(); },
  restStop() { S.timer = null; save(); tick(); },
  defRest(d) { S.prefs.rest = clamp(S.prefs.rest + +d.d, 15, 900); save(); render(); },
  sound(d) { S.prefs.sound = !!d.v; save(); render(); if (d.v) { unlock(); setTimeout(beep, 80); } },
  async backup() {
    const j = JSON.stringify(S), n = new Date(), name = `ma-seance-${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}.json`, f = new File([j], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); toast('Sauvegarde créée'); } catch (e) { if (e.name !== 'AbortError') copy(j, 'Sauvegarde copiée. Colle-la dans Notes.'); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Sauvegarde téléchargée');
  },
  copyBackup: () => copy(JSON.stringify(S), 'Sauvegarde copiée. Colle-la dans Notes.'),
  copyAsk: () => copy(ASK, 'Demande copiée. Colle-la dans ChatGPT.'),
  import() { if (!found?.list) return; const u = shot(), n = found.list.length; importList(found.list); sync(); tab = match(found.list[0])?.id ?? null; found = null; save(); go('accueil'); toast(n > 1 ? n + ' séances ajoutées' : 'Séance ajoutée', u); },
  restore() { if (!found?.backup) return; const u = shot(); S = found.backup; found = null; save(); go('accueil'); toast('Sauvegarde restaurée', u); },
  wipe() { open(title('Tout effacer ?', 'Tes séances, ton historique et tes courbes disparaissent de ce téléphone' + (nuage.compte ? ' et de ta sauvegarde en ligne.' : '.')) + '<button class="btn" data-a="close">Garder mes données</button><button class="btn main" data-a="wipeOk">Tout effacer</button>'); },
  wipeOk() { const u = shot(); S = { v: 2, sessions: [], logs: [], active: null, timer: null, prefs: { ...PREFS } }; tab = null; save(); sheet.close(); go('accueil'); toast('Tout est effacé', u); },
  mdp() {
    open(title('Changer mon mot de passe', 'Tes autres téléphones devront se reconnecter avec le nouveau.') +
      `<form id="fmdp" class="stack"><input type="email" name="email" autocomplete="username" value="${esc(nuage.compte?.email ?? '')}" readonly hidden>
      <label>Nouveau mot de passe<input id="nmdp" type="password" name="password" autocomplete="new-password" minlength="8" required placeholder="8 caractères au moins"></label>
      <button type="button" class="btn ghost" data-a="voir" aria-pressed="false">Voir ce que je tape</button>
      <p class="warn small" role="alert" hidden></p><button class="btn main">Enregistrer</button></form>`);
    $('#nmdp').focus();
  },
  voir(d, b) { const i = $('#nmdp'), v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'Cacher' : 'Voir ce que je tape'; b.setAttribute('aria-pressed', v); },
  oubli() {
    open(title('Mot de passe oublié') + `<p>Regarde d’abord dans les mots de passe enregistrés de ton iPhone, il l’a peut-être retenu.</p>
      <p>Sinon, demande à la personne qui t’a envoyé l’appli de t’en donner un provisoire. Connecte-toi avec, puis touche « Changer mon mot de passe » ici, dans les réglages.</p>
      <p class="mute">Tes séances en ligne ne sont pas perdues.</p><button class="btn main" data-a="close">J’ai compris</button>`);
  },
  deco() { nuage.quitter(); render(); toast('Déconnecté. Tes données restent dans ce téléphone.'); },
  noImg() { img = ''; try { localStorage.removeItem(KEY + '-img'); } catch {} render(); },
  undo() { if (!snap) return; const { j, h } = snap; S = clean(JSON.parse(j)); snap = null; $('#toast').hidden = true; save(); restKey = ''; go(h); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b?.dataset.a !== 'undo') { $('#toast').hidden = true; snap = null; } // le message ne gêne jamais deux gestes de suite
  if (b) ACT[b.dataset.a]?.(b.dataset, b);
});
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.in;
  if (k === 'name' || k === 'focus' || k === 'goal') { const s = session(t.dataset.id); if (s) { s[k] = k === 'name' ? short(t.value) : t.value.trim(); save(); } }
  if (k === 'lnote') { const L = current(); if (t.value.trim()) L.note = t.value.trim(); else delete L.note; save(); }
  if (k === 'titre' || k === 'motto') { S.prefs[k] = t.value.trim() || (k === 'titre' ? PREFS.titre : ''); save(); }
  $('#toast').hidden = true;
  if (k === 'paste') showFound();
});
// Photo de la bannière : réduite puis gardée dans le téléphone
let img = ''; try { img = localStorage.getItem(KEY + '-img') ?? ''; } catch {}
if (!img.startsWith('data:image/')) img = '';
async function photo(f) {
  const u = URL.createObjectURL(f), i = new Image();
  try {
    i.src = u; await i.decode();
    const k = Math.min(1, 1000 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    const d = c.toDataURL('image/jpeg', .82); localStorage.setItem(KEY + '-img', d); img = d; go('accueil'); toast('Image changée');
  } catch { toast('Cette image n’a pas pu être utilisée. Essaie une capture d’écran.'); }
  URL.revokeObjectURL(u);
}
document.addEventListener('change', async e => {
  if (e.target.id === 'photo' && e.target.files[0]) return photo(e.target.files[0]);
  if (e.target.id !== 'file' || !e.target.files[0]) return;
  const t = await e.target.files[0].text(); location.hash = 'importer'; render(); $('#paste').value = t; showFound();
});
document.addEventListener('input', e => { if (e.target.id === 'xl') disques(); });
document.addEventListener('focusin', e => { if (/^x[lab]$/.test(e.target.id)) setTimeout(() => e.target.select?.(), 0); });
// Lit le brouillon juste avant la fermeture (croix, fond, Échap)
sheet.addEventListener('cancel', readDraft);
const close0 = sheet.close.bind(sheet); sheet.close = () => { readDraft(); close0(); };

addEventListener('hashchange', () => { pick = null; if (sheet.open) sheet.close(); render(); });
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { try { S = clean(JSON.parse(e.newValue)) ?? S; render(); } catch {} } });

load();
dernier = JSON.stringify(pourNuage());
render();
nuage.sync();
const NEUF = { 8: [
  '<b>Échauffement</b> : note ces séries à part, elles ne comptent pas dans les records.',
  '<b>Monter la charge</b> : un bouton le propose quand tu as atteint le haut de la fourchette.',
  '<b>Bilan de fin de séance</b>, à partager en image.',
  '<b>Quels disques mettre</b> : touche la charge d’un exercice à la barre.'
] };
// Mises à jour : cherchées pendant que l'appli est ouverte, puis proposées dans une fenêtre
function annonce() {
  if (!nouvelle || document.hidden || sheet.open || Date.now() < plusTard || Date.now() - touche < 1200 || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
  open(title('Nouvelle version disponible', S.active ? 'Ta séance en cours et ton chrono sont gardés.' : 'Tes séances sont gardées.') +
    '<button class="btn main" data-a="maj">Mettre à jour</button><button class="btn ghost" data-a="close">Plus tard</button>', () => { plusTard = Date.now() + 36e5; render(); });
}
oubliee(); document.addEventListener('visibilitychange', oubliee);
document.addEventListener('pointerdown', () => { touche = Date.now(); }, true);
try {
  const v = localStorage.getItem(KEY + '-version'); localStorage.setItem(KEY + '-version', VERSION);
  const neuf = v ? Object.keys(NEUF).filter(n => n > +v && n <= VERSION).flatMap(n => NEUF[n]) : [];
  if (neuf.length) open(title('Quoi de neuf') + `<ul class="neuf">${neuf.map(t => `<li>${t}</li>`).join('')}</ul><button class="btn main" data-a="close">C’est parti</button>`);
  else if (v && +v < VERSION) toast('L’appli est à jour (version ' + VERSION + ')');
} catch {}
if (!framed && 'serviceWorker' in navigator && /^https:|^http:\/\/localhost/.test(location.href)) {
  let avant = !!navigator.serviceWorker.controller, reg = null;
  const chercher = () => { if (!document.hidden) reg?.update().catch(() => {}); };
  navigator.serviceWorker.register('sw.js').then(r => { reg = r; }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!avant) { avant = true; return; } // toute première installation
    nouvelle = true; plusTard = 0; annonce();
  });
  document.addEventListener('visibilitychange', chercher); addEventListener('online', chercher);
  setInterval(chercher, 6e4); setInterval(annonce, 1000);
}
}
