'use strict';
// Sauvegarde en ligne (Supabase). L'adresse et la clé « publishable » sont publiques par nature :
// ce sont les règles de supabase/installation.sql qui protègent les données. Ne jamais mettre ici la clé « secret ».
const NUAGE_URL = 'https://rufeuvwvqoczfektajpo.supabase.co';
const NUAGE_CLE = 'sb_publishable_YPT0DUz78P_31sUjsjW58Q_3BBsrwWk';

function creerNuage({ url, cle, lire, ecrire, fusion, change }) {
  const K = 'ma-seance-nuage';
  // uid, email, jetons (at, rt, exp), rev = dernière version en ligne connue, aEnvoyer = modifications en attente
  let C = null, etat = '', enCours = null, minuteur = 0, n = 0;
  try { C = JSON.parse(localStorage.getItem(K)); } catch {}
  const garder = () => { try { C ? localStorage.setItem(K, JSON.stringify(C)) : localStorage.removeItem(K); } catch {} };
  const dire = e => { if (e !== etat) { etat = e; change(); } };
  const erreur = (code, message) => Object.assign(new Error(message ?? code), { code });

  // La base range les champs dans un autre ordre : on compare sans en tenir compte, ni de la version de l'appli
  const trie = d => JSON.stringify(d, (k, v) => k === 'app' ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);

  async function appel(chemin, { method = 'GET', corps, jeton, prefer } = {}) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
    try {
      const r = await fetch(url + chemin, { method, signal: stop.signal, cache: 'no-store',
        headers: { apikey: cle, 'Content-Type': 'application/json', ...(jeton ? { Authorization: 'Bearer ' + jeton } : {}), ...(prefer ? { Prefer: prefer } : {}) },
        body: corps ? JSON.stringify(corps) : undefined });
      const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch {}
      if (!r.ok) throw Object.assign(erreur(j?.error_code ?? j?.code ?? 'http', j?.msg ?? j?.message), { http: r.status });
      return j;
    } finally { clearTimeout(t); }
  }
  const session = j => ({ at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 });

  async function jeton(force) {
    if (!force && C.exp - Date.now() > 60000) return C.at;
    try { Object.assign(C, session(await appel('/auth/v1/token?grant_type=refresh_token', { method: 'POST', corps: { refresh_token: C.rt } }))); garder(); return C.at; }
    catch (e) { if (e.http === 400 || e.http === 401 || e.http === 403) { C.rt = null; garder(); throw erreur('reconnexion'); } throw e; }
  }
  async function table(suite, o = {}) {
    try { return await appel('/rest/v1/sauvegardes' + suite, { ...o, jeton: await jeton() }); }
    catch (e) { if (e.http !== 401) throw e; return appel('/rest/v1/sauvegardes' + suite, { ...o, jeton: await jeton(true) }); }
  }

  async function tour() {
    for (let essai = 0; essai < 4; essai++) {
      const [loin] = await table(`?select=data,rev&user_id=eq.${C.uid}`);
      if (loin && loin.rev !== C.rev) { // une autre version existe en ligne
        const local = lire(), r = C.rev && !C.aEnvoyer ? loin.data : fusion(local, loin.data, !C.rev);
        if (!r || !ecrire(r)) throw erreur('illisible');
        C.aEnvoyer = trie(lire()) !== trie(loin.data); C.rev = loin.rev; garder();
      }
      const data = lire();
      if (loin && !C.aEnvoyer && !((loin.data.app | 0) < data.app)) return; // après une mise à jour, on note aussi la nouvelle version
      const avant = n, rev = loin ? loin.rev + 1 : 1;
      try {
        const ok = loin ? await table(`?user_id=eq.${C.uid}&rev=eq.${loin.rev}`, { method: 'PATCH', corps: { data, rev }, prefer: 'return=representation' })
          : await table('', { method: 'POST', corps: { data, rev }, prefer: 'return=representation' });
        if (!ok?.length) continue; // modifié entre-temps par un autre appareil
      } catch (e) { if (e.http === 409) continue; throw e; }
      C.rev = rev; if (n === avant) C.aEnvoyer = false; garder();
      if (!C.aEnvoyer) return;
    }
  }
  function sync() {
    clearTimeout(minuteur);
    if (!C?.rt) return Promise.resolve();
    return enCours ??= (async () => {
      try { await tour(); C.vu = Date.now(); garder(); dire(C.aEnvoyer ? 'attente' : 'ok'); if (C.aEnvoyer) minuteur = setTimeout(sync, 1500); }
      catch (e) { dire(e.code === 'reconnexion' ? 'reconnexion' : e.code === 'illisible' ? 'illisible' : 'attente'); if (C?.rt) minuteur = setTimeout(sync, 60000); }
      finally { enCours = null; }
    })();
  }

  async function entrer(chemin, email, password) {
    const j = await appel(chemin, { method: 'POST', corps: { email, password } });
    if (!j?.access_token) throw erreur('email_not_confirmed');
    const meme = C?.uid === j.user.id;
    C = { ...(meme ? C : { rev: 0, aEnvoyer: true }), uid: j.user.id, email: j.user.email, ...session(j) }; garder();
    etat = ''; await sync();
  }
  if (url) {
    addEventListener('online', sync);
    document.addEventListener('visibilitychange', () => { if (!document.hidden || C?.aEnvoyer) sync(); });
  }
  return {
    actif: !!url, sync,
    get compte() { return C && { email: C.email, connecte: !!C.rt, etat: C.rt ? etat || (C.aEnvoyer ? 'attente' : 'ok') : 'reconnexion', vu: C.vu ?? 0 }; },
    modifie() { if (!C) return; n++; if (!C.aEnvoyer) { C.aEnvoyer = true; garder(); } if (!C.rt) return; clearTimeout(minuteur); minuteur = setTimeout(sync, 1500); },
    connecter: (e, p) => entrer('/auth/v1/token?grant_type=password', e, p),
    inscrire: (e, p) => entrer('/auth/v1/signup', e, p),
    async changer(password) {
      await enCours; const o = async force => appel('/auth/v1/user', { method: 'PUT', corps: { password }, jeton: await jeton(force) });
      try { await o(); } catch (e) { if (e.http !== 401) throw e; await o(true); }
    },
    quitter() { const at = C?.at; clearTimeout(minuteur); C = null; garder(); etat = ''; if (at) appel('/auth/v1/logout?scope=local', { method: 'POST', jeton: at }).catch(() => {}); }
  };
}
