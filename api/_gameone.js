// 게임원 화면 읽기: 일정표, 플레이오프, 박스스코어. 저장은 하지 않고 읽어서 견준 결과만 돌려준다(저장은 schedule.js).
// 누가 읽는지 숨기지 않고, robots.txt를 따르고, 한 쪽씩 천천히 읽는다. 거절하면 다른 방법을 찾지 않고 멈춘다.
const https = require('https');
const { parseSchedule, parseBoxscores, boxDoc, boxId, boxKeys, norm, same, pair, shift, XB, XP } = require('./_boxscore');

const SITE = 'https://gameone.kr', BOT = 'RubberDucksSchedule', LIGS = ['733', '725'], CLUB = '36022', US = 'RubberDucks', DAYS = 31, FILL = 150, PAUSE = 1500, LIMIT = 230e3, PAGES = 6;
// 게임원 서버는 짧은 DH 키를 쓰는 옛 암호 방식을 골라서 그냥 접속하면 DH_KEY_TOO_SMALL로 끊긴다(12/29 파이썬으로 확인).
// 크롬처럼 그 방식만 빼고 연결한다. 인증서 확인은 그대로 한다
const CIPHERS = 'TLS_AES_128_GCM_SHA256:TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:ECDHE+AESGCM:ECDHE+CHACHA20:ECDHE+AES:kRSA+AESGCM:kRSA+AES';
const open = (url, headers) => new Promise((ok, no) => {
  const q = https.get(url, { headers, ciphers: CIPHERS, signal: AbortSignal.timeout(15000) }, r => { let b = ''; r.setEncoding('utf8'); r.on('data', x => b += x); r.on('end', () => ok({ status: r.statusCode, text: b })); r.on('error', no); });
  q.on('error', no);
});

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'" };
const unent = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, k) => ENT[k] ?? (/^#x/i.test(k) ? String.fromCodePoint(parseInt(k.slice(2), 16)) : k[0] === '#' ? String.fromCodePoint(+k.slice(1)) : m));
const clean = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, '');
// 화면에 보이는 글만 한 줄에 하나씩. '게임원 담기' 버튼이 만드는 글과 같은 모양이다
const lines = html => unent(clean(html).replace(/<[^>]*>/g, '\n')).split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
// 칸 하나의 글
const cell = html => unent(html.replace(/<br\s*\/?>/gi, '/').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
const cells = tr => [...tr.matchAll(/<(t[hd])\b([^>]*)>([\s\S]*?)<\/\1>/gi)].map(m => [m[3], /class="[^"]*\bround\b/.test(m[2])]);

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

// 일정표 한 쪽 → { rows: 경기(박스스코어 번호 idx, 기록이 올라왔는지 box), groups: 부문 이름과 번호, more: 다음 쪽이 있는지 }
function readSchedule(html, today, page = 1) {
  const t = clean(html), table = (t.match(/<table class="game_table"[\s\S]*?<\/table>/i) || [''])[0], rows = []; let bad = 0;
  for (const [, tr] of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    if (!/<td\b/i.test(tr)) continue; const x = parseSchedule(lines(tr).join('\n'), today)[0]; if (!x) { bad++; continue; }
    rows.push({ ...x, idx: (tr.match(/game_idx=(\d+)/) || [])[1] || '', box: /simbtn boxscore/.test(tr) });
  }
  const sel = (t.match(/<select name="group_code"[\s\S]*?<\/select>/i) || [''])[0], groups = [...sel.matchAll(/<option value="(\d+)"[^>]*>([\s\S]*?)<\/option>/gi)].map(m => [cell(m[2]), m[1]]);
  return { rows, bad, groups, table: !!table, more: [...((t.match(/<ol class="page">[\s\S]*?<\/ol>/i) || [''])[0]).matchAll(/page=(\d+)/g)].some(m => +m[1] > page) };
}

