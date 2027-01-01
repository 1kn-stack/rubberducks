// 휴대폰 알림(웹 푸시)을 라이브러리 없이 보낸다. 내용은 그 기기만 풀 수 있게 잠그고(RFC 8291), 보내는 쪽은 서명으로 밝힌다(RFC 8292).
// 서명 열쇠는 이미 있는 FIREBASE_PRIVATE_KEY에서 늘 같은 값으로 만들어 낸다. 그래서 환경 변수를 더 넣지 않아도 된다.
// 그 키를 바꾸면 알림 열쇠도 바뀌지만, 켜 둔 사람이 앱을 다시 열 때 새 열쇠로 다시 등록된다(public/push.js).
const crypto = require('crypto');
const { secret } = require('./_lib');

const b64 = x => Buffer.from(x).toString('base64url'), un = s => Buffer.from(String(s), 'base64url');
const hkdf = (salt, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, n));
let pair;
function keys() {
  if (pair) return pair;
  for (let i = 0; i < 9; i++) try {
    const e = crypto.createECDH('prime256v1'); e.setPrivateKey(hkdf('rubberducks', secret(), 'web push vapid ' + i, 32)); const pub = e.getPublicKey();
    return pair = { pub: b64(pub), key: crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)), d: b64(Buffer.from(e.getPrivateKey('hex').padStart(64, '0'), 'hex')) } }) };
  } catch (e) { if (i === 8) throw e; }
}

// 브라우저 회사들의 알림 서버 주소만 받는다. 아무 주소나 받으면 이 서버가 남의 서버에 접속하는 도구가 된다
const HOSTS = /^(fcm\.googleapis\.com|[\w-]+\.push\.apple\.com|[\w.-]+\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)$/;
function check(s) {
  try { const u = new URL(s.e), k = un(s.k), a = un(s.a); return u.protocol === 'https:' && !u.port && !u.username && HOSTS.test(u.hostname) && s.e.length <= 1000 && k.length === 65 && k[0] === 4 && a.length === 16; } catch { return false; }
}

// 내용 잠그기. salt와 me는 시험할 때만 정해 준다
function seal(text, k, a, salt = crypto.randomBytes(16), me) {
  const e = crypto.createECDH('prime256v1'); if (me) e.setPrivateKey(me); else e.generateKeys(); const pub = e.getPublicKey(), ua = un(k);
  const ikm = hkdf(un(a), e.computeSecret(ua), Buffer.concat([Buffer.from('WebPush: info\0'), ua, pub]), 32);
  const c = crypto.createCipheriv('aes-128-gcm', hkdf(salt, ikm, 'Content-Encoding: aes128gcm\0', 16), hkdf(salt, ikm, 'Content-Encoding: nonce\0', 12));
  const size = Buffer.alloc(5); size.writeUInt32BE(4096); size[4] = pub.length;
  return Buffer.concat([salt, size, pub, c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
function vapid(endpoint, site, now = Date.now()) {
  const { pub, key } = keys(), body = b64('{"typ":"JWT","alg":"ES256"}') + '.' + b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: site }));
  return `vapid t=${body}.${crypto.sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}, k=${pub}`;
}
// 결과: 'ok' 보냄, 'gone' 그 기기가 알림을 껐거나 앱을 지움, 'fail' 그 밖의 실패
async function send(s, msg, site, ttl) {
  if (!check(s)) return 'gone';
  try {
    const r = await fetch(s.e, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { Authorization: vapid(s.e, site), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: 'high' }, body: seal(JSON.stringify(msg), s.k, s.a) });
    if (!r.ok && ![404, 410].includes(r.status)) console.error('알림 서버', new URL(s.e).hostname, r.status, (await r.text()).slice(0, 200));
    return r.ok ? 'ok' : [404, 410].includes(r.status) ? 'gone' : 'fail';
  } catch (e) { console.error('알림 서버', e.name); return 'fail'; }
}
module.exports = { keys, check, seal, vapid, send };
