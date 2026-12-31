// 카카오가 돌려보낸 코드를 확인하고, Firebase 로그인 토큰을 잠깐 쓰는 쿠키에 담아 앱으로 돌려보낸다.
const { env, redirectUri, cookies, cookie, go, customToken, equal } = require('./_lib');

module.exports = async (req, res) => {
  const q = new URL(req.url, 'http://x').searchParams, [state, auto] = (cookies(req).rd_state || '').split('.'), clear = cookie(req, 'rd_state', '', 0);
  const back = (why, at) => go(res, '/?login=' + why + (at ? '&at=' + encodeURIComponent(at) : ''), clear);
  if (!state || !equal(state, q.get('state') || '')) return back(auto ? 'none' : 'fail', auto ? '' : 'state');
  // 자동 로그인이 안 되는 것은 오류가 아니다. 아직 가입하지 않은 사람이면 카카오가 consent_required를 돌려준다
  if (q.get('error')) return auto ? back('none') : q.get('error') === 'access_denied' ? back('cancel') : back('fail', q.get('error'));
  try {
    const t = await fetch('https://kauth.kakao.com/oauth/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
      body: new URLSearchParams({ grant_type: 'authorization_code', client_id: env('KAKAO_REST_KEY'), client_secret: env('KAKAO_CLIENT_SECRET'), redirect_uri: redirectUri(req), code: q.get('code') || '' })
    });
    const tok = await t.json(); if (!t.ok) throw new Error('token-' + (tok.error_code || tok.error || t.status));
    const u = await fetch('https://kapi.kakao.com/v2/user/me', { headers: { Authorization: 'Bearer ' + tok.access_token } });
    const me = await u.json(); if (!u.ok || !me.id) throw new Error('user-' + (me.code || u.status));
    const nick = String(me.kakao_account?.profile?.nickname || me.properties?.nickname || '').slice(0, 30);
    go(res, '/?login=ok', [clear, cookie(req, 'rd_token', customToken('kakao_' + me.id, { nick }), 120)]);
  } catch (e) { console.error('kakao login:', e.message); back('fail', /^(token|user)-/.test(e.message) ? e.message : 'server'); }
};
