// 이 기기에서 알림을 켜고 끈다. 보내는 일은 서버(api/notify.js)가 한다.
(function (root) {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1, kakao = /KAKAOTALK/i.test(ua);
  const alone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, can = 'serviceWorker' in navigator && 'PushManager' in root && 'Notification' in root;
  const DAY = 'rd_push', day = () => new Date().toISOString().slice(0, 10), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let sub = null, ready = false, token = () => Promise.reject(new Error('로그인 전이에요')), tell = () => {};

  async function call(o) {
    const r = await fetch('/api/notify', { method: 'POST', headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' }, body: JSON.stringify(o) }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.err || '서버가 답하지 않았어요'); return j;
  }
  const mine = s => ({ e: s.endpoint, k: b64(s.getKey('p256dh')), a: b64(s.getKey('auth')) });
  async function join(reg) {
    const { key } = await (await fetch('/api/notify?k=1')).json(); let s = await reg.pushManager.getSubscription();
    // 서버의 열쇠가 바뀌었으면 예전 등록으로는 받을 수 없어 새로 등록한다
    if (s && s.options.applicationServerKey && b64(s.options.applicationServerKey) !== key) { await s.unsubscribe(); s = null; }
    s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: un(key) });
    await call({ do: 'on', sub: mine(s) }); sub = s; try { localStorage.setItem(DAY, day()); } catch {}
  }
  const P = {
    // on 켜짐, off 켤 수 있음, kakao 카카오톡 안, home 아이폰이라 홈 화면에 추가해야 함, deny 막아 둠, no 안 되는 브라우저, '' 아직 모름
    st: () => !ready ? '' : kakao ? 'kakao' : !can ? ios && !alone ? 'home' : 'no' : Notification.permission === 'denied' ? 'deny' : sub ? 'on' : 'off',
    ios, kakao, call,
    async init(tok, cb) {
      token = tok; tell = cb; if (ready) return;
      try {
        if (!kakao && can && Notification.permission === 'granted') {
          const reg = await navigator.serviceWorker.register('/sw.js'); sub = await reg.pushManager.getSubscription();
          // 켜 둔 기기는 하루에 한 번 서버에 다시 알린다. 서버 기록이 사라졌거나 열쇠가 바뀌어도 저절로 맞춰진다
          let last; try { last = localStorage.getItem(DAY); } catch {} if (sub && last !== day()) join(reg).catch(() => {});
        }
      } catch {} ready = true; tell();
    },
    async on() {
      if (await Notification.requestPermission() !== 'granted') { tell(); throw new Error(Notification.permission === 'denied' ? '알림이 막혀 있어요' : '알림을 허용해야 켤 수 있어요'); }
      await navigator.serviceWorker.register('/sw.js'); await join(await navigator.serviceWorker.ready); tell();
    },
    async off() { const e = sub?.endpoint; await sub?.unsubscribe(); sub = null; tell(); if (e) await call({ do: 'off', e }); },
    test: () => call({ do: 'test' }),
    // 카카오톡 안의 창을 벗어나 휴대폰의 기본 브라우저로 연다
    out(p = '/') { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.origin + p); }
  };
  root.Push = P;
})(window);
