// 카카오 로그인 화면으로 보낸다. ?auto=1 은 카카오톡 안에서 화면 없이 로그인해 보는 경우다.
const { env, trouble, redirectUri, cookie, go, random } = require('./_lib');

module.exports = (req, res) => {
  const bad = trouble(); if (bad) return go(res, '/?login=setup&at=' + bad);
  const auto = new URL(req.url, 'http://x').searchParams.get('auto') === '1', state = random();
  const q = new URLSearchParams({ client_id: env('KAKAO_REST_KEY'), redirect_uri: redirectUri(req), response_type: 'code', state });
  if (auto) q.set('prompt', 'none');
  go(res, 'https://kauth.kakao.com/oauth/authorize?' + q, cookie(req, 'rd_state', state + (auto ? '.auto' : ''), 600));
};
