// 카카오 로그인 공통 도구. 이름이 _로 시작해서 주소로는 열리지 않는다.
const crypto = require('crypto');

const env = k => (process.env[k] || '').trim().replace(/^"([\s\S]*)"$/, '$1');
const NEED = ['KAKAO_REST_KEY', 'KAKAO_CLIENT_SECRET', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'];
// 키 파일에서 복사할 때 따옴표, 쉼표, 칸 이름이 함께 붙거나 줄바꿈이 사라져도 읽는다
const mail = () => (env('FIREBASE_CLIENT_EMAIL').match(/[\w.-]+@[\w-]+\.iam\.gserviceaccount\.com/) || [env('FIREBASE_CLIENT_EMAIL')])[0];
const pem = () => {
  const s = env('FIREBASE_PRIVATE_KEY').replace(/\\+n/g, '\n'), m = s.match(/-----BEGIN ([A-Z ]*PRIVATE KEY)-----([\s\S]+?)-----END \1-----/); if (!m) return s;
  return `-----BEGIN ${m[1]}-----\n${m[2].replace(/[^A-Za-z0-9+/=]/g, '').replace(/(.{64})(?=.)/g, '$1\n')}\n-----END ${m[1]}-----\n`;
};
// 로그인 전에 알 수 있는 설정 문제. 값은 절대 내보내지 않고 어느 칸인지만 알린다
const trouble = () => {
  const no = NEED.filter(k => !env(k)); if (no.length) return no[0];
  if (!/@[\w-]+\.iam\.gserviceaccount\.com$/.test(mail())) return 'FIREBASE_CLIENT_EMAIL';
  try { crypto.createPrivateKey(pem()); return ''; } catch { return 'FIREBASE_PRIVATE_KEY'; }
};

// 카카오에 등록한 Redirect URI와 글자까지 같아야 한다
const site = req => {
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  return (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http://' : 'https://') + host;
};
const redirectUri = req => site(req) + '/api/callback';

const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim()).filter(Boolean).map(s => { const i = s.indexOf('='); return [s.slice(0, i), decodeURIComponent(s.slice(i + 1))]; }));
const cookie = (req, name, value, sec) => `${name}=${encodeURIComponent(value)}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${sec}${site(req).startsWith('https') ? '; Secure' : ''}`;

const go = (res, url, set) => { if (set) res.setHeader('Set-Cookie', set); res.setHeader('Cache-Control', 'no-store'); res.statusCode = 302; res.setHeader('Location', url); res.end(); };

const signed = claims => {
  const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), body = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b(claims);
  return body + '.' + crypto.sign('RSA-SHA256', Buffer.from(body), pem()).toString('base64url');
};
// Firebase 맞춤 토큰: 서비스 계정으로 서명한 JWT. 이 토큰은 로그인에만 쓰고 10분 뒤 못 쓰게 된다
function customToken(uid, claims) {
  const now = Math.floor(Date.now() / 1000), who = mail();
  return signed({ iss: who, sub: who, aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit', iat: now, exp: now + 600, uid, claims });
}

// 서버가 Firestore에 들어가는 열쇠와 주소
async function store() {
  const now = Math.floor(Date.now() / 1000), who = mail(), project = who.split('@')[1].split('.')[0], aud = 'https://oauth2.googleapis.com/token';
  const t = await fetch(aud, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: signed({ iss: who, scope: 'https://www.googleapis.com/auth/datastore', aud, iat: now, exp: now + 600 }) }) });
  if (!t.ok) throw new Error('구글 인증 ' + t.status);
  return { root: `projects/${project}/databases/(default)/documents`, head: { Authorization: 'Bearer ' + (await t.json()).access_token, 'Content-Type': 'application/json' } };
}
const HOST = 'https://firestore.googleapis.com/v1/';
// 문서 하나의 칸 몇 개만 고친다 (매주 일정 확인용). 값은 모두 글자
async function patchDoc(path, fields) {
  const { root, head } = await store(), u = new URL(HOST + root + '/' + path); Object.keys(fields).forEach(k => u.searchParams.append('updateMask.fieldPaths', k));
  const r = await fetch(u, { method: 'PATCH', headers: head, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, value(String(v))])) }) });
  if (!r.ok) throw new Error('저장 ' + r.status);
}

