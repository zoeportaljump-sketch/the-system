/* Where the online saves live. Empty = no sign-in, the game only saves in the browser.
   The publishable key may be public: the rules in account/setup.sql protect the saves. NEVER put a secret or service_role key here. */
const ONLINE = { url: 'https://wggtcnpugaugfafspisd.supabase.co', key: 'sb_publishable_WIZqFris8dognrl5UUVEJA_Fb44USuE', chat: true, pages: true, stock: true, market: true, admin: true }; // chat: true only after account/chat.sql ran, pages: true only after account/pages.sql ran, stock: true only after account/stock.sql ran, admin: true only after account/admin.sql ran

/* Guest and signed-in saves. js/account.js is a copy of this file plus the real online storage: change both.

   The game keeps saving in the browser exactly as now. That is guest mode, and it is always the working copy.
   When a player signs in, this file also keeps one copy online.

   Rules
   1. Progress is never thrown away without asking. Two different runs = the player picks.
   2. Refreshing costs nothing. The online copy is checked at most once every CHECK_GAP.
   3. If the internet fails, the game goes on and the copy is sent later. */
const AccountSync = (function () {
  const CHECK_GAP = 20 * 1000;  // ask "is there something newer?" at most this often
  const SEND_GAP = 30 * 1000;       // send at most this often
  const MAX_SIZE = 60000;           // characters. A normal save is about 2,000

  /* game:  { key, info(text) -> null for a broken save, or { day, worth, fresh } }
     cloud: { user(), signIn(), signOut(), peek(), load(), save(text, baseRev, info), remove() } - see cloud-supabase.js
     ask:   (mine, online) -> Promise of 'mine' | 'online' | null (null = decide later)
     onChange(state), onReplace(text) - the game must load this text now */
  function create({ store, game, cloud, ask, onChange = () => {}, onReplace = () => {}, now = Date.now, later = setTimeout, stopLater = clearTimeout }) {
    const META = game.key + '-account';
    let user = null, state = 'guest', timer = null, line = Promise.resolve();

    const read = () => { try { return store.getItem(game.key); } catch (e) { return null; } };
    const meta = () => { try { return JSON.parse(store.getItem(META)) || {}; } catch (e) { return {}; } };
    const setMeta = m => { try { m ? store.setItem(META, JSON.stringify(m)) : store.removeItem(META); } catch (e) { /* works until reload */ } };
    // A short mark of a save. Noted before each upload: when the page closes before the answer comes, we still know the online copy is our own
    const mark = t => { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return t.length + '.' + (a >>> 0) + '.' + (b >>> 0); };
    const set = (x, lost = false) => { state = x; onChange({ state, user, savedAt: meta().savedAt || null, lost }); }; // lost: the sign-in ran out by itself
    const once = job => (line = line.then(job, job)); // one job at a time, so two saves cannot cross
    const fail = async () => { // no internet, or the sign-in ran out
      try { if (user && !await cloud.user()) { user = null; set('guest', true); return false; } } catch (e) { /* offline */ }
      set('offline'); return false;
    };

    function keepOnline(row) { // the online copy becomes the working copy
      if (!game.info(row.data)) throw new Error('bad online save');
      store.setItem(game.key, row.data);
      setMeta({ user: user.id, rev: row.rev, sent: row.data, checked: now(), savedAt: now() });
      set('saved'); onReplace(row.data);
      return true;
    }
    async function send(base) {
      const text = read(), info = text && game.info(text);
      if (!info || text.length > (cloud.most || MAX_SIZE)) return fail();
      const old = meta(), k = mark(text), tried = (old.user === user.id && old.tried) || [];
      setMeta({ ...old, ...(old.user === user.id ? { tried: tried.filter(x => x !== k).concat(k).slice(-6) } : {}) });
      const r = await cloud.save(text, base, info);
      if (r.conflict) return settle(); // another device saved in between
      setMeta({ user: user.id, rev: r.rev, sent: text, checked: now(), savedAt: now() });
      set('saved');
      return true;
    }

    // Compares both copies and only overwrites when nothing can be lost.
    async function settle() {
      const row = await cloud.load(), mine = read(), my = mine && game.info(mine), m = meta();
      if (!row) return my ? send(0) : (set('saved'), true);
      const their = game.info(row.data);
      if (!their) return fail(); // never overwrite an online save we cannot read
      if (my && their.old && !my.old) { if (their.named && !my.named) return keepOnline(row); if (game.over) game.over(row.data); return send(row.rev); }          // everybody began again: a copy from before that is over
      if (mine === row.data) { setMeta({ user: user.id, rev: row.rev, sent: mine, checked: now(), savedAt: now() }); set('saved'); return true; } // the same: nothing to load again
      if (!my) return keepOnline(row);
      const known = m.user === user.id;
      if (known && (m.sent === mine || game.same && m.sent && game.same(m.sent, mine))) return keepOnline(row);          // nothing new here
      if (known && m.rev === row.rev) return send(row.rev);          // nothing new online
      if (known && (m.tried || []).includes(mark(row.data))) return send(row.rev); // our own upload, only the answer was lost
      if (my.fresh) return keepOnline(row);                          // an untouched new run is not progress
      if (their.fresh) return send(row.rev);
      if (known && my.day === their.day && my.worth === their.worth) return send(row.rev); // the same moment of the same run
      const late = game.later && game.later(mine, row.data); if (late) return late === 'online' ? keepOnline(row) : send(row.rev); // one run that only went on
      set('choose');
      const pick = await ask(my, their);
      if (pick === 'online') return keepOnline(row);
      if (pick === 'mine') return send(row.rev);
      return false; // stays on 'choose', nothing is touched
    }

    // Call when the page opens.
    const start = () => once(async () => {
      try {
        user = await cloud.user();
        if (!user) { set('guest'); return true; }
        if (state === 'guest') set('checking'); // signed in is known at once, however slow the line is. Without this a slow line looked like a guest
        const m = meta();
        if (m.user !== user.id) return await settle();
        const dirty = read() !== m.sent;
        if (now() - (m.checked || 0) < CHECK_GAP) { set(dirty ? 'waiting' : 'saved'); if (dirty) changed(); return true; }
        const rev = await cloud.peek(); // a few bytes, not the whole save
        if (rev === m.rev) { setMeta({ ...m, checked: now() }); return dirty ? await send(m.rev) : (set('saved'), true); }
        return await settle();
      } catch (e) { return fail(); }
    });

    // Call after every save of the game. Bundles many taps into one upload.
    function changed() {
      if (!user || state === 'choose' || timer) return;
      if (state !== 'offline' && state !== 'checking') set('waiting');
      timer = later(() => { timer = null; push(); }, Math.max(0, SEND_GAP - (now() - (meta().savedAt || 0))));
    }
    // Sends now. Call when the page is hidden.
    const push = () => once(async () => {
      if (timer) { stopLater(timer); timer = null; }
      if (!user || state === 'choose') return false;
      const m = meta();
      if (m.user === user.id && read() === m.sent) { set('saved'); return true; }
      try { return m.user === user.id ? await send(m.rev) : await settle(); } catch (e) { return fail(); }
    });
    const choose = () => once(async () => { try { return user ? await settle() : false; } catch (e) { return fail(); } });

    async function signIn() { try { await cloud.signIn(); } catch (e) { return false; } return start(); }
    // Leaves the device clean for the next person, but only after the last progress is safely online.
    async function signOut() {
      if (!user) return true;
      if (!await push()) return false;
      try { await cloud.signOut(); } catch (e) { return fail(); }
      user = null; setMeta(null);
      try { store.removeItem(game.key); } catch (e) { /* nothing to clear */ }
      for (const k of game.others || []) { try { const m = JSON.parse(store.getItem(k + '-account')) || {}; if (m.sent && m.sent === store.getItem(k)) store.removeItem(k); store.removeItem(k + '-account'); } catch (e) { /* stays */ } } // the other life too, if all of it is online
      onReplace(null); set('guest');
      return true;
    }
    // Deletes the online copy and goes back to guest. The run stays in this browser.
    const removeOnline = () => once(async () => {
      if (!user) return false;
      if (timer) { stopLater(timer); timer = null; }
      try { await cloud.remove(); await cloud.signOut(); } catch (e) { return fail(); }
      user = null; setMeta(null); set('guest');
      return true;
    });

    return { start, changed, push, choose, signIn, signOut, removeOnline, get state() { return state; }, get user() { return user; } };
  }
  return { create, CHECK_GAP, SEND_GAP, MAX_SIZE };
})();


