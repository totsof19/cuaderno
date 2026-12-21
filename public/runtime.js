/* Cuaderno on Vercel: stands in for claude.ai's page runtime (window.claude.use),
   so app.js runs unchanged. Sign-in, data, live updates and files go through Supabase;
   access rules live in the database (supabase/schema.sql), not here. */
(function () {
  'use strict';
  const ALLOWED = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/heic', 'text/plain'];
  const MAX = 32 * 1024 * 1024;
  const deny = (msg) => Object.assign(new Error(msg || 'Missing or insufficient permissions'), { code: 'permission-denied' });
  const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const split = (path) => { const i = path.lastIndexOf('/'); return i < 0 ? [path, ''] : [path.slice(0, i), path.slice(i + 1)]; };

  /* ---------- sign-in screen (only shown when nobody is signed in) ---------- */
  function signInScreen(sb) {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.id = 'cx-signin';
      wrap.setAttribute('style', 'position:fixed;inset:0;z-index:200;background:var(--canvas,#f7f6fc);overflow:auto');
      wrap.innerHTML = `<div style="max-width:460px;margin:10vh auto;padding:24px" class="card">
        <div class="brand" style="padding:0 0 12px"><div class="logo"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H10l-5 4v-4H4zM8.5 11.5c1-1.6 2.1-1.6 3.5 0s2.5 1.6 3.5 0"/></svg></div><div><b>Cuaderno</b><small>Spanish tutoring</small></div></div>
        <h2>Sign in</h2>
        <p class="muted" style="margin:8px 0 16px">Enter your email and we’ll send you a sign-in link. No password needed.</p>
        <form id="cx-form">
          <label class="f">Your name <small>(first time only)</small><input id="cx-name" autocomplete="name"></label>
          <label class="f" style="margin-top:12px">Email<input id="cx-email" type="email" required autocomplete="email"></label>
          <button class="pri" type="submit" style="margin-top:16px;width:100%">Email me a sign-in link</button>
          <p id="cx-msg" role="status" class="small" style="margin-top:12px"></p>
        </form></div>`;
      document.body.appendChild(wrap);
      const msg = wrap.querySelector('#cx-msg');
      wrap.querySelector('#cx-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = wrap.querySelector('#cx-email').value.trim(), name = wrap.querySelector('#cx-name').value.trim();
        if (!email) return;
        msg.textContent = 'Sending…';
        const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname, data: name ? { name } : undefined } });
        msg.textContent = error ? 'Couldn’t send the link: ' + error.message : 'Check your inbox for the sign-in link. You can close this tab.';
      });
      const { data } = sb.auth.onAuthStateChange((_ev, session) => {
        if (session) { data.subscription.unsubscribe(); wrap.remove(); resolve(session); }
      });
    });
  }

  /* ---------- setup problem: tell the site owner exactly what to fix ---------- */
  function setupProblem(html) {
    const show = () => {
      if (document.getElementById('cx-setup')) return;
      const d = document.createElement('div');
      d.id = 'cx-setup';
      d.setAttribute('style', 'position:fixed;inset:0;z-index:200;background:var(--canvas,#f7f6fc);overflow:auto');
      d.innerHTML = `<div style="max-width:560px;margin:12vh auto;padding:24px" class="card"><h2>Cuaderno isn’t set up yet</h2><p class="muted" style="margin-top:8px">${html}</p></div>`;
      document.body.appendChild(d);
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
    return new Promise(() => {});
  }

  /* ---------- start: config, session, role ---------- */
  const ready = (async () => {
    let cfg = null;
    try { const r = await fetch('/api/config'); if (r.ok) cfg = await r.json(); } catch (e) {}
    if (!cfg) return setupProblem('The site’s <b>api</b> folder is missing. Check that the <b>api</b> folder (with ai.js, blob.js and config.js) is in your GitHub repository, then redeploy on Vercel.');
    if (!cfg.url || !cfg.key) return setupProblem('Vercel doesn’t have the Supabase settings yet. Add <b>SUPABASE_URL</b> and <b>SUPABASE_ANON_KEY</b> under Settings › Environment Variables, then redeploy.');
    if (!window.supabase) return setupProblem('The sign-in library didn’t load. Check your internet connection and reload the page.');
    let sb;
    try { sb = window.supabase.createClient(cfg.url.trim(), cfg.key.trim()); }
    catch (e) { return setupProblem('The Supabase address or key isn’t right (' + e.message + '). Check <b>SUPABASE_URL</b> and <b>SUPABASE_ANON_KEY</b> in Vercel, then redeploy.'); }
    let { data: { session } } = await sb.auth.getSession();
    if (!session) session = await signInScreen(sb);
    const u = session.user;
    const meta = (u.user_metadata && u.user_metadata.name) || '';
    const { data: prof } = await sb.from('profiles').select('name').eq('id', u.id).maybeSingle();
    if (!prof) await sb.from('profiles').insert({ id: u.id, name: meta || u.email.split('@')[0], email: u.email });
    else if (meta && !prof.name) await sb.from('profiles').update({ name: meta }).eq('id', u.id);
    const { data: isT } = await sb.rpc('is_teacher');
    addSignOut(sb);
    return { sb, cfg, u, isT: !!isT };
  })();

  /* a small sign-out link under the name at the bottom of the menu */
  function addSignOut(sb) {
    const put = () => {
      const foot = document.querySelector('.side .foot');
      if (!foot || foot.querySelector('#cx-out')) return;
      const b = document.createElement('button');
      b.id = 'cx-out'; b.type = 'button'; b.className = 'ghost sm'; b.textContent = 'Sign out';
      b.style.marginTop = '8px';
      b.onclick = async () => { await sb.auth.signOut(); location.reload(); };
      foot.appendChild(b);
    };
    new MutationObserver(put).observe(document.body, { childList: true, subtree: true });
    put();
  }

  /* ---------- db: documents with live updates ---------- */
  function makeDb(c) {
    const { sb } = c;
    const chans = {};
    const listeners = {};
    function watch(col, fn) {
      (listeners[col] = listeners[col] || new Set()).add(fn);
      if (!chans[col]) {
        chans[col] = sb.channel('docs-' + col)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'col=eq.' + col }, (p) => {
            const id = (p.new && p.new.id) || (p.old && p.old.id);
            listeners[col].forEach((f) => f(id));
          })
          .subscribe();
      }
      return () => listeners[col].delete(fn);
    }
    /* catch up whenever the tab comes back, and every minute as a fallback */
    const refreshers = new Set();
    const refreshAll = () => refreshers.forEach((f) => f());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshAll(); });
    setInterval(refreshAll, 60000);

    const snap = (id, row) => ({ id, exists: !!row, data: () => (row ? copy(row.data) : undefined), metadata: { fromCache: false } });
    async function getDoc(path) {
      const [col, id] = split(path);
      const { data, error } = await sb.from('docs').select('data').eq('col', col).eq('id', id).maybeSingle();
      if (error) throw deny(error.message);
      return snap(id, data);
    }
    async function getCol(col) {
      const rows = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from('docs').select('id,data').eq('col', col).range(from, from + 999);
        if (error) throw deny(error.message);
        rows.push(...data);
        if (data.length < 1000) break;
      }
      return { docs: rows.map((r) => snap(r.id, r)), metadata: { fromCache: false } };
    }
    const debounce = (f, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(f, ms); }; };
    return {
      doc: (path) => ({
        get: () => getDoc(path),
        set: async (v) => {
          const [col, id] = split(path);
          const { error } = await sb.from('docs').upsert({ col, id, data: copy(v), updated_at: new Date().toISOString() });
          if (error) throw deny(error.message);
        },
        delete: async () => {
          const [col, id] = split(path);
          const { error } = await sb.from('docs').delete().eq('col', col).eq('id', id);
          if (error) throw deny(error.message);
        },
        onSnapshot: (cb, err) => {
          const [col, id] = split(path);
          let live = true;
          const load = () => getDoc(path).then((s) => live && cb(s)).catch((e) => live && err && err(e));
          const off = watch(col, (changed) => { if (!changed || changed === id) load(); });
          refreshers.add(load); load();
          return () => { live = false; off(); refreshers.delete(load); };
        },
      }),
      collection: (col) => ({
        get: () => getCol(col),
        onSnapshot: (cb, err) => {
          let live = true;
          const load = () => getCol(col).then((s) => live && cb(s)).catch((e) => live && err && err(e));
          const later = debounce(load, 250);
          const off = watch(col, later);
          refreshers.add(load); load();
          return () => { live = false; off(); refreshers.delete(load); };
        },
      }),
    };
  }

  /* ---------- user ---------- */
  function makeUser(c) {
    const { sb, u, isT } = c;
    return {
      id: async () => u.id,
      canEdit: async () => isT,
      isOwner: async () => isT,
      profiles: async (ids) => {
        const out = {};
        if (!ids || !ids.length) return out;
        const { data } = await sb.from('profiles').select('id,name').in('id', ids);
        (data || []).forEach((p) => { out[p.id] = { name: p.name }; });
        return out;
      },
      search: async (q) => {
        const s = String(q || '').trim().replace(/[%,()]/g, '');
        if (!s) return [];
        const { data } = await sb.from('profiles').select('id,name,email').or(`name.ilike.%${s}%,email.ilike.%${s}%`).limit(20);
        return (data || []).map((p) => ({ id: p.id, name: p.name || p.email }));
      },
    };
  }

  /* ---------- files ---------- */
  function makeAssets(c) {
    const { sb, u } = c;
    return {
      upload: async (file) => {
        const type = file.type || '';
        if (!ALLOWED.includes(type)) throw Object.assign(new Error('This kind of file can’t be uploaded. Use a PDF, a JPG or PNG image, or a text file.'), { code: 'unsupported_type' });
        if (file.size > MAX) throw Object.assign(new Error('That file is larger than 32 MB.'), { code: 'too_large' });
        const ext = ((file.name || '').match(/\.([a-z0-9]{1,5})$/i) || [, type.split('/')[1] || 'bin'])[1].toLowerCase();
        const path = `${u.id}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
        const { error } = await sb.storage.from('assets').upload(path, file, { contentType: type, upsert: false });
        if (error) throw Object.assign(new Error('Couldn’t upload: ' + error.message), { code: 'upload_failed' });
        return { id: path, sizeBytes: file.size, contentType: type };
      },
    };
  }

  /* ---------- downloads, speech, AI ---------- */
  const downloads = {
    save: async ({ filename, data }) => {
      const b = data instanceof Blob ? data : new Blob([data], { type: /\.pdf$/i.test(filename) ? 'application/pdf' : 'application/octet-stream' });
      const url = URL.createObjectURL(b), a = document.createElement('a');
      a.href = url; a.download = filename || 'download'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    },
  };
  const tts = window.speechSynthesis ? {
    speak: (text, o) => new Promise((resolve) => {
      const lang = (o && o.language) || 'es';
      const ut = new SpeechSynthesisUtterance(String(text || ''));
      ut.lang = lang === 'es' ? 'es-ES' : lang;
      const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith(lang.toLowerCase()));
      if (v) ut.voice = v;
      ut.rate = 0.95; ut.onend = resolve; ut.onerror = resolve;
      speechSynthesis.cancel(); speechSynthesis.speak(ut);
    }),
  } : null;
  function makeAI(c) {
    if (!c.cfg.ai) return null;
    return {
      json: async (prompt) => {
        const { data: { session } } = await c.sb.auth.getSession();
        const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (session && session.access_token) }, body: JSON.stringify({ prompt }) });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'The AI tutor is unavailable right now.');
        return r.json();
      },
    };
  }

  let caps = null;
  window.claude = {
    use: async (name) => {
      const c = await ready;
      if (!caps) caps = { db: makeDb(c), user: makeUser(c), assets: makeAssets(c), downloads, tts, sample: makeAI(c) };
      return caps[name] ?? null;
    },
  };
})();