// 자바스크립트 값 → Firestore REST 값
const value = v => v == null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(value) } } : typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, value(x)])) } } : { stringValue: String(v) };
// 여러 문서를 한 번에 쓴다. { 'box/…': {…} }
async function writeDocs(docs) {
  const { root, head } = await store(), writes = Object.entries(docs).map(([p, d]) => ({ update: { name: root + '/' + p, fields: value(d).mapValue.fields } })); if (!writes.length) return;
  const r = await fetch(HOST + root + ':commit', { method: 'POST', headers: head, body: JSON.stringify({ writes }) }); if (!r.ok) throw new Error('저장 ' + r.status);
}
// 문서 하나에서 글자 칸 하나를 읽는다. 문서가 없으면 빈 글
async function readText(path, key) {
  const { root, head } = await store(), r = await fetch(HOST + root + '/' + path, { headers: head }); if (r.status === 404) return ''; if (!r.ok) throw new Error('읽기 ' + r.status);
  return (await r.json()).fields?.[key]?.stringValue || '';
}

// Firestore REST 값 → 자바스크립트 값
const plain = v => 'mapValue' in v ? fields(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values || []).map(plain) : 'integerValue' in v ? +v.integerValue : 'nullValue' in v ? null : Object.values(v)[0];
const fields = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, plain(v)]));
const last = s => s.split('/').pop();
// 모음 하나를 모두 읽거나(key 없이), 한 칸이 같은 문서만 읽는다. { 문서 이름: 내용 }
async function readDocs(col, key, is) {
  const { root, head } = await store(), structuredQuery = { from: [{ collectionId: col }], ...(key && { where: { fieldFilter: { field: { fieldPath: key }, op: 'EQUAL', value: value(is) } } }) };
  const r = await fetch(HOST + root + ':runQuery', { method: 'POST', headers: head, body: JSON.stringify({ structuredQuery }) }); if (!r.ok) throw new Error('읽기 ' + r.status);
  return Object.fromEntries((await r.json()).filter(x => x.document).map(x => [last(x.document.name), fields(x.document.fields)]));
}
async function readDoc(path) { const { root, head } = await store(), r = await fetch(HOST + root + '/' + path, { headers: head }); if (r.status === 404) return null; if (!r.ok) throw new Error('읽기 ' + r.status); return fields((await r.json()).fields); }
// 문서를 새로 만든다. 이미 있으면 false. 같은 일을 두 번 하지 않게 먼저 자리를 잡을 때 쓴다
async function claimDoc(path, d) {
  const { root, head } = await store(), r = await fetch(HOST + root + ':commit', { method: 'POST', headers: head, body: JSON.stringify({ writes: [{ update: { name: root + '/' + path, fields: value(d).mapValue.fields }, currentDocument: { exists: false } }] }) });
  if (r.ok) return true; if (r.status === 409) return false; throw new Error('저장 ' + r.status);
}
async function dropDocs(paths) { if (!paths.length) return; const { root, head } = await store(), r = await fetch(HOST + root + ':commit', { method: 'POST', headers: head, body: JSON.stringify({ writes: paths.map(p => ({ delete: root + '/' + p })) }) }); if (!r.ok) throw new Error('지우기 ' + r.status); }
// 앱에서 온 사람이 누구인지 확인한다. 그 사람의 로그인 토큰으로 자기 회원 문서를 읽어 보는 방법이라, 가짜 토큰이면 Firestore가 거절한다
async function whoIs(req) {
  const t = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(req.headers.authorization || '')?.[1]; if (!t) return null;
  let uid; try { uid = JSON.parse(Buffer.from(t.split('.')[1], 'base64url')).sub; } catch { return null; } if (!/^kakao_\d+$/.test(uid)) return null;
  const project = mail().split('@')[1].split('.')[0], r = await fetch(`${HOST}projects/${project}/databases/(default)/documents/members/${uid}`, { headers: { Authorization: 'Bearer ' + t } }); if (!r.ok) return null;
  const m = fields((await r.json()).fields); return m.ok === true ? { uid, p: m.p || '', role: m.role } : null;
}

const equal = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

module.exports = { env, trouble, redirectUri, cookies, cookie, go, customToken, patchDoc, writeDocs, readText, readDocs, readDoc, claimDoc, dropDocs, whoIs, site, secret: pem, equal, random: () => crypto.randomBytes(16).toString('hex') };