/* The real online storage (Supabase), with plain web requests. The game never sees a Google password. */
function OnlineCloud({ url, key }, store, home, life = 1) {
  const TABLE = life > 10 ? 'saves_off' : life === 6 ? 'saves_new' : life === 2 ? 'saves2' : 'saves'; // life 2 has a table of its own, see account/life2.sql
  const SESSION = 'system-game-session', PROOF = 'system-game-proof';
  const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const get = () => { try { return JSON.parse(store.getItem(SESSION)); } catch (e) { return null; } };
  const put = d => { const s = { access: d.access_token, refresh: d.refresh_token, until: Date.now() + d.expires_in * 1000, id: d.user.id, name: (d.user.user_metadata && d.user.user_metadata.name) || d.user.email || '' }; store.setItem(SESSION, JSON.stringify(s)); return s; };
  async function call(path, { method = 'GET', body, token, prefer } = {}) {
    const text = body === undefined ? undefined : JSON.stringify(body);
    // Browsers let a page that is being closed send 64 KB in all, and refuse the rest at once. So only then, and only what surely fits. A long game is about 50 KB
    const last = !!text && typeof document !== 'undefined' && document.visibilityState === 'hidden' && new Blob([text]).size < 56000;
    const go = keepalive => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000); return fetch(url + path, { method, body: text, keepalive, signal: stop.signal, headers: { apikey: key, ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(text ? { 'Content-Type': 'application/json' } : {}), ...(prefer ? { Prefer: prefer } : {}) } }).finally(() => clearTimeout(t)); }; // a line that hangs is given up after 20 seconds
    let r; try { r = await go(last); } catch (e) { if (!last && method !== 'GET') throw e; await new Promise(f => setTimeout(f, last ? 0 : 700)); r = await go(false); }
    const raw = await r.text(); let data = null; try { data = raw ? JSON.parse(raw) : null; } catch (e) { /* not JSON */ }
    if (!r.ok) throw Object.assign(new Error('online ' + r.status), { status: r.status, code: data && data.code, why: String(data && (data.error_code || data.error || data.code) || '') });
    return data;
  }
  // A sign-in lasts an hour, then is renewed quietly. Two tabs take turns.
  const inTurn = job => navigator.locks ? navigator.locks.request(SESSION, job) : job();
  async function token() {
    let s = get(); if (!s) throw new Error('signed out');
    if (s.until - Date.now() > 60000) return s.access;
    return inTurn(async () => {
      s = get(); if (!s) throw new Error('signed out'); if (s.until - Date.now() > 60000) return s.access;
      try { return put(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } })).access; }
      catch (e) { // only the sign-in server itself may end a sign-in. An error page of a hotel or a plane does not
        const newer = get(); if (newer && newer.refresh !== s.refresh && newer.until - Date.now() > 60000) return newer.access;
        if (e.status >= 400 && e.status < 500 && /^(refresh_token_|session_|user_not_found|user_banned|invalid_grant)/.test(e.why)) store.removeItem(SESSION); throw e; }
    });
  }
  const rest = async (path, o = {}) => call('/rest/v1/' + path, { ...o, token: await token() });
  const mine = () => 'user_id=eq.' + get().id + (life > 10 ? '&season=eq.' + (life - 10) : ''); // the character of a season that is over, see account/season-end.sql
  return {
    most: life === 6 || life > 10 ? 190000 : 0, // the new version carries a backpack
    async fresh(fn, body) { return call('/rest/v1/rpc/' + fn, { method: 'POST', body, token: get() ? await token() : undefined }); }, // the new server, see account/new-server.sql
    async user() { const s = get(); return s ? { id: s.id, name: s.name } : null; }, // read from this browser, no traffic
    // Leaves for Google's own page
    async signIn() {
      const proof = b64(crypto.getRandomValues(new Uint8Array(48))); store.setItem(PROOF, proof);
      const hash = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(proof))));
      location.href = `${url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(home)}&code_challenge=${hash}&code_challenge_method=s256`;
      return new Promise(() => {});
    },
    // Back from Google: ?code=... becomes a sign-in. Returns null when there was nothing to do.
    async back() {
      const q = new URLSearchParams(location.search); if (!q.has('code') && !q.has('error')) return null;
      history.replaceState(null, '', location.pathname);
      const proof = store.getItem(PROOF); store.removeItem(PROOF);
      if (!q.has('code') || !proof) return false;
      try { put(await call('/auth/v1/token?grant_type=pkce', { method: 'POST', body: { auth_code: q.get('code'), code_verifier: proof } })); return true; } catch (e) { return false; }
    },
    async signOut() { try { await call('/auth/v1/logout?scope=local', { method: 'POST', token: await token() }); } catch (e) { if (!e.status) throw e; } store.removeItem(SESSION); },
    async peek() { const r = await rest(TABLE + '?select=rev&' + mine()); return r.length ? r[0].rev : 0; },
    async load() { const r = await rest(TABLE + '?select=data,rev&' + mine()); return r[0] || null; },
    // Only succeeds if nobody saved since baseRev. Otherwise the caller compares the two copies.
    async save(text, baseRev, info) {
      const row = { data: text, day: info.day, rev: baseRev + 1, ...(life > 10 && !baseRev ? { season: life - 10 } : {}) };
      if (!baseRev) { try { await rest(TABLE, { method: 'POST', body: row, prefer: 'return=minimal' }); return { rev: 1 }; } catch (e) { if (e.code === '23505') return { conflict: true }; throw e; } }
      const r = await rest(`${TABLE}?select=rev&${mine()}&rev=eq.${baseRev}`, { method: 'PATCH', body: row, prefer: 'return=representation' });
      return r.length ? { rev: row.rev } : { conflict: true };
    },
    // The top ten, see account/board.sql. Everybody may look, also without an account.
    async board() { return (await call('/rest/v1/rpc/top_board', { method: 'POST', body: {}, token: get() ? await token().catch(() => undefined) : undefined })) || []; },
    async join(name, worth, day) { await rest('rpc/join_board', { method: 'POST', body: { p_name: name, p_worth: worth, p_day: day } }); },
    async pages() { return (await call('/rest/v1/rpc/top_pages', { method: 'POST', body: {}, token: get() ? await token().catch(() => undefined) : undefined })) || []; }, // the page behind a name, see account/pages.sql
    async share(page) { await (page ? rest('rpc/share_page', { method: 'POST', body: page }).catch(e => { if (!(page.p_cups > 31) || !e.status || e.status >= 500) throw e; return rest('rpc/share_page', { method: 'POST', body: { ...page, p_cups: 31 } }); }) /* a table that still thinks 31 is the most */ : rest('rpc/hide_page', { method: 'POST', body: {} })); },
    async look(line) { await rest('rpc/share_look', { method: 'POST', body: { p_look: line } }); }, // the picture on that page, see account/looks.sql
    async life(n) { await rest('rpc/share_life', { method: 'POST', body: { p_life: n } }); }, // which of the two lives is on the list, see account/lives-apart.sql
    async looks() { return (await call('/rest/v1/rpc/top_looks', { method: 'POST', body: {} })) || []; },
    async people() { return +await call('/rest/v1/rpc/registered_players', { method: 'POST', body: {} }) || 0; }, // how many signed up with Google, only the number. See account/people.sql
    async cups() { return call('/rest/v1/rpc/ach_rates', { method: 'POST', body: {} }); }, // how many have each achievement, only numbers. See account/achievements.sql
    last(fn, body) { const s = get(); if (!s) return; try { fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', keepalive: true, headers: { apikey: key, authorization: `Bearer ${s.access}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {}); } catch (e) { /* the server notices by itself */ } }, // sent while the page closes
    async chat(fn, body) { return rest('rpc/chat_' + fn, { method: 'POST', body }); }, // friends and messages, see account/chat.sql
    async stock(fn, body) { return rest('rpc/stock_' + fn, { method: 'POST', body }); }, // shares of friends, see account/stock.sql
    async pass() { return { url, key, token: await token() }; }, // for the live line, see js/live.js
    async market(fn, body) { return rest('rpc/pm_' + fn, { method: 'POST', body }); }, // the funds of real players, see account/market.sql
    async admin(fn, body = {}) { return rest('rpc/admin_' + fn, { method: 'POST', body }); }, // the owner's page, see account/admin.sql
    async leave() { await rest('rpc/leave_board', { method: 'POST', body: {} }); },
    async remove() { try { await rest('saves_new?' + mine(), { method: 'DELETE', prefer: 'return=minimal' }); } catch (e) { if (e.status !== 404) throw e; } try { await rest('saves2?' + mine(), { method: 'DELETE', prefer: 'return=minimal' }); } catch (e) { if (e.status !== 404) throw e; } await rest('rpc/delete_me', { method: 'POST', body: {} }); store.removeItem(SESSION); }
  };
}
