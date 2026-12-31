// 매주 월요일 새벽에 게임원 일정표를 읽어 base/auto에 넣는다. 앱에서 운영진이 확인하고 눌러야 우리 경기에 반영된다.
// 처음에는 꺼져 있다. 게임원의 허락을 받은 뒤 환경 변수 두 개를 넣으면 켜진다.
//   CRON_SECRET             아무 긴 글자. Vercel이 예약 실행 때 함께 보내서, 다른 사람이 이 주소를 눌러도 돌지 않는다
//   GAMEONE_SCHEDULE_URLS   일정표 화면 주소. 리그가 둘이면 빈칸으로 나눠 두 개. 우리 팀 것만 읽으려면 뒤에 &club_idx=36022
const https = require('https');
const { env, equal, patchDoc } = require('./_lib');
const { parseSchedule } = require('./_boxscore');

const KEYS = ['d', 't', 'div', 'place', 'league', 'a', 'as', 'b', 'bs', 'st'], BOT = 'RubberDucksSchedule', MAX = 4;
// 일정표는 화면 안쪽 틀(content)에 들어 있다. 바깥 주소를 넣어도 안쪽 주소로 바꿔 읽는다
const inner = u => u.replace(/\/league\/schedule\/(schedule|result|all)(?=\?|$)/, '/league/schedule/content/$1');
// 게임원 서버는 짧은 DH 키를 쓰는 옛 암호 방식을 골라서 그냥 접속하면 DH_KEY_TOO_SMALL로 끊긴다(12/29 파이썬으로 확인).
// 크롬처럼 그 방식만 빼고 연결한다. 인증서 확인은 그대로 한다
const CIPHERS = 'TLS_AES_128_GCM_SHA256:TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:ECDHE+AESGCM:ECDHE+CHACHA20:ECDHE+AES:kRSA+AESGCM:kRSA+AES';
const open = (url, headers) => new Promise((ok, no) => {
  const q = https.get(url, { headers, ciphers: CIPHERS, signal: AbortSignal.timeout(15000) }, r => { let b = ''; r.setEncoding('utf8'); r.on('data', x => b += x); r.on('end', () => ok({ status: r.statusCode, text: b })); r.on('error', no); });
  q.on('error', no);
});
const wait = ms => new Promise(f => setTimeout(f, ms));

// 화면에 보이는 글만 한 줄에 하나씩. '게임원 담기' 버튼이 만드는 글과 같은 모양이다
function lines(html) {
  const ent = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'" };
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<[^>]*>/g, '\n')
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, k) => ent[k] ?? (/^#x/i.test(k) ? String.fromCodePoint(parseInt(k.slice(2), 16)) : k[0] === '#' ? String.fromCodePoint(+k.slice(1)) : m))
    .split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

// robots.txt에서 우리 이름이나 *에 해당하는 규칙을 찾아, 가장 길게 맞는 규칙을 따른다
function allowed(robots, path) {
  const groups = []; let g = null, names = false;
  for (const raw of robots.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue; const k = m[1].toLowerCase();
    if (k === 'user-agent') { if (!names) groups.push(g = { who: [], rules: [] }); g.who.push(m[2].toLowerCase()); names = true; }
    else { names = false; if (g && (k === 'allow' || k === 'disallow') && m[2]) g.rules.push([k === 'allow', m[2]]); }
  }
  const me = groups.filter(x => x.who.some(w => w !== '*' && BOT.toLowerCase().includes(w))), use = me.length ? me : groups.filter(x => x.who.includes('*'));
  const hit = use.flatMap(x => x.rules).filter(([, p]) => new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\\\$$/, '$').replace(/\*/g, '.*')).test(path)).sort((a, b) => b[1].length - a[1].length || b[0] - a[0])[0];
  return !hit || hit[0];
}

module.exports = async (req, res) => {
  const say = (code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); };
  const key = env('CRON_SECRET'), urls = env('GAMEONE_SCHEDULE_URLS').split(/[\s,]+/).filter(Boolean).map(inner);
  if (!key || !equal(req.headers.authorization || '', 'Bearer ' + key)) return say(401, { ok: false });
  if (!urls.length) return say(200, { off: true });
  const at = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10); // 한국 날짜
  try {
    if (urls.length > MAX || !urls.every(u => /^https:\/\/(www\.)?gameone\.kr\//.test(u))) throw new Error('일정표 주소를 확인해 주세요');
    // 누가 읽는지 숨기지 않고, 거절하면 다른 방법을 찾지 않고 멈춘다
    const host = req.headers['x-forwarded-host'] || req.headers.host || '', get = u => module.exports.open(u, { 'User-Agent': `${BOT}/1.0 (+https://${host})` });
    const rules = {}, all = [];
    for (const u of urls) {
      const { origin, pathname, search } = new URL(u);
      if (rules[origin] == null) { const r = await get(origin + '/robots.txt'); if (r.status !== 200 && r.status !== 404) throw new Error('게임원이 접속을 받지 않았어요 (' + r.status + ')'); rules[origin] = r.status === 200 ? r.text : ''; }
      if (!allowed(rules[origin], pathname + search)) throw new Error('게임원이 자동 확인을 막아 둔 화면이에요');
      await wait(1500);
      const r = await get(u); if (r.status !== 200) throw new Error('게임원이 접속을 받지 않았어요 (' + r.status + ')');
      const got = parseSchedule(lines(r.text).join('\n'), at); if (!got.length) throw new Error('일정표에서 경기를 찾지 못했어요');
      all.push(...got);
    }
    const seen = new Set(), rows = all.map(x => KEYS.map(k => String(x[k] ?? '').replace(/[\t\n]/g, ' ')).join('\t')).filter(x => !seen.has(x) && seen.add(x));
    await patchDoc('base/auto', { at, ok: at, err: '', rows: rows.join('\n') });
    say(200, { ok: true, games: rows.length });
  } catch (e) {
    const err = /Abort|Timeout/.test(e.name) ? '게임원 응답이 너무 늦어요' : e.code ? '게임원에 연결하지 못했어요 (' + e.code + ')' : e.message;
    try { await patchDoc('base/auto', { at, err }); } catch {}
    say(200, { ok: false, err });
  }
};
Object.assign(module.exports, { lines, allowed, open });
