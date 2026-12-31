// 앱이 로그인 토큰을 한 번만 받아 간다. 주소창이나 방문 기록에는 토큰이 남지 않는다.
const { cookies, cookie } = require('./_lib');

module.exports = (req, res) => {
  const token = req.method === 'POST' ? cookies(req).rd_token || '' : '';
  res.setHeader('Set-Cookie', cookie(req, 'rd_token', '', 0)); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
  res.statusCode = token ? 200 : 401; res.end(JSON.stringify({ token }));
};