// 박스스코어 화면 → '게임원 담기'로 담은 글과 같은 모양(표 한 줄이 글 한 줄)
function boxText(html) {
  let t = clean(html); const a = t.search(/<table class="score_t[ea]ble"/i); if (a < 0) return ''; const z = t.indexOf('to="game_play"', a); t = t.slice(a, z < 0 ? undefined : z);
  const out = [];
  for (const m of t.matchAll(/<caption\b[^>]*>([\s\S]*?)<\/caption>|<h3\b[^>]*>([\s\S]*?)<\/h3>|<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    if (m[1] != null || m[2] != null) { out.push(cell(m[1] ?? m[2])); continue; }
    const sp = k => (m[3].match(new RegExp(`<span class="${k}"[^>]*>([\\s\\S]*?)</span>`, 'i')) || [])[1], num = sp('num'), who = (m[3].match(/<span class="name"[^>]*>([\s\S]*?)<\/th>/i) || [])[1];
    const cs = cells(m[3]).map(([c, round], i) => i === 0 && num != null && who != null ? cell(num) + (cell(sp('position') || '') || '-') + cell(who) : round ? cell(c).replace(/\s/g, '') : cell(c));
    if (cs.length) out.push(cs.join('\t'));
  }
  return out.join('\n');
}
// 박스스코어 화면과 그 경기의 일정표 줄 → { id, doc }. 아직 안 채워졌거나 다른 경기면 이유를 돌려준다
function readBox(html, row) {
  const g = parseBoxscores(boxText(html))[0]; if (!g) return { why: '박스스코어 표를 찾지 못함' };
  if (g.mmdd !== row.d.slice(5) || !pair(row, g.teams[0].name, g.teams[1].name)) return { why: '일정표와 다른 경기' };
  if (g.teams.some(t => !t.bat.length)) return { why: '아직 기록이 없음' };
  g.d = row.d; if (row.league) g.league = row.league; return { id: boxId(g), doc: boxDoc(g), warn: g.teams.flatMap(t => t.warn.map(w => `${t.name} ${w}`)) };
}

// 두 기록의 다른 점을 사람이 읽는 글로
const BN = { PA: '타석', AB: '타수', H: '안타', D: '2루타', T: '3루타', HR: '홈런', RBI: '타점', R: '득점', SB: '도루', BB: '볼넷', HBP: '사구', K: '삼진', order: '타순', pos: '포지션', bip: '타구' }, PN = { dec: '승패', outs: '이닝', BF: '타자', AB: '타수', H: '피안타', HR: '피홈런', BB: '볼넷', HBP: '사구', K: '삼진', WP: '폭투', R: '실점', ER: '자책' };
const inn = n => `${Math.floor(n / 3)}${['', '⅓', '⅔'][n % 3]}` || '0', rowsOf = (s, ks) => (s || '').split('\n').filter(Boolean).map(l => { const c = l.split(','); return Object.fromEntries(ks.map((k, i) => [k, c[i] || ''])); });
function diff(a, b) {
  const out = []; if (a.t !== b.t) out.push(`시작 시간 ${a.t} → ${b.t}`);
  b.teams.forEach(t => {
    const o = a.teams.find(x => same(x.name, t.name)); if (!o) return out.push(`팀 이름 ${t.name}`);
    for (const [k, n] of [['r', '점수'], ['h', '팀 안타'], ['e', '팀 실책']]) if (o[k] !== t[k]) out.push(`${t.name} ${n} ${o[k]} → ${t[k]}`);
    for (const [key, ks, N, what] of [['bat', XB, BN, ''], ['pit', XP, PN, '투수 ']]) {
      const A = rowsOf(o[key], ks), B = rowsOf(t[key], ks), id = r => r.name + '|' + r.no, seen = new Set();
      const gone = A.filter(r => !B.some(y => id(y) === id(r))), came = B.filter(r => !A.some(y => id(y) === id(r)));
      gone.forEach((r, i) => { const c = came[i]; out.push(c ? `${what}${r.name} → ${c.name}` : `${what}${r.name} 빠짐`); }); came.slice(gone.length).forEach(r => out.push(`${what}${r.name} 추가`));
      B.forEach(r => { const q = A.find(y => id(y) === id(r) && !seen.has(y)); if (!q) return; seen.add(q); const d = Object.keys(N).filter(k => q[k] !== r[k] && !(k === 'bip' && q.bip === r.bip)).map(k => k === 'outs' ? `${N[k]} ${inn(+q[k])} → ${inn(+r[k])}` : k === 'bip' ? '타구 표기' : `${N[k]} ${q[k] || '없음'} → ${r[k] || '없음'}`); if (d.length) out.push(`${what}${r.name} ${d.join(', ')}`); });
    }
  });
  return out;
}

// 팀 이름의 대소문자나 띄어쓰기만 다르면 같은 기록으로 본다
const same1 = (a, b) => { const f = x => JSON.stringify(boxKeys({ ...x, teams: x.teams.map(t => ({ ...t, name: norm(t.name) })) })); return f(a) === f(b); };

// 게임원을 한 바퀴 읽는다. need(날짜들)은 그 날짜에 이미 저장된 박스스코어 { 문서 이름: 내용 }를 돌려주는 함수
// gap은 박스스코어가 비어 있는 가장 오래된 날. 그날부터는 없는 경기만 읽어 채운다
async function collect({ today, host, days = DAYS, gap = '', need, get = open, pause = PAUSE, clock = Date.now }) {
  const t0 = clock(), head = { 'User-Agent': `${BOT}/1.1 (+https://${host})` }, from = shift(today, -days), back = gap && gap < from ? gap : from, y = +today.slice(0, 4), log = { pages: 0, bad: 0 };
  const rb = await get(SITE + '/robots.txt', head); if (rb.status !== 200 && rb.status !== 404) throw new Error(`게임원이 접속을 받지 않았어요 (${rb.status})`);
  const robots = rb.status === 200 ? rb.text : '', read = async path => {
    if (!allowed(robots, path)) throw new Error('게임원이 자동 확인을 막아 둔 화면이에요'); await new Promise(f => setTimeout(f, pause));
    const r = await get(SITE + path, head); log.pages++; if (r.status !== 200) throw new Error(`게임원이 접속을 받지 않았어요 (${r.status})`); return r.text;
  };
  // 시즌은 해가 바뀐 뒤에도 이어진다(2026 시즌 후반기 경기가 2027년 1월에도 있다). 1~4월에는 지난 시즌도 본다
  const seasons = today.slice(5, 7) <= '04' ? [y, y - 1] : [y], sched = new Map(), play = [], peers = [], key = x => x.league + x.d + x.t + [norm(x.a), norm(x.b)].sort().join('|'), put = x => sched.set(key(x), x), ours = x => same(x.a, US) || same(x.b, US);
  for (const lig of LIGS) for (const s of seasons) {
    const me = readSchedule(await read(`/league/schedule/content/all?lig_idx=${lig}&club_idx=${CLUB}&season=${s}`), today); log.bad += me.bad; if (!me.table) throw new Error('일정표 모양이 달라졌어요'); if (!me.rows.length) continue;
    me.rows.forEach(put);
    // 우리가 최근 넉 달 안에 뛰었거나 앞으로 뛸 부문만 본다
    for (const div of new Set(me.rows.filter(x => x.d >= shift(today, -120)).map(x => x.div))) {
      const code = me.groups.find(g => norm(g[0]) === norm(div))?.[1]; if (!code) { log.bad++; continue; } const teams = new Map();
      for (let p = 1; p <= PAGES; p++) {
        const r = readSchedule(await read(`/league/schedule/content/all?lig_idx=${lig}&group_code=${code}&season=${s}&page=${p}`), today, p); log.bad += r.bad;
        r.rows.forEach(x => { put(x); for (const n of [x.a, x.b]) teams.set(norm(n), n); }); if (!r.more || !r.rows.length || r.rows.every(x => x.d < back)) break;
      }
      peers.push({ league: me.rows.find(x => x.div === div).league, div, season: String(s), teams: [...teams.values()] });
    }
    const po = readSchedule(await read(`/league/schedule/content/playoff?lig_idx=${lig}&club_idx=${CLUB}&season=${s}`), today); play.push(...po.rows.filter(x => ours(x) && x.d >= from).map(x => ({ ...x, lig })));
    for (const x of sched.values()) x.lig ||= lig;
  }
  if (!sched.size) throw new Error('일정표에서 경기를 찾지 못했어요');
  // 최근 한 달 경기는 이미 저장했어도 다시 읽는다. 게임원에서 기록을 고쳤을 수 있어서다. 처음 보는 경기부터 읽는다
  const rows = [...sched.values()], cand = [...rows, ...play].filter(x => x.idx && x.box && x.as !== '' && x.d >= back && x.d <= today && !/^(몰수|기권)/.test(x.st)), have = await need([...new Set(cand.map(x => x.d))]);
  const oldOf = (x, id) => have[id] ? id : Object.keys(have).find(k => have[k].d === x.d && pair(x, have[k].teams[0].name, have[k].teams[1].name) && !cand.some(w => w !== x && w.d === x.d && w.t === have[k].t && pair(w, x.a, x.b)));
  const known = x => !!oldOf(x, ''), want = cand.filter(x => x.d >= from || !known(x)).sort((a, b) => known(a) - known(b) || b.d.localeCompare(a.d)), box = [], skip = []; let left = 0;
  for (const x of want) {
    if (clock() - t0 > LIMIT) { left++; continue; }
    const r = readBox(await read(`/league/schedule/content/boxscore?lig_idx=${x.lig}&game_idx=${x.idx}`), x); if (!r.doc) { skip.push({ d: x.d, a: x.a, b: x.b, why: r.why }); continue; }
    const id = oldOf(x, r.id) || r.id, old = have[id], k = !old ? 'new' : same1(old, r.doc) ? 'same' : 'fix'; box.push({ id, k, doc: r.doc, warn: r.warn, diff: k === 'fix' ? diff(old, r.doc) : [] });
  }
  return { rows, play, peers, box, skip, left, log: { ...log, ms: clock() - t0 } };
}
module.exports = { open, lines, allowed, readSchedule, boxText, readBox, diff, collect, US, BOT, DAYS, FILL };
