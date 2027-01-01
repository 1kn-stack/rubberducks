// 카카오 로그인과 Firebase 저장소 연결. app.js는 여기서 만든 Cloud만 쓴다.
(function (root) {
  const C = root.RD_CONFIG || {}, ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
  const once = k => { try { if (sessionStorage.getItem(k)) return false; sessionStorage.setItem(k, '1'); return true; } catch { return false; } };
  const NOTE = { fail: '카카오 로그인을 마치지 못했어요. 다시 눌러 주세요.', cancel: '카카오 로그인을 취소했어요.', setup: '카카오 로그인 설정이 아직 끝나지 않았어요. 운영진에게 알려 주세요.' };
  let auth, fs, uid = null, nick = '';

  const login = () => { ls.set('rd_out', null); location.href = '/api/login'; };
  const logout = () => { ls.set('rd_out', '1'); return FB.signOut(auth); };

  // onUser(uid 또는 null, 카카오 닉네임)은 로그인 상태가 바뀔 때마다 불린다
  async function open(onUser, onNote) {
    if (!C.apiKey || !C.projectId) { onNote('config.js에 Firebase 값이 아직 없어요.'); return null; }
    const app = FB.initializeApp(C); auth = FB.getAuth(app); fs = FB.getFirestore(app);
    // at은 어디서 막혔는지 알려 주는 번호다. 운영진이 원인을 찾을 때만 쓴다
    const args = new URLSearchParams(location.search), why = args.get('login'), tell = (k, at) => onNote(NOTE[k] + (at = String(at || '').replace(/[^\w./-]/g, '').slice(0, 50), at ? ` (확인 번호: ${at})` : ''));
    if (why) history.replaceState(null, '', location.pathname + location.hash);
    if (why === 'ok') {
      try { const r = await fetch('/api/session', { method: 'POST' }), { token } = await r.json(); if (!token) throw { code: 'session' }; await FB.signInWithCustomToken(auth, token); ls.set('rd_out', null); }
      catch (e) { tell('fail', e.code || 'app'); }
    } else if (NOTE[why]) tell(why, args.get('at'));
    FB.onAuthStateChanged(auth, async u => {
      // 카카오톡 안에서 열었고 스스로 로그아웃한 적이 없으면, 화면 없이 로그인되는지 한 번만 해 본다
      if (!u && !why && /KAKAOTALK/i.test(navigator.userAgent) && !ls.get('rd_out') && once('rd_auto')) { location.replace('/api/login?auto=1'); return; }
      uid = u ? u.uid : null; nick = u ? (await u.getIdTokenResult()).claims.nick || '' : '';
      onUser(uid, nick);
    });
    return api;
  }
  const api = {
    token: () => auth.currentUser ? auth.currentUser.getIdToken() : Promise.reject(new Error('로그인 전이에요')),
    set: (path, data) => FB.setDoc(FB.doc(fs, path), data),
    part: (path, data) => FB.setDoc(FB.doc(fs, path), data, { merge: true }),
    del: path => FB.deleteDoc(FB.doc(fs, path)),
    // 모음 하나를 지켜본다. 돌려받은 함수를 부르면 그만 본다
    watch: (name, cb, err) => FB.onSnapshot(FB.collection(fs, name), s => cb(Object.fromEntries(s.docs.map(x => [x.id, x.data()])), s.metadata.fromCache), err),
    watchDoc: (path, cb, err) => FB.onSnapshot(FB.doc(fs, path), s => cb(s.exists() ? s.data() : null, s.metadata.fromCache), err),
    // 자료 옮기기: { "games/g1": {...} } 모양. 선수단은 마지막에 넣어서, 중간에 끊기면 넣기 칸이 남아 다시 할 수 있다
    async load(all) {
      const a = Object.entries(all), late = a.filter(([p]) => p.startsWith('players/')), first = a.filter(x => !late.includes(x));
      for (const part of [first, late]) await Promise.all(part.map(([p, d]) => FB.setDoc(FB.doc(fs, p), d)));
      return a.length;
    }
  };
  root.Cloud = { open, login, logout };
})(window);
