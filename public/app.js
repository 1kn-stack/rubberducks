// 러버덕스 운영실. 자료는 Firestore에 있고(연결은 cloud.js, 권한은 firestore.rules), 화면은 상태 S와 자료 D로 다시 그린다.
{
const { parseBoxscores, parseSchedule, XB, XP, norm, same, hash, boxDoc, boxId, fromFile, SK, readRows, writeRows, pair, mergeRows, boxKeys, planOurs, planSay } = Gameone;
const US = 'RubberDucks', $ = q => document.querySelector(q), app = $('#app');
const POS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
const KP = { P: '투수', C: '포수', '1B': '1루수', '2B': '2루수', '3B': '3루수', SS: '유격수', LF: '좌익수', CF: '중견수', RF: '우익수', DH: '지명타자', EH: '10번 타자' };
const XY = { P: [50, 62], C: [50, 90], '1B': [85, 61], '2B': [67, 42], '3B': [15, 61], SS: [33, 42], LF: [15, 21], CF: [50, 11], RF: [85, 21], DH: [14, 90], EH: [14, 90] };
// 게임원에서 쓰는 북마크 버튼. 보고 있는 화면의 박스스코어나 일정표 글만 담아 복사한다.
const MARK = "javascript:(()=>{const k='rdbox',b=JSON.parse(localStorage.getItem(k)||'{}'),W=(document.querySelector('#subFrame')||{}).contentDocument||document,t=W.body.innerText,i=t.search(/^.*\\d\\d\\.\\d\\d\\s*\\(\\d\\d:\\d\\d\\).*\\n+\\s*Team\\s/m),D=/\\d+월\\s*\\d+일\\s*\\(.\\)\\s*\\d+:\\d\\d/;let id=new URLSearchParams(W.location.search).get('game_idx'),x='';if(i>=0){const e=t.indexOf('등록된 사진',i);x=t.slice(i,e<0?undefined:e);id=id||x.slice(0,60)}else{const w=W.createTreeWalker(W.body,4),n=[];let c;while(c=w.nextNode()){const s=c.data.replace(/\\s+/g,' ').trim(),p=c.parentElement;if(s&&p.getClientRects().length&&!/SCRIPT|STYLE/.test(p.tagName))n.push(s)}for(let j=0;j<n.length-1;j++)if(/^\\d+월\\s*\\d+일$/.test(n[j])&&/^\\(.\\)\\s*\\d/.test(n[j+1]))n.splice(j,2,n[j]+n[j+1]);const f=n.findIndex(s=>D.test(s)),l=n.length-1-[...n].reverse().findIndex(s=>D.test(s));if(f>=0){x=n.slice(f,l+14).join('\\n');let h=7;for(const c of x)h=(h*31+c.charCodeAt(0))>>>0;id='s'+h}}if(!x)return alert('게임원 박스스코어나 일정표 화면에서 눌러 주세요.');const cnt=()=>{const a=Object.keys(b),s=a.filter(q=>q[0]=='s').length;return[a.length-s&&'박스스코어 '+(a.length-s)+'경기',s&&'일정표 '+s+'쪽'].filter(Boolean).join(', ')};if(b[id]&&confirm('이미 담은 화면이에요. 담아둔 '+cnt()+'을 모두 비울까요? (취소하면 다시 복사만 해요)')){localStorage.removeItem(k);return}b[id]=x;localStorage.setItem(k,JSON.stringify(b));const a=document.createElement('textarea');a.value=Object.values(b).join('\\n\\n');document.body.append(a);a.select();const ok=document.execCommand('copy');a.remove();const d=document.createElement('div');d.textContent=cnt()+' 담음'+(ok?', 복사 완료':', 복사 실패. 한 번 더 눌러 주세요');d.style.cssText='position:fixed;z-index:99999;top:20px;left:20px;background:rgb(255,212,0);color:black;font:bold 20px sans-serif;padding:14px 22px;border-radius:12px';document.body.append(d);setTimeout(()=>d.remove(),2500)})()";
const VT = { yes: '참석', no: '불참', maybe: '미정' };
const TABS = { team: [['game', '일정/투표'], ['rec', '기록'], ['opp', '상대기록'], ['due', '회비'], ['me', '마이'], ['cal', '전체 일정']], staff: [['game', '경기'], ['collect', '취합'], ['line', '라인업'], ['rec', '기록'], ['opp', '상대기록'], ['man', '선수단'], ['money', '총무'], ['cal', '전체 일정']], money: [['game', '경기'], ['collect', '취합'], ['rec', '기록'], ['opp', '상대기록'], ['man', '선수단'], ['money', '총무'], ['cal', '전체 일정']] };
const D = { players: {}, staff: {}, games: {}, votes: {}, lineups: {}, drafts: {}, box: {}, base: {}, scout: {}, dues: {}, ledger: {}, uniform: {}, members: {}, polls: {} };
// 로그인한 사람. role: out(로그인 전) new(이름 적기 전) wait(승인 전) team money head
const ME = { uid: null, nick: '', role: 'out', p: '', name: '', wait: {} };
const ROLE = { team: '팀원', money: '총무', head: '감독' }, isHead = () => ME.role === 'head', isStaff = () => isHead() || ME.role === 'money', tabsOf = v => TABS[v === 'staff' && !isHead() ? 'money' : v];
// 알림 설정(ntf)은 메뉴 줄이 아니라 위쪽 종 모양으로 연다
const okTab = (v, k) => k === 'ntf' || tabsOf(v).some(t => t[0] === k);
// 역할마다 읽을 수 있는 자료. firestore.rules와 같아야 한다
const OPEN = ['games'], TEAM = [...OPEN, 'players', 'votes', 'lineups', 'box', 'base', 'scout', 'dues', 'ledger', 'polls'], MONEY = [...TEAM, 'staff', 'uniform', 'members'], CAN = { out: OPEN, new: OPEN, wait: OPEN, team: TEAM, money: MONEY, head: [...MONEY, 'drafts'] };
const S = { view: 'staff', tab: 'game', gid: null, me: '', f: {}, sel: null, so: { bat: ['ops', -1], pit: ['outs', -1], rank: ['rk', 1] }, tm: '', rs: 'a', opp: '', bp: '', div: '', ry: '', rl: '', oy: '', ol: '', ed: '', form: '', parsed: null, arm: '', vp: null, seg: { opp: 'sum', rec: 'rank', tm: 'team', game: '1', team: '1', col: '1', money: '1', line: '1', due: '1', man: '1', me: '1', mk: 'b' }, cs: 'a', ps: 'a', low: false, open: {}, pv: '', pp: '', po: [] };
let db = null, loaded = false;

/* ---------- 화면 문자열: 값은 항상 이스케이프 ---------- */
class Raw { constructor(s) { this.s = s; } }
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const val = v => v == null || v === false ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Raw ? v.s : esc(v);
const h = (s, ...v) => new Raw(s.reduce((a, x, i) => a + x + (i < v.length ? (typeof v[i] === 'boolean' && x.endsWith('="') ? String(v[i]) : val(v[i])) : ''), ''));

/* ---------- 작은 도구 ---------- */
const p2 = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const md = s => `${+s.slice(5, 7)}/${+s.slice(8, 10)}`, dow = s => '일월화수목금토'[new Date(s + 'T00:00').getDay()];
// 연도가 다른 기록에는 연도를 붙인다
// 기록의 연도는 시즌이다. 분류(v)에 '26년 일요4부'처럼 연도가 있으면 그 해, 없으면 1, 2월 경기는 앞 시즌으로 본다
const yr = (d, v) => { const m = /^(\d\d)년/.exec(v || ''); return m ? '20' + m[1] : String(+d.slice(0, 4) - (d.slice(5, 7) < '03')); }, thisY = () => yr(today()), span2 = () => [String(+thisY() - 1), thisY()], yd = d => (d.slice(0, 4) === today().slice(0, 4) ? '' : d.slice(2, 4) + '년 ') + md(d);
const won = n => Math.round(n).toLocaleString('ko-KR') + '원', f3 = x => isFinite(x) ? (x >= 1 ? x.toFixed(3) : x.toFixed(3).slice(1)) : '-', pc = x => isFinite(x) ? Math.round(x * 100) + '%' : '-';
const ip = o => Math.floor(o / 3) + ['', '⅓', '⅔'][o % 3], sum = (a, f) => a.reduce((x, y) => x + (+f(y) || 0), 0);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// back을 주면 "되돌리기"가 함께 나온다. back = [문서 경로, 바꾸기 전 내용(없었으면 null)]이고, 내용 자리에 함수를 주면 누른 때의 문서로 만든다
let tt, undo = null; const toast = (m, back) => { const t = $('#toast'); undo = back || null; t.innerHTML = val(h`<span>${m}</span>${back && h`<button data-a="undo">되돌리기</button>`}`); t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; undo = null; }, back ? 7000 : 2600); };
const L = (id, o) => Object.entries(o).map(([k, v]) => ({ id: k, ...v }));
const list = c => L(0, D[c]);

/* ---------- 저장: 같은 문서는 한 번에 하나씩 ---------- */
// 경기가 수백 개여도 빠르도록, 한 번 계산한 것은 자료가 바뀔 때까지 다시 쓴다
let memo = new Map(); const stale = () => { memo = new Map(); }, keep = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
const q = {};
function save(path, data) {
  const [c, id] = path.split('/'); stale();
  if (data) D[c][id] = data; else delete D[c][id];
  paint(true);
  if (!db) return Promise.resolve(true);
  return q[path] = (q[path] || Promise.resolve()).then(() => data ? db.set(path, data) : db.del(path)).then(() => true)
    .catch(e => { toast(e && e.code === 'permission-denied' ? '이 내용을 고칠 권한이 없어요.' : '저장하지 못했어요. 연결을 확인해 주세요.'); return false; });
}

// 문서의 일부만 바꾼다. 투표처럼 여러 사람이 한 문서에 함께 적을 때 서로의 답을 덮지 않는다
function part(path, data) {
  const [c, id] = path.split('/'), mix = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? mix(o[k] || {}, b[k]) : b[k]; return o; };
  stale(); D[c][id] = mix(D[c][id] || {}, data); paint(true);
  if (!db) return Promise.resolve(true);
  return q[path] = (q[path] || Promise.resolve()).then(() => db.part(path, data)).then(() => true)
    .catch(e => { toast(e && e.code === 'permission-denied' ? '저장하지 못했어요. 이미 마감했거나 권한이 없어요.' : '저장하지 못했어요. 연결을 확인해 주세요.'); return false; });
}

/* ---------- 자료 계산 ---------- */
const players = () => list('players').filter(p => !p.off).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
const games = () => list('games').sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t));
const pn = id => D.players[id]?.name || '(삭제된 선수)';
const vote = (g, p) => D.votes[g + '__' + p];
const going = g => players().filter(p => vote(g, p.id)?.v === 'yes');
const rows = (s, keys) => (s || '').split('\n').filter(Boolean).map(l => { const c = l.split(','), o = {}; keys.forEach((k, i) => o[k] = i < 2 || ['dec', 'pos', 'bip'].includes(k) ? (c[i] || '').trim() : +c[i] || 0); return o; });
const BK = ['name', 'no', 'G', 'PA', 'AB', 'H', 'D', 'T', 'HR', 'RBI', 'R', 'SB', 'BB', 'HBP', 'K'], PK = ['name', 'no', 'G', 'W', 'L', 'outs', 'BF', 'AB', 'H', 'HR', 'BB', 'HBP', 'K', 'WP', 'R', 'ER'];
const basesOf = t => list('base').filter(b => same(b.team, t) && b.dates);
const inBase = (t, date) => basesOf(t).some(b => b.dates.includes(date));
// 리그 이름은 '에코킹리그 3위 결정전'처럼 덧붙은 말이 있어도 같은 리그로 본다
const lgOf = s => /에코킹/.test(s || '') ? '에코킹리그' : /에코/.test(s || '') ? '에코리그' : s || '';

const sched = () => keep('sched', () => readRows(D.base.sched?.rows));
// 한 팀의 기록을 모은다. f = { ys: ['2026', '2027'] 볼 연도, lg: 리그, div: 부문, reg: 1이면 일정표에 있는 정규 경기만(3위 결정전 같은 플레이오프는 일정표에 없다) }. 비우면 전부
// base는 여러 경기를 미리 합친 기록이라 통째로만 더할 수 있다. 조건에 일부만 맞으면 빼고 left에 경기 수를 센다
const team = (t, f = {}) => keep(`${t}|${f.ys || ''}|${f.lg || ''}|${f.div || ''}|${f.reg || ''}`, () => sumTeam(t, f));
function sumTeam(t, f) {
  const inY = (d, v) => !f.ys || f.ys.includes(yr(d, v)), inL = l => !f.lg || lgOf(l) === f.lg, ok = (d, l, v) => inY(d, v) && inL(l) && (!f.div || f.div.split(', ').includes(v));
  const boxes = keep('boxes', () => list('box').sort((a, z) => a.d.localeCompare(z.d))).filter(x => x.teams.some(y => same(y.name, t))), boxed = new Set(boxes.map(x => x.d));
  // 합산 기록에 든 경기의 박스스코어가 모두 들어왔으면 합산 기록 대신 박스스코어로 센다
  const mine = basesOf(t).filter(b => !b.dates.every(d => boxed.has(d))), use = mine.filter(b => b.dates.every(d => ok(d, b.league, b.div))), left = sum(mine.filter(b => !use.includes(b)), b => b.dates.filter(d => !boxed.has(d) && ok(d, b.league || f.lg, b.div || f.div)).length);
  const used = (d, opp) => use.some(b => { if (!b.dates.includes(d)) return false; const g = (b.games || '').split('\n').filter(l => l.startsWith(d)); return !g.length || g.some(l => same(l.split(',')[1], opp)); });
  const bat = {}, pit = {}, res = [], bip = [], divs = new Set(), ys = new Set(), lgs = new Set();
  const see = (d, l, v) => { ys.add(yr(d, v)); if (inY(d, v) && l) lgs.add(lgOf(l)); if (inY(d, v) && inL(l) && v) divs.add(v); };
  mine.forEach(b => b.dates.forEach(d => see(d, b.league, b.div)));
  const add = (o, k, r, keys, y, gm) => { const x = o[k] ||= { name: r.name, no: r.no, G: 0, y: '' }; if (r.no) x.no = r.no; if (y > x.y) x.y = y; x.G += r.G ?? (x.gm === gm ? 0 : 1); x.gm = gm; keys.forEach(y => x[y] = (x[y] || 0) + (r[y] || 0)); };
  use.forEach(b => {
    const y = yr([...b.dates].sort().pop(), b.div);
    rows(b.bat, BK).forEach(r => add(bat, r.name, r, BK.slice(3), y));
    rows(b.pit, PK).forEach(r => add(pit, r.name, r, PK.slice(3), y));
    (b.games || '').split('\n').filter(Boolean).forEach(l => { const [d, opp, a, z, r, ff] = l.split(','); res.push({ d, y, opp, us: +a, them: +z, r, ff }); });
  });
  boxes.forEach(x => {
    const i = x.teams.findIndex(y => same(y.name, t));
    if (f.reg && !sched().some(y => y.d === x.d && y.div === x.div && pair(y, x.teams[0].name, x.teams[1].name))) return;
    see(x.d, x.league, x.div); if (!ok(x.d, x.league, x.div)) return;
    const lost = keep('lost', () => sched().filter(y => /^(몰수|기권)/.test(y.st))).some(y => y.d === x.d && pair(y, x.teams[0].name, x.teams[1].name));
    if (!x.forfeit && !lost) rows(x.teams[i].bat, XB).forEach(r => r.bip && r.bip.split('|').forEach(w => bip.push({ n: r.name, w })));
    const m = x.teams[i], o = x.teams[1 - i]; if (used(x.d, o.name)) return;
    res.push({ d: x.d, y: yr(x.d, x.div), opp: o.name, us: m.r, them: o.r, r: m.r > o.r ? '승' : m.r < o.r ? '패' : '무', ff: x.forfeit || lost ? '몰수' : '', sbA: sum(rows(o.bat, XB), y => y.SB), e: m.e });
    if (x.forfeit || lost) return;
    rows(m.bat, XB).forEach(r => add(bat, r.name, r, BK.slice(3), yr(x.d, x.div), x.id));
    rows(m.pit, XP).forEach(r => add(pit, r.name, { ...r, W: r.dec === '승' ? 1 : 0, L: r.dec === '패' ? 1 : 0 }, PK.slice(3), yr(x.d, x.div), x.id));
  });
  const pre = res.slice(), took = []; // 같은 날 같은 팀과 두 번 붙은 경기도 하나씩 센다
  sched().forEach(x => {
    const i = same(x.a, t) ? 0 : same(x.b, t) ? 1 : -1; if (i < 0 || x.as === '' || x.bs === '') return; see(x.d, x.league, x.div); if (!ok(x.d, x.league, x.div)) return;
    const opp = i ? x.a : x.b, us = +(i ? x.bs : x.as), them = +(i ? x.as : x.bs), twin = r => r.d === x.d && same(r.opp, opp), n = took.filter(twin).length;
    if (took.some(r => twin(r) && r.us === us && r.them === them)) return; took.push({ d: x.d, opp, us, them }); const had = pre.filter(twin)[n], cold = x.st === '콜드', win = +x.st.slice(-1);
    if (had) { if (cold) had.cold = 1; return; }
    res.push({ d: x.d, y: yr(x.d, x.div), opp, us, them, r: us > them ? '승' : us < them ? '패' : win ? (win === i + 1 ? '승' : '패') : '무', ff: (x.st.match(/^(몰수|기권)/) || [''])[0], cold, nobox: 1 });
  });
  if (same(t, US)) games().forEach(g => { if (g.us == null || g.us === '' || g.ex) return; const v = sched().find(x => x.d === g.d && pair(x, US, g.opp))?.div; if (f.reg && !v) return; see(g.d, g.league, v); if (ok(g.d, g.league, v) && !res.some(r => r.d === g.d && same(r.opp, g.opp))) res.push({ d: g.d, opp: g.opp, us: +g.us, them: +g.them, r: +g.us > +g.them ? '승' : +g.us < +g.them ? '패' : '무', nobox: 1 }); });
  const real = res.filter(r => !r.ff), m = real.filter(r => !r.nobox).length, need = same(t, US) ? 8 : Math.max(8, Math.round(m * .7)); // 상대 분석에 쓸 최소 타석: 8타석, 경기가 쌓이면 경기당 0.7타석
  const B = Object.values(bat).map(r => { const ob = r.H + r.BB + r.HBP, tb = r.H + r.D + 2 * r.T + 3 * r.HR, den = r.PA - r.BB - r.HBP; return { ...r, avg: r.H / r.AB, obp: ob / r.PA, slg: tb / r.AB, ops: ob / r.PA + (r.AB ? tb / r.AB : 0), bb: (r.BB + r.HBP) / r.PA, k: r.K / r.PA, con: (den - r.K) / den, ob, den, few: r.PA < need }; });
  const Q = Object.values(pit).map(r => ({ ...r, ab: r.AB || r.BF - r.BB - r.HBP, era: r.ER * 21 / r.outs, whip: (r.H + r.BB) * 3 / r.outs, bb7: (r.BB + r.HBP) * 21 / r.outs, k7: r.K * 21 / r.outs })).map(r => ({ ...r, oba: r.H / r.ab })).sort((a, z) => z.outs - a.outs);
  res.sort((a, z) => a.d.localeCompare(z.d));
  const er = [...use.filter(b => b.err != null).map(b => ({ e: b.err, s: b.sbA, n: b.dates.length })), ...real.filter(r => r.e != null).map(r => ({ e: r.e, s: r.sbA, n: 1 }))], down = x => [...x].sort().reverse();
  return { bip, ok, left, ys: down(ys), lgs: down(lgs), divs: [...divs], based: use.length > 0, m, need, name: mine[0]?.team || t, bat: B, pit: Q, res, n: real.length, w: res.filter(r => r.r === '승').length, l: res.filter(r => r.r === '패').length, dr: res.filter(r => r.r === '무').length, rs: sum(real, r => r.us), ra: sum(real, r => r.them), err: er.length ? sum(er, b => b.e) : null, sbA: sum(er, b => b.s), bn: sum(er, b => b.n), has: B.length > 0 };
}
// 결과 앞에 붙는 말. 콜드게임은 실제로 치른 경기라 모든 기록에 넣고, 몰수와 기권은 전적에만 넣는다
const how = r => r.ff ? (r.ff === '기권' ? '기권' : '몰수') : r.cold ? '콜드' : '';
const tag = r => r.few ? ['표본 적음', ''] : Math.round(r.ops * 100) >= 130 ? ['경계', 'a'] : r.bb >= .3 ? ['볼넷 금지', 'b'] : r.k >= .25 || r.avg <= .25 ? ['공략', 'c'] : ['보통', ''];
function points(T) {
  // 이번 시즌 기록이 5경기 넘게 쌓였으면 지난 시즌에만 뛴 선수는 뺀다
  const top = T.ys.find(y => T.bat.some(r => r.y === y)), here = T.res.filter(r => !r.ff && !r.nobox && (r.y || yr(r.d)) === top).length >= 5 ? r => r.y === top : () => true;
  const o = [], B = T.bat.filter(here), pa = sum(B, r => r.PA), hh = sum(B, r => r.H), nm = (a, f) => a.map(r => `${r.name} ${f(r)}`).join(', ');
  const th = B.filter(r => tag(r)[1] === 'a').sort((a, z) => z.ops - a.ops).slice(0, 4);
  if (th.length) o.push(['경계할 타자', `${nm(th, r => 'OPS ' + f3(r.ops))}. 이 ${th.length}명이 팀 타석의 ${pc(sum(th, r => r.PA) / pa)}로 안타의 ${pc(sum(th, r => r.H) / hh)}를 쳤어요.`]);
  const wk = B.filter(r => tag(r)[1] === 'b').sort((a, z) => z.bb - a.bb).slice(0, 4);
  if (wk.length) o.push(['존 안에서 승부', `${nm(wk, r => '사사구 ' + pc(r.bb))}. 걸어서 나가는 비율이 높은 타자예요.`]);
  const kk = B.filter(r => !r.few && r.PA >= 10 && r.k >= .25).sort((a, z) => z.k - a.k).slice(0, 4);
  if (kk.length) o.push(['삼진을 노릴 타자', nm(kk, r => '삼진 ' + pc(r.k)) + '.']);
  const sb = sum(T.bat, r => r.SB), rn = B.filter(r => r.SB >= 4).sort((a, z) => z.SB - a.SB).slice(0, 4);
  if (T.m && sb) o.push(['주루', `경기당 도루 ${(sb / T.m).toFixed(1)}개. ${rn.length ? nm(rn, r => r.SB + '개') + '.' : ''}`]);
  const all = sum(T.pit, r => r.outs);
  T.pit.filter(r => here(r) && r.outs >= 9).slice(0, 2).forEach(r => o.push([`투수 ${r.name}`, `팀 이닝의 ${pc(r.outs / all)}. 7이닝당 사사구 ${r.bb7.toFixed(1)}개, 삼진 ${r.k7.toFixed(1)}개, 피안타율 ${f3(r.oba)}.${r.bb7 >= 6 ? ' 공을 고르는 타자가 유리해요.' : ''}${r.oba >= .4 ? ' 스트라이크는 적극적으로 칠 만해요.' : ''}`]));
  if (T.err != null && T.bn) o.push(['수비', `경기당 실책 ${(T.err / T.bn).toFixed(1)}개, 상대에게 내준 도루 ${(T.sbA / T.bn).toFixed(1)}개 (${T.bn}경기 기준).`]);
  if (B.length < T.bat.length) o.out = T.bat.length - B.length;
  return o;
}

/* 라인업 점수 = 출루율 + 사사구 제외 인플레이%. 타석이 적으면 팀 평균 10타석을 섞는다. */
// 최근 두 해 기록. 그 안에 경기가 없으면 전체
const recent = t => { const T = team(t, { ys: span2() }); if (T.has) return T; const A = team(t); return A.has || !T.res.length ? A : T; };
function ratings() {
  const T = recent(US), t = T.bat, O = sum(t, r => r.ob) / sum(t, r => r.PA), C = (sum(t, r => r.den) - sum(t, r => r.K)) / sum(t, r => r.den), SL = sum(t, r => r.slg * r.AB || 0) / sum(t, r => r.AB), m = {};
  players().forEach(p => { const r = t.find(x => x.name === p.name), k = 10; m[p.id] = { r, obp: ((r?.ob || 0) + k * O) / ((r?.PA || 0) + k), slg: ((r ? r.slg * r.AB || 0 : 0) + k * SL) / ((r?.AB || 0) + k), con: ((r ? r.den - r.K : 0) + k * C) / ((r?.den || 0) + k) }; m[p.id].s = m[p.id].obp + m[p.id].con; });
  return m;
}
const slots = d => [...POS, ...(d.mode === 'dh' ? ['DH'] : d.mode === '10' ? ['EH'] : [])];
function tidy(d) {
  const ok = slots(d), pos = {}; ok.forEach(k => { if (d.pos?.[k] && D.players[d.pos[k]]) pos[k] = d.pos[k]; });
  const bat = Object.entries(pos).filter(([k]) => !(d.mode === 'dh' && k === 'P')).map(([, v]) => v);
  return { mode: d.mode || '9', sp: d.sp || '', memo: d.memo || '', pos, order: [...(d.order || []).filter(x => bat.includes(x)), ...bat.filter(x => !(d.order || []).includes(x))] };
}
function auto(gid, d) {
  const R = ratings(), av = going(gid).filter(p => !['부상', '휴식'].includes(D.staff[p.id]?.st));
  const pit = recent(US).pit, sp = av.find(p => p.id === d.sp) || av.filter(p => p.pos?.includes('P')).sort((a, z) => (pit.find(x => x.name === z.name)?.outs || 0) - (pit.find(x => x.name === a.name)?.outs || 0))[0] || av[0];
  if (av.length < 9) return null;
  const ps = av.filter(p => p !== sp), ks = slots(d).filter(k => k !== 'P'), M = 1 << ks.length;
  const fit = (p, k) => k === 'DH' || k === 'EH' ? 0 : (i => i < 0 ? -1.2 : -.05 * Math.min(i, 3))((p.pos || []).filter(x => x !== 'P').indexOf(k));
  let best = Array(M).fill(-1e9); best[0] = 0; const back = [];
  ps.forEach(p => { const nx = best.slice(), bk = {}; for (let m = 0; m < M; m++) if (best[m] > -1e8) ks.forEach((k, j) => { if (m >> j & 1) return; const w = m | 1 << j, v = best[m] + R[p.id].s + fit(p, k); if (v > nx[w]) { nx[w] = v; bk[w] = j; } }); best = nx; back.push(bk); });
  const pos = { P: sp.id }; let m = M - 1;
  for (let i = ps.length - 1; i >= 0; i--) if (back[i][m] != null) { const j = back[i][m]; pos[ks[j]] = ps[i].id; m ^= 1 << j; }
  let b = Object.entries(pos).filter(([k]) => !(d.mode === 'dh' && k === 'P')).map(([, v]) => v).sort((a, z) => R[z].s - R[a].s);
  const take = f => { const x = b.slice().sort((a, z) => R[z][f] - R[a][f])[0]; b = b.filter(y => y !== x); return x; };
  const one = take('obp'), four = take('slg'), order = [one, b[0], b[1], four, ...b.slice(2)];
  return { ...d, sp: sp.id, pos, order };
}
// 참석했지만 선발이 아니었던 경기가 연속 몇 번인지 (해당 경기 이전까지)
function benched(pid, before) {
  let n = 0;
  for (const g of games().filter(g => !g.ex && D.lineups[g.id] && g.d < before).reverse()) { if (vote(g.id, pid)?.v !== 'yes') continue; if (Object.values(D.lineups[g.id].pos).includes(pid)) break; n++; }
  return n;
}
function attend(pid) { const g = games().filter(g => !g.ex && D.lineups[g.id] && g.d <= today()), y = g.filter(x => vote(x.id, pid)?.v === 'yes'); return { y: y.length, s: y.filter(x => Object.values(D.lineups[x.id].pos).includes(pid)).length }; }

/* ---------- 공통 조각 ---------- */
const cur = () => { const g = games(); return D.games[S.gid] ? { id: S.gid, ...D.games[S.gid] } : g.find(x => x.d >= today()) || g[g.length - 1]; };
const gname = x => `${md(x.d)}(${dow(x.d)}) ${x.t} ${x.opp}${x.ex ? ' · 예시' : x.us != null && x.us !== '' ? ` · ${x.us}:${x.them}` : x.d < today() ? ' · 결과 입력 전' : ''}`;
const strip = (g, always) => { const a = games(), up = a.filter(x => x.d >= today()), past = a.filter(x => x.d < today()).reverse(); return (always || a.length > 1) && h`<select class="pk" id="pk" data-go="pick" aria-label="경기 선택">${[...up, ...past].map(x => h`<option value="${x.id}" ${x.id === g.id ? 'selected' : ''}>${gname(x)}</option>`)}</select>`; };
// 작은 메뉴. m이면 좁은 화면에서만 나오고, 넓은 화면은 둘 다 펼친다
const seg = (k, items, m) => h`<div class="seg ${m ? 'segm' : ''}" role="group" aria-label="보기 선택">${items.map(([v, t]) => h`<button data-a="seg" data-v="${v}" data-p="${k}" aria-pressed="${S.seg[k] === v}">${t}</button>`)}</div>`;
const ticket = g => { const n = Math.round((new Date(g.d + 'T00:00') - new Date(today() + 'T00:00')) / 864e5); return h`<section class="tick"><div class="d"><b class="big">${md(g.d)}</b><span>${dow(g.d)}요일 ${g.t}</span></div><div class="i"><b class="big">vs ${g.opp}</b><span>${[g.league, g.place].filter(Boolean).join(' · ') || '장소 미정'}</span><em>${g.us != null && g.us !== '' ? `${g.us} : ${g.them} ${+g.us > +g.them ? '승' : +g.us < +g.them ? '패' : '무'}` : n > 0 ? `${n}일 남음` : n === 0 ? '오늘 경기' : '결과 입력 전'}</em>${g.ex && h`<span>화면을 써보기 위한 예시 경기예요.</span>`}</div></section>`; };
/* ---------- 투표 기간 ---------- */
// 경기가 있는 주의 월요일 0시부터 수요일 밤까지 받는다. 월~수요일 경기는 그 전주로 당긴다. va, vz는 그 경기만 따로 정한 시작일과 마감일
// 기간, 답이 남은 사람, 밀린 돈은 알림을 보내는 서버와 같은 계산(notify.js)을 쓴다
const { plus, autoWin, resting, ans, full } = Notify, win = g => Notify.win(g, today());
const wd = d => `${md(d)}(${dow(d)})`, span = w => w.a === w.z ? wd(w.a) : `${wd(w.a)}~${wd(w.z)}`;
// 투표 기간이 같은 경기들(대개 같은 주말). 하루 두 경기여도 하나를 놓치지 않게 함께 보여 준다
const week = g => { const w = win(g); return w.st === 'past' ? [g] : games().filter(x => x.id === g.id || !x.ex && !g.ex && x.d >= today() && (x.d === g.d || win(x).a === w.a && win(x).z === w.z)); };
const winSay = w => ({ pre: `${wd(w.a)}에 열려요`, on: w.z === today() ? '오늘 밤에 마감해요' : `${wd(w.z)} 밤까지 받아요`, end: '마감됐어요', past: '지난 경기예요' })[w.st];
// 정해진 기간이 이미 지난 뒤에 잡힌 경기는 바로 열고 경기 전날까지 받는다
const lateWin = n => { if (n.d >= today() && !n.va && !n.vz && autoWin(n.d)[1] < today()) { n.va = today(); n.vz = n.d > today() ? plus(n.d, -1) : n.d; } return n; };
/* ---------- 회원 구분: 일반, 학생, 휴면 ---------- */
// 휴면은 시작한 달(rest)과 지난 휴면 기간(log: '2026-12~2027-03')으로 적는다. 돌아온 뒤에도 쉬던 달의 회비를 미납으로 세지 않기 위해서다.
// 팀원 화면의 미응답에서도 빼야 해서 휴면은 players에, 학생(stu)은 운영진만 읽는 staff에 둔다
const ym0 = () => today().slice(0, 7);
const KIND = ['일반', '학생', '면제', '휴면'], kindOf = p => p.rest ? '휴면' : D.staff[p.id]?.free ? '면제' : D.staff[p.id]?.stu ? '학생' : '일반';
// 학생은 정하는 메뉴(vKind)에서만 보이고, 명단과 회비에서는 일반으로 보인다
const kindShow = p => kindOf(p) === '학생' ? '일반' : kindOf(p);
// 면제 회원은 새 달을 열 때 면제로 적어 둔다. 나중에 구분을 바꿔도 지난달은 그대로다
const stamp = () => Object.fromEntries(players().filter(p => D.staff[p.id]?.free).map(p => [p.id, 'x']));
const restLast = (a, ym) => [...a.filter(p => !resting(p, ym)), ...a.filter(p => resting(p, ym))];
// 그 해 타자나 투수로 기록지에 이름이 오른 경기 수(몰수 경기 제외)
const plays = y => keep('plays|' + y, () => { const m = {}; list('box').forEach(x => { const t = x.teams.find(z => same(z.name, US)); if (t && !x.forfeit && yr(x.d, x.div) === y) new Set([...rows(t.bat, XB), ...rows(t.pit, XP)].map(r => r.name)).forEach(n => m[n] = (m[n] || 0) + 1); }); return m; });
const kindSeg = p => h`<div class="seg kd" role="group" aria-label="${p.name} 회원 구분">${KIND.map(k => h`<button data-a="pkind" data-v="${k}" data-p="${p.id}" aria-pressed="${kindOf(p) === k}">${k}</button>`)}</div>`;
// 휴면 회원은 답했을 때만 센다
const tally = g => { const c = { yes: [], no: [], maybe: [], none: [] }; players().forEach(p => { const v = vote(g.id, p.id)?.v; if (v || !resting(p, g.d.slice(0, 7))) c[v || 'none'].push(p); }); return c; };
const counts = c => h`<div class="cnt">${[['yes', '참석'], ['no', '불참'], ['maybe', '미정'], ['none', '미응답']].map(([k, t]) => h`<div><b class="big">${c[k].length}</b>${t}</div>`)}</div>`;
const grass = new Raw('<svg viewBox="0 0 100 90" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="90" fill="#2c7a45"/><path d="M50 84L-14 24Q50 -30 114 24Z" fill="#35904f"/><path d="M50 84L14 50Q50 14 86 50Z" fill="#c08a55"/><path d="M50 76L28 55L50 34L72 55Z" fill="#35904f"/><circle cx="50" cy="56" r="5" fill="#c08a55"/><circle cx="50" cy="80" r="7" fill="#c08a55"/><path d="M50 80L-14 20M50 80L114 20" stroke="#fff" stroke-width=".6" fill="none"/><g fill="#fff"><path d="M48.500 34l1.500-1.500 1.500 1.500-1.500 1.500zM26.500 55l1.500-1.500 1.500 1.500-1.500 1.500zM70.500 55l1.500-1.500 1.500 1.500-1.500 1.500z"/></g></svg>');
const field = (d, ro) => h`<div class="field ${ro ? 'ro' : ''}">${grass}${slots(d).map(k => { const p = d.pos[k], odd = p && !['DH', 'EH'].includes(k) && !(D.players[p]?.pos || []).includes(k); return h`<button class="pin ${p ? '' : 'emp'} ${!ro && odd ? 'odd' : ''} ${!ro && p && S.sel === p ? 'sel' : ''} ${ro && p && p === ME.p ? 'me' : ''}" style="left:${XY[k][0]}%;top:${XY[k][1]}%" ${ro ? new Raw('tabindex="-1"') : h`data-a="slot" data-v="${k}" data-drop="${k}" ${p ? h`data-drag="${p}"` : ''}`}>${p ? pn(p) : '비어 있음'}<small>${KP[k]}${!ro && odd ? ' · 기록 없음' : ''}</small></button>`; })}</div>`;
const posOf = (d, p) => Object.keys(d.pos).find(k => d.pos[k] === p);
// 내 타순과 자리. 선발이 아니면 대기
const myPos = (d, p) => { const i = d.order.indexOf(p), k = posOf(d, p); return i >= 0 ? `나는 ${i + 1}번 타자 · ${KP[k]}` : k ? `나는 ${KP[k]}` : '나는 대기 선수예요'; };
// 공개했거나 짜 둔 라인업에서 참석이 아닌 선수: [자리, 선수, 답]. 지난 경기는 보지 않는다
const absent = g => { const d = D.lineups[g.id] || D.drafts[g.id]; return !d || g.d < today() || g.us != null && g.us !== '' ? [] : Object.entries(d.pos).filter(([, p]) => p && vote(g.id, p)?.v !== 'yes').map(([k, p]) => [k, p, { no: '불참', maybe: '미정' }[vote(g.id, p)?.v] || '미응답']); };
const nogame = staff => h`<div class="emp0">등록된 경기가 없어요.${staff ? ' 아래에서 경기를 추가하면 그 주 월요일에 팀원 투표가 열려요.' : ' 운영진이 경기를 올리면 여기서 투표할 수 있어요.'}</div>`;

// 투표가 열려 있지 않을 때 단추 대신 보여 준다
const shut = (w, v) => h`<div class="cardx"><h3>${w.st === 'pre' ? `투표는 ${winSay(w)}` : '투표가 마감됐어요'}</h3><p class="sub">${w.st === 'pre' ? `${span(w)} 사이에 답해 주세요.` : '바뀐 일이 있으면 감독에게 바로 알려 주세요.'}</p>${(v || w.st === 'end') && h`<p>내 답: <b>${VT[v?.v] || '없음'}</b></p>`}</div>`;

/* ---------- 모임·기타 투표 ---------- */
// polls 문서 하나에 질문과 모든 답이 들어 있다. a: { 선수: { v: 참석 답, c: [고른 보기], m: 한마디, at, by } }
// 참석 묻기(att)와 보기 고르기(o)를 따로 켜고 끌 수 있어서, 종류(k)는 처음 채워 주는 값과 말투만 다르다
const PKD = {
  meal: { n: '회식·모임', t: '회식', att: 1, when: 1, q: '어디가 좋으세요?', ph: ['예: 고깃집', '예: 횟집'] },
  train: { n: '훈련', t: '훈련', att: 1, when: 1, pick: 1, q: '어느 훈련장이 좋으세요?', ph: ['예: 남양주 실내연습장', '예: 구리 야구장'] },
  league: { n: '리그', t: '리그 참가', att: 1, pick: 1, mu: 1, q: '어느 리그에 나갈 수 있나요?', ph: ['예: 에코킹리그', '예: 에코리그'] },
  gear: { n: '용품·시안', t: '', att: 0, pick: 1, q: '어떤 게 좋으세요?', ph: ['예: 1번 시안', '예: 2번 시안'] },
  etc: { n: '기타', t: '', att: 0, pick: 1, when: 1, q: '', ph: ['보기 1', '보기 2'] }
};
const pword = x => x.k === 'league' ? { yes: '참가', no: '불참', maybe: '미정' } : VT, pkn = x => PKD[x.k]?.n || '투표';
const polls = () => keep('polls', () => list('polls').map(x => ({ t: '투표', z: '', ...x, o: x.o || [], a: x.a || {} })));
const pend = x => !!x.end || x.z < today(), pollsOn = () => polls().filter(x => !pend(x)).sort((a, b) => a.z.localeCompare(b.z) || (a.at || 0) - (b.at || 0)), pollsEnd = () => polls().filter(pend).sort((a, b) => b.z.localeCompare(a.z) || (b.at || 0) - (a.at || 0));
// 휴면 회원은 답할 수 있지만, 답하지 않아도 남은 사람으로 세지 않는다
const ptally = x => { const P = players(), c = { yes: [], no: [], maybe: [], left: [] }; P.forEach(p => { const a = ans(x, p.id); if (a.v) c[a.v].push(p); if (!full(x, p.id) && (a.v || a.c.length || !resting(p, ym0()))) c.left.push(p); }); return { ...c, o: x.o.map(o => ({ ...o, who: P.filter(p => ans(x, p.id).c.includes(o.i)) })) }; };
const ptop = t => { const m = Math.max(0, ...t.o.map(o => o.who.length)); return m ? t.o.filter(o => o.who.length === m) : []; };
const pwhen = x => [x.d && wd(x.d) + (x.tm ? ' ' + x.tm : ''), x.pl, x.cost > 0 && `1인 약 ${won(x.cost)}`].filter(Boolean).join(' · ');
const pdue = x => pend(x) ? '마감했어요' : x.z === today() ? '오늘 밤에 마감해요' : `${wd(x.z)} 밤까지`;
const psay = (x, a) => [a.v && pword(x)[a.v], ...x.o.filter(o => a.c.includes(o.i)).map(o => o.t)].filter(Boolean).join(', ');
// 내가 아직 답하지 않은 경기와 투표
const todo = p => !p || !D.players[p] || resting(D.players[p], ym0()) ? 0 : games().filter(g => !g.ex && (g.us == null || g.us === '') && win(g).st === 'on' && !vote(g.id, p)).length + pollsOn().filter(x => !full(x, p)).length;
const fold = (id, t, body, on) => h`<details id="${id}" data-keep ${S.open[id] ?? !!on ? 'open' : ''}><summary class="sub">${t}</summary>${body}</details>`;
// 답하는 칸. 팀원은 자기 답을, 운영진은 대신 답할 때 쓴다
function pask(x, p, t) {
  const a = ans(x, p), W = pword(x), n = Math.max(1, ...t.o.map(o => o.who.length));
  return h`${x.att && h`<div class="vote sm">${Object.entries(W).map(([k, w]) => h`<button data-a="pvote" data-v="${k}|${x.id}" data-p="${p}" data-y="${k}" aria-pressed="${a.v === k}" ${p ? '' : 'disabled'}>${w}</button>`)}</div>`}
  ${x.o.length > 0 && a.v !== 'no' && h`<div class="opts"><p><b>${x.q || '하나를 골라 주세요'}</b>${x.mu && h` <small>여러 개 고를 수 있어요</small>`}</p>${t.o.map(o => h`<button data-a="ppick" data-v="${o.i}|${x.id}" data-p="${p}" aria-pressed="${a.c.includes(o.i)}" ${p ? '' : 'disabled'}><i style="width:${Math.round(o.who.length / n * 100)}%"></i><span>${o.t}</span><small>${o.who.length}명</small></button>`)}</div>`}`;
}
const pres = (x, t) => { const n = Math.max(1, ...t.o.map(o => o.who.length)); return x.o.length > 0 && h`<div class="opts ro">${x.q && h`<p><b>${x.q}</b></p>`}${t.o.map(o => h`<div class="${ptop(t).includes(o) ? 'top' : ''}"><i style="width:${Math.round(o.who.length / n * 100)}%"></i><span>${o.t}</span><small>${o.who.length}명</small></div>`)}</div>`; };
// 누가 어떻게 답했는지
function pnames(x, t) {
  const W = pword(x), nm = p => { const m = ans(x, p.id).m; return p.name + (m ? `(${m})` : ''); }, line = (k, a) => a.length > 0 && h`<p><b>${k}</b>${a.map(nm).join(', ')}</p>`;
  return h`<div class="names">${x.att && ['yes', 'maybe', 'no'].map(k => line(W[k], t[k]))}${t.o.map(o => line(o.t, o.who))}${line(pend(x) ? '답 없음' : '답이 남은 사람', t.left)}</div>`;
}
const phead = x => h`<div class="plh"><p><span class="kt">${pkn(x)}</span><small>${pdue(x)}</small></p><h3>${x.t}</h3>${pwhen(x) && h`<p class="sub">${pwhen(x)}</p>`}${x.m && h`<p class="memo">${x.m}</p>`}</div>`;
// 팀원 화면의 투표 하나. 다 답하면 한 줄로 접힌다
function pcard(x, me) {
  const t = ptally(x), a = ans(x, me), ok = me && full(x, me), on = !pend(x), id = 'pm_' + x.id;
  if (S.pv !== x.id && (ok || !on)) return h`<button class="pl1" data-a="popen" data-v="${x.id}" id="pl_${x.id}"><span><b>${x.t}</b><small>${[pkn(x), x.d && wd(x.d) + (x.tm ? ' ' + x.tm : '')].filter(Boolean).join(' · ')}</small></span><span><b>${on || psay(x, a) ? psay(x, a) || '답 없음' : '답 없음'}</b><small>${on ? '바꾸기' : '결과 보기'}</small></span></button>`;
  return h`<section class="pl ${on && !ok ? 'need' : ''}" id="pl_${x.id}">${phead(x)}${on ? pask(x, me, t) : pres(x, t)}
  ${on && (a.v || a.c.length > 0) && h`<label>한마디<div class="row"><input class="grow" id="${id}" data-f="${id}" value="${S.f[id] ?? a.m}" maxlength="60" placeholder="예: 1시간 늦어요"><button data-a="pmemo" data-v="${x.id}" data-p="${me}">저장</button></div></label>`}
  ${!on && me && h`<p class="sub">내 답: ${psay(x, a) || '없음'}</p>`}${fold('pn_' + x.id, [x.att && `${pword(x).yes} ${t.yes.length}명`, `${on ? '답이 남은 사람' : '답 없음'} ${t.left.length}명`].filter(Boolean).join(' · '), pnames(x, t))}${(ok || !on) && h`<button data-a="popen" data-v="">접기</button>`}</section>`;
}
// 운영진 화면의 투표 하나
function pstaff(x) {
  const t = ptally(x), W = pword(x), on = !pend(x), bill = D.dues[x.bill], sel = S.pp.startsWith(x.id + '|') ? S.pp.split('|')[1] : '';
  const sum1 = [x.att && `${W.yes} ${t.yes.length}명`, ptop(t).length > 0 && `1위 ${ptop(t).map(o => o.t).join(', ')}`, `답 안 한 사람 ${t.left.length}명`].filter(Boolean).join(' · ');
  if (S.pv !== x.id) return h`<button class="pl1" data-a="popen" data-v="${x.id}" id="pl_${x.id}"><span><b>${x.t}</b><small>${pkn(x)} · ${pdue(x)}</small></span><span><small>${sum1}</small></span></button>`;
  return h`<section class="pl" id="pl_${x.id}">${phead(x)}${x.att && h`<div class="cnt">${[['yes', W.yes], ['no', W.no], ['maybe', W.maybe], ['left', '답 남음']].map(([k, w]) => h`<div><b class="big">${t[k].length}</b>${w}</div>`)}</div>`}${pres(x, t)}
  <div class="row"><button class="${on ? 'pri' : ''}" data-a="msg" data-v="pask" data-p="${x.id}" ${on ? '' : 'disabled'}>투표 요청 문구</button>${on && nbtn('poll:' + x.id)}<button class="${on ? '' : 'pri'}" data-a="msg" data-v="pres" data-p="${x.id}">결과 문구</button></div>
  ${fold('pn_' + x.id, '누가 어떻게 답했나', pnames(x, t))}
  ${fold('pd_' + x.id, '대신 답하기', h`<div class="stk" style="padding-top:8px"><p class="sub">카톡이나 말로 들은 답을 넣을 때 써요. 이름을 누르고 답을 고르세요.</p><div class="vg">${restLast(players(), ym0()).map(p => { const a = ans(x, p.id), z = !psay(x, a) && resting(p, ym0()); return h`<button class="${a.v || (a.c.length ? 'yes' : z ? 'zz' : '')} ${sel === p.id ? 'sel' : ''}" data-a="pwho" data-v="${x.id}|${p.id}">${p.name}<small>${psay(x, a) || (z ? '휴면' : '-')}</small></button>`; })}</div>${sel && h`<div class="cardx"><h3>${pn(sel)} 님의 답</h3>${pask(x, sel, t)}${psay(x, ans(x, sel)) && h`<button data-a="pnone" data-v="${x.id}" data-p="${sel}">답 지우기</button>`}</div>`}</div>`)}
  <div class="row"><button data-a="pstop" data-v="${x.id}">${on ? '지금 마감' : '다시 열기'}</button><button data-a="pform" data-v="${x.id}">고치기</button>${x.att && t.yes.length > 0 && h`<button data-a="pbill" data-v="${x.id}">${bill ? '걷을 돈 보기' : S.arm === 'b' + x.id ? `한 번 더 누르면 ${t.yes.length}명에게 만들어요` : '걷을 돈 만들기'}</button>`}<button data-a="pdel" data-v="${x.id}">${S.arm === 'x' + x.id ? '한 번 더 누르면 답까지 삭제' : '삭제'}</button><button data-a="popen" data-v="">접기</button></div></section>`;
}
function pollForm() {
  const id = S.form.slice(5), o = id ? polls().find(x => x.id === id) : null, k = S.f.p_k ?? o?.k ?? 'meal', K = PKD[k], v = (n, z = '') => S.f['p_' + n] ?? o?.[n] ?? z, att = S.f.p_att ?? (o ? !!o.att : !!K.att), pick = S.f.p_pick ?? (o ? o.o.length > 0 : !!K.pick), mu = S.f.p_mu ?? (o ? !!o.mu : !!K.mu), when = K.when || o?.d || o?.pl;
  const I = (n, t, type = 'text', z = '', x = '', more = '') => h`<label class="${x}">${t}<input id="p_${n}" data-f="p_${n}" type="${type}" value="${v(n, z)}" ${new Raw(more)}></label>`, tg = (n, on, t) => h`<button data-a="ptog" data-v="${n}" data-p="${on ? '' : '1'}" aria-pressed="${on}">${on ? '✓ ' : ''}${t}</button>`;
  return h`<div class="cardx pf"><h3>${o ? '투표 고치기' : '새 투표'}</h3>${!o && h`<div class="seg kd" role="group" aria-label="투표 종류">${Object.entries(PKD).map(([y, z]) => h`<button data-a="pkind2" data-v="${y}" aria-pressed="${y === k}">${z.n}</button>`)}</div>`}
  <div class="f2">${I('t', '제목', 'text', K.t, 'full', 'maxlength="40" placeholder="예: 1월 회식"')}${when && [I('d', '날짜 (정해졌으면)', 'date'), I('tm', '시간', 'time'), I('pl', '장소', 'text', '', '', 'maxlength="40"')]}${att && I('cost', k === 'league' ? '1인 리그비' : '1인 예상 비용', 'number', '', '', 'inputmode="numeric" placeholder="없으면 비워 두세요"')}${I('m', '안내', 'text', '', 'full', 'maxlength="200" placeholder="함께 알릴 내용 (선택)"')}</div>
  <div class="row">${tg('att', att, k === 'league' ? '참가 여부 묻기' : '참석 여부 묻기')}${tg('pick', pick, '보기 고르기')}</div>
  ${pick && h`<label>질문<input id="p_q" data-f="p_q" value="${v('q', K.q)}" maxlength="40"></label><div class="po">${S.po.map((x, i) => h`<div class="row"><input class="grow" id="po_${x.i}" data-f="po_${x.i}" value="${S.f['po_' + x.i] ?? x.t}" maxlength="40" aria-label="보기 ${i + 1}" placeholder="${K.ph[i] || `보기 ${i + 1}`}"><button data-a="pless" data-v="${x.i}" data-p="${id}" aria-label="보기 ${i + 1} 빼기">빼기</button></div>`)}</div><div class="row"><button data-a="pmore">+ 보기 추가</button>${tg('mu', mu, '여러 개 고르기')}</div>`}
  ${I('z', '투표 마감일', 'date', plus(today(), 4))}<p class="sub">마감일 밤 12시까지 답할 수 있어요. 누가 무엇을 골랐는지 팀원에게 보여요.</p>
  <div class="row sp"><button data-a="form" data-v="">취소</button><button class="pri" data-a="pollsave" data-v="${id}">${o ? '저장' : '투표 올리기'}</button></div></div>`;
}
const pdeny = () => deny.polls && h`<p class="warn">투표 권한 규칙이 아직 게시되지 않았어요. 감독이 Firebase에서 새 규칙을 게시하면 쓸 수 있어요.</p>`;
function vPolls() {
  const on = pollsOn(), end = pollsEnd(), form = S.form.startsWith('poll:');
  return h`<div class="row sp"><h2 class="grow">모임·기타 투표 ${on.length}개</h2>${!form && !deny.polls && h`<button class="${on.length ? '' : 'pri'}" data-a="pform" data-v="">+ 투표 만들기</button>`}</div>${pdeny()}${form && pollForm()}${on.map(pstaff)}${!on.length && !form && !deny.polls && h`<div class="emp0">지금 받고 있는 투표가 없어요. 회식, 훈련, 리그 참가처럼 경기 말고 물어볼 것이 있을 때 만드세요.</div>`}${end.length > 0 && fold('pend', `끝난 투표 ${end.length}개`, h`<div class="stk" style="padding-top:8px">${end.slice(0, 20).map(pstaff)}</div>`, end.some(x => x.id === S.pv))}`;
}
// 팀원 첫 화면에 경기 투표와 함께 나오는 부분
function pteam(me) {
  const on = pollsOn(), end = pollsEnd(), left = me ? on.filter(x => !full(x, me)).length : 0;
  return [on.length > 0 && h`<div class="stk"><div class="row sp"><h2>모임·기타 투표 ${on.length}개</h2>${me && h`<b class="${left ? 'warn' : 'good'}">${left ? `${left}개 답이 남았어요` : '모두 답했어요'}</b>`}</div>${on.slice().sort((a, b) => full(a, me) - full(b, me)).map(x => pcard(x, me))}</div>`, end.length > 0 && fold('pend', `끝난 모임·기타 투표 ${end.length}개`, h`<div class="stk" style="padding-top:8px">${end.slice(0, 10).map(x => pcard(x, me))}</div>`, end.some(x => x.id === S.pv))];
}

/* ---------- 휴대폰 알림 ---------- */
// 켜는 일은 push.js, 보내는 일은 서버(api/notify.js)가 한다. 자동으로 보낼지는 base/notify에 있다
const howOn = () => { const s = Push.st(); return s === 'kakao' ? h`<p>카카오톡 안에서는 휴대폰 알림을 켤 수 없어요. ${Push.ios ? '사파리' : '크롬 같은 브라우저'}로 열어 한 번 더 로그인한 뒤 <b>알림 켜기</b>를 눌러 주세요.</p><button class="pri" data-a="nout">다른 브라우저로 열기</button>`
  : s === 'home' ? h`<p>아이폰은 앱을 홈 화면에 추가해야 알림을 켤 수 있어요.</p><ol><li>브라우저의 <b>공유</b> 단추를 눌러요</li><li><b>홈 화면에 추가</b>를 골라요</li><li>홈 화면의 <b>러버덕스</b>를 열어 로그인하고 <b>알림 켜기</b>를 눌러요</li></ol>`
  : s === 'deny' ? h`<p>이 기기에서 러버덕스 알림이 막혀 있어요. 휴대폰 설정이나 브라우저의 사이트 설정에서 알림을 <b>허용</b>으로 바꾼 뒤 다시 열어 주세요.</p>` : h`<p>이 브라우저에서는 알림을 켤 수 없어요. ${Push.ios ? '아이폰은 iOS 16.4 이상이어야 해요.' : '크롬이나 삼성 인터넷으로 열어 주세요.'}</p>`; };
const nhid = () => { try { return !!localStorage.getItem('rd_ntf'); } catch { return false; } };
// 팀원 첫 화면과 승인을 기다리는 화면의 맨 위. 켰거나 닫았으면 나오지 않고, 종 모양에서 언제든 켤 수 있다
const nbar = (say = '투표, 회비, 경기 소식을 휴대폰으로 알려 드려요') => (ME.p || ME.role === 'wait') && ['off', 'kakao', 'home'].includes(Push.st()) && !nhid() && h`<section class="ntf"><div class="top"><b>${say}</b><button class="pri" data-a="non" ${S.nw ? 'disabled' : ''}>${S.nw ? '켜는 중' : '알림 켜기'}</button><button class="x" data-a="nx" aria-label="닫기">✕</button></div>${S.nh && howOn()}</section>`;
// 마이 맨 아래에는 지금 상태와 설정으로 가는 단추만 둔다
const nmine = () => { const s = Push.st(); return ME.p && s ? h`<button class="pl1" style="margin-top:24px;max-width:560px" data-a="tab" data-v="ntf"><span><b>휴대폰 알림</b><small>${s === 'on' ? '이 기기에서 켜져 있어요' : '이 기기에서 꺼져 있어요'}</small></span><span>설정</span></button>` : ''; };
// 내가 받는 종류와 켠 사람은 서버에만 있다
async function nload() { const one = (o, f) => Push.call(o).then(f, e => f({ err: e.message })); await Promise.all([one({ do: 'me' }, x => S.np = x), isStaff() && one({ do: 'who' }, x => S.nt = x)]); paint(true); }
// 그 일을 한 자리에 두는 단추. 누르면 받는 사람과 글을 채운 쓰기 칸이 열리고, 거기서 고쳐서 보낸다
const nbtn = (src, label = '알림 쓰기') => h`<button data-a="nopen" data-v="${src}">${label}</button>`;
const ntime = x => { const d = new Date(x.at); return `${md(Notify.kst(x.at))} ${p2(d.getHours())}:${p2(d.getMinutes())}`; }, nlast = src => { const x = (S.nt?.sent || []).find(y => y.k === 'note' && (y.src || '') === src); return x ? `${ntime(x)}에 ${x.to.length}명에게 보냈어요.` : ''; };
// 경기를 고치거나 지운 바로 그 자리에서 알릴지 묻는다
const nask = () => S.ask && isStaff() && (m => h`<div class="alarm ask"><p>팀원에게 알릴까요?</p><b>${m.t}</b><span>${m.b}</span><div class="row"><button class="pri" data-a="nasky">알림 쓰기</button><button data-a="calimg">한 장 일정표</button><button data-a="naskn">안 보내기</button></div></div>`)(Notify.gameTpl(S.ask));

/* 알림 메뉴(위쪽 종 모양). 팀원은 내 알림만, 운영진은 아래에 보내는 규칙도 나온다 */
function vSet() {
  if (!S.np) { S.np = { wait: 1 }; setTimeout(nload); } const s = Push.st(), n = S.np, R = isStaff() ? Notify.rules(D.base.notify) : n.rules, ok = (s === 'on' || n.n > 0) && !n.wait && !n.err, at = Notify.hsay;
  const one = (k, t, say) => h`<div class="ntr"><div><b>${t}</b><small>${say.filter(Boolean).join(', ') || '운영진이 직접 보낼 때'}</small></div>${ok && h`<button class="swt" role="switch" data-a="npref" data-v="${k}" aria-checked="${!!n[k]}" aria-label="${t} 알림"><i></i></button>`}</div>`;
  return h`<div class="nset"><section class="stk"><h2>내 알림</h2>${!ME.p ? h`<p class="warn">선수단과 연결되면 알림을 켤 수 있어요. 운영진에게 이름 연결을 부탁해 주세요.</p>` : h`<div>
  <div class="ntr"><div><b>이 기기</b><small>${{ on: '켜져 있어요', off: '꺼져 있어요', deny: '막혀 있어요', '': '확인하는 중이에요' }[s] || '여기서는 켤 수 없어요'}</small></div>${s === 'on' ? h`<button data-a="ntest" ${S.nw ? 'disabled' : ''}>시험 알림</button><button data-a="noff">${S.arm === 'noff' ? '한 번 더 누르면 꺼져요' : '끄기'}</button>` : s === 'off' && h`<button class="pri" data-a="non" ${S.nw ? 'disabled' : ''}>${S.nw ? '켜는 중' : '알림 켜기'}</button>`}</div>
  ${!['on', 'off', ''].includes(s) && h`<div class="cardx ntf" style="border:0;margin:10px 0">${howOn()}</div>`}
  ${R && h`${one('vote', '투표', [R.oh && `열린 날 ${at(R.oh)}`, R.vote && `${Notify.WHEN[R.vote].replace('만', '')} ${at(R.vh)}`])}${one('game', '경기', [R.eh && `경기 전날 ${at(R.eh)}`, '라인업'])}${one('due', '회비', [R.due && R.dk && `매달 ${R.due}일 ${at(R.dh)}`])}`}</div>
  ${n.err && h`<p class="warn">알림 서버에 연결하지 못했어요. (${n.err})</p>`}<p class="sub">이미 답한 투표나 낸 돈은 알리지 않아요. 일정 변경이나 공지처럼 운영진이 직접 쓴 글은 늘 와요.</p>`}</section>${isStaff() && vRules(R)}</div>`;
}
/* 운영진: 자동으로 보내는 알림의 때와 문구, 직접 보내는 알림 */
const nrule = () => Notify.rules(D.base.notify), ntpl = k => nrule().msg[k] || Notify.TPL[k], nctx = src => Notify.context(D, today(), src);
const KA = { open: '투표가 열린 날', vote: '투표 마감 전', eve: '경기 전날', due: '회비', join: '가입 승인' }, KN = { open: '투표 열림', vote: '투표 답 없음', eve: '경기 전날', due: '안 낸 돈', join: '가입 승인', note: '직접 보낸 알림' };
// 미리보기에 채울 보기. 실제로 받을 사람이 있으면 그 사람의 내용을 쓴다
function nsample(k) {
  const g = games().find(x => Notify.plays(x) && x.d >= today()), me = D.players[ME.p]?.name || '홍길동', opp = g ? g.opp : '상대 팀';
  return { 이름: me, 투표: `${g ? `${md(g.d)}(${dow(g.d)})` : '1/17(일)'} ${opp}전`, 마감: k === 'open' ? (z => `${md(z)}(${dow(z)}) 밤 마감`)(g ? win(g).z : '2027-01-13') : '내일 밤 마감', 안내: '1/23(토) 19:00', 경기: k === 'line' ? `${g ? `${md(g.d)}(${dow(g.d)})` : '1/17(일)'} ${opp}전` : `${g?.t || '10:00'} ${opp}전 · ${g?.place || '구장'} · 2번 타자 · 포수`, '내 자리': '2번 타자 · 포수', '낼 돈': `${+ym0().slice(5)}월 회비 20,000원`, 합계: '20,000원' };
}
const nfocus = ['nt', 'nb'];
// 제목과 내용을 적는 칸. 자동 문구와 직접 보내는 글이 함께 쓴다
const nkey = () => S.form.startsWith('tpl:') ? S.form.slice(4) : S.no?.key || 'free';
const nfirst = () => S.form.startsWith('tpl:') ? { v: Object.fromEntries(Object.entries(nsample(nkey())).filter(([k]) => Notify.TOK[nkey()].includes(k))) } : nwho().find(x => S.no.ids.includes(x.p.id)) || { v: nsample(nkey()) };
const npre = () => { const m = Notify.build({ t: S.f.nt || '', b: S.f.nb || '' }, nfirst().v, '', ''), bad = [...new Set([...Notify.wrong(nkey(), S.f.nt), ...Notify.wrong(nkey(), S.f.nb)])]; return h`<small>${nfirst().p ? `${nfirst().p.name} 님에게 이렇게 떠요` : '이렇게 떠요'}</small><b>${m.title}</b><span>${m.body}</span>${bad.length > 0 && h`<em class="warn">이 알림에서는 ${bad.map(x => `{${x}}`).join(', ')} 칸을 채울 수 없어요.</em>`}`; };
const nedit = () => h`<label>제목<input id="nt" data-f="nt" maxlength="${Notify.TMAX}" value="${S.f.nt ?? ''}"></label><label>내용<textarea id="nb" data-f="nb" maxlength="${Notify.BMAX}">${S.f.nb ?? ''}</textarea></label>
  <div class="ntk"><small>누르면 글에 들어가고, 보낼 때 사람마다 알맞게 채워져요</small><div class="poss">${Notify.TOK[nkey()].map(x => h`<button data-a="ntok" data-v="${x}">{${x}}</button>`)}</div></div><div class="npv" id="npv" aria-label="미리보기">${npre()}</div>`;

// 직접 보내는 알림 하나를 정하는 칸. S.no: { src, key, ids 받는 사람, plan 예약인지, d, h, id 고치는 예약 }
const nwho = () => (nctx(S.no.src)?.who || []).sort((a, b) => a.p.name.localeCompare(b.p.name, 'ko')), ngoing = id => Object.values(D.votes).filter(v => v.g === id && v.v === 'yes').map(v => v.p);
const nfor = src => { const [k, id] = src.split(':'); return !k ? '자유롭게 쓰기' : k === 'vote' ? '투표 재촉' : k === 'due' ? (Notify.KIND[id] ? (id === 'e' ? '기타 낼 돈' : Notify.KIND[id]) : /^\d{4}-\d\d$/.test(id) ? `${+id.slice(5)}월 회비` : D.dues[id]?.title || '낼 돈') : k === 'line' ? `라인업 · ${D.games[id] ? `${md(D.games[id].d)} ${D.games[id].opp}전` : '지운 경기'}` : `새 투표 · ${D.polls[id]?.t || '지운 투표'}`; };
function nwrite(t) {
  const o = S.no, W = nwho(), on = new Set(t.on || []), pf = Notify.prefOf(o.src), gets = p => on.has(p) && (!pf || (t[pf] || []).includes(p)), sel = W.filter(x => o.ids.includes(x.p.id)), go = sel.filter(x => gets(x.p.id)).length, late = o.d === today() ? Notify.HOURS.filter(x => x > new Date().getHours()) : Notify.HOURS;
  return h`<div class="cardx nw"><div class="row sp"><h3>${nfor(o.src)}${o.id ? ' · 예약 고치기' : ''}</h3><button data-a="nclose">닫기</button></div>
  <div><p><b>1. 받는 사람</b> ${sel.length}명 <span class="sub">${t.wait ? '' : `(알림을 켠 ${go}명에게 가요)`}</span></p><div class="poss" role="group" aria-label="받는 사람">${W.map(x => h`<button data-a="npick" data-v="${x.p.id}" aria-pressed="${o.ids.includes(x.p.id)}">${x.p.name}${t.wait || gets(x.p.id) ? '' : h` <small>꺼짐</small>`}</button>`)}</div>${W.length > 1 && h`<div class="row nsel"><button data-a="nall" data-v="all" ${sel.length === W.length ? 'disabled' : ''}>모두 고르기</button>${!o.src && games().filter(g => Notify.plays(g) && g.d >= today() && ngoing(g.id).length).slice(0, 3).map(g => h`<button data-a="nall" data-v="${g.id}">${md(g.d)} ${g.opp}전 참석자만</button>`)}<button data-a="nall" data-v="" ${sel.length ? '' : 'disabled'}>모두 빼기</button></div>`}${!W.length && h`<p class="sub">지금은 받을 사람이 없어요.</p>`}</div>
  <p><b>2. 문구</b></p>${nedit()}
  <div><p><b>3. 보낼 때</b></p><div class="seg" role="group" aria-label="보낼 때"><button data-a="nwhen" data-v="" aria-pressed="${!o.plan}">지금</button><button data-a="nwhen" data-v="1" aria-pressed="${!!o.plan}">예약</button></div>${o.plan && h`<div class="row pks"><input type="date" id="nd" data-go="nd" aria-label="보낼 날" min="${today()}" value="${o.d}"><select class="pk" id="nh" data-go="nh" aria-label="보낼 시각">${late.map(x => h`<option value="${x}" ${x === o.h ? 'selected' : ''}>${Notify.hsay(x)}</option>`)}</select></div><p class="sub">${late.length ? '고른 시각부터 한 시간 안에 나가요.' : '오늘은 보낼 수 있는 시각이 지났어요. 다른 날을 골라 주세요.'}${o.src.startsWith('due') ? ' 그사이 돈을 낸 사람은 빠져요.' : /^(vote|poll)/.test(o.src) ? ' 그사이 답한 사람은 빠져요.' : ''}</p>`}</div>
  <div class="row sp">${o.src ? h`<button data-a="nkeep">다음에도 이 문구로</button>` : h`<span></span>`}<button class="pri" data-a="nsend" ${sel.length && !S.nw && !t.wait && (o.plan ? late.length : go) ? '' : 'disabled'}>${S.nw || t.wait ? '잠시만요' : o.plan ? (o.id ? '예약 고치기' : '예약하기') : S.arm === 'nsend' ? '한 번 더 누르면 보내요' : `${go}명에게 보내기`}</button></div></div>`;
}
function vRules(R) {
  const t = S.nt && (S.nt.on || S.nt.err) ? S.nt : { wait: 1 }, on = new Set(t.on || []), P = players(), act = P.filter(p => !resting(p, ym0())), no = act.filter(p => !on.has(p.id)), T = today(), W = owes();
  const sel = (k, name, opts, v) => h`<select class="pk" data-go="nset" data-p="${k}" id="ns_${k}" aria-label="${name}">${opts.map(([x, y]) => h`<option value="${x}" ${String(x) === String(v) ? 'selected' : ''}>${y}</option>`)}</select>`, hours = Notify.HOURS.map(x => [x, Notify.hsay(x)]), none = [0, '안 보냄'];
  // 자동 알림 하나: 누구에게, 언제, 무슨 문구로
  const auto = (k, s, x, extra) => { const ex = Notify.build(ntpl(k), nsample(k), '', ''), ed = S.form === 'tpl:' + k; return h`<div class="nr"><b>${KA[k]}</b><small>${s}</small>${extra}${x && h`<div class="row pks">${x}</div>`}${ed ? h`<div class="cardx nw"><h3>${KA[k]} 알림 문구</h3>${nedit()}<div class="row sp"><button data-a="nclose">닫기</button><span class="row"><button data-a="nreset" data-v="${k}">처음 문구로</button><button class="pri" data-a="ntsave" data-v="${k}">저장</button></span></div></div>` : h`<div class="nq"><div><b>${ex.title}</b><span>${ex.body}</span></div><button data-a="ntpl" data-v="${k}">문구 고치기</button></div>`}</div>`; };
  const L = games().filter(g => Notify.plays(g) && g.d >= T && D.lineups[g.id]), O = pollsOn(), owe = k => Notify.onlyDue(W, k).length, pre = (src, name, n) => h`<button data-a="nopen" data-v="${src}" ${n === 0 ? 'disabled' : ''}>${name}${n != null && h` <small>${n}명</small>`}</button>`;
  const offs = p => [['vote', '투표'], ['game', '경기'], ['due', '회비']].filter(([k]) => t[k] && !t[k].includes(p.id)).map(x => x[1]).join('·'), plans = t.plans || [], open = S.form === 'note' && S.no;
  return h`<section class="stk"><h2>자동으로 보내는 알림</h2><p class="sub">때가 되면 알아서 나가요. 때와 문구를 바꾸면 팀 전체에 적용돼요.</p><div>
  ${auto('open', '아직 답하지 않은 사람에게', sel('oh', '투표 열림 알림 시각', [...hours, none], R.oh))}
  ${auto('vote', '아직 답하지 않은 사람에게. 모임·기타 투표도 함께', [sel('vote', '투표 마감 알림을 보낼 날', ['12', '1', '2', ''].map(x => [x, Notify.WHEN[x]]), R.vote), R.vote && sel('vh', '투표 마감 알림 시각', hours, R.vh)])}
  ${auto('eve', '참석하는 사람에게', sel('eh', '경기 전날 알림 시각', [...hours, none], R.eh))}
  ${auto('due', '아래에서 고른 돈을 안 낸 사람에게', [sel('due', '회비 알림을 보낼 날', [...Array.from({ length: 28 }, (_, i) => [i + 1, `매달 ${i + 1}일`]), none], R.due), R.due > 0 && sel('dh', '회비 알림 시각', hours, R.dh)], R.due > 0 && h`<div class="poss" role="group" aria-label="자동으로 알릴 돈">${['m', 'l', 'f', 'e'].filter(k => k !== 'e' || bills().some(d => d.kind === '기타') || R.dk.includes('e')).map(k => h`<button data-a="ndk" data-v="${k}" aria-pressed="${R.dk.includes(k)}">${Notify.KIND[k]}</button>`)}</div>${!R.dk && h`<small>하나도 고르지 않아서 보내지 않아요.</small>`}`)}
  ${auto('join', '승인하는 바로 그때 본인에게. 늘 켜져 있어요.')}</div></section>
  <section class="stk" id="nhand"><h2>직접 보내는 알림</h2><p class="sub">보낼 때마다 받는 사람, 문구, 때를 하나씩 정해요. 무엇을 보낼지 고르면 아래에 글이 채워져요.</p>
  <div class="poss npre">${pre('', '자유롭게 쓰기')}${pre('due:m', '회비', owe('m'))}${pre('due:l', '리그비', owe('l'))}${pre('due:f', '벌금', owe('f'))}${owe('e') > 0 && pre('due:e', '기타 낼 돈', owe('e'))}${pre('vote', '투표 재촉', Notify.unanswered(D, T).length)}${L.map(g => pre('line:' + g.id, `라인업 ${md(g.d)} ${g.opp}`))}${O.map(x => pre('poll:' + x.id, `새 투표 ${x.t}`, Notify.left(x, D, T).length))}</div>
  ${open && nwrite(t)}
  ${plans.length > 0 && h`<h3>예약한 알림 ${plans.length}개</h3><div class="chk uo">${plans.map(x => h`<div><span><b>${x.t || x.b}</b><small>${md(x.d)}(${dow(x.d)}) ${Notify.hsay(x.h)} · ${nfor(x.src)} · ${x.ids.length}명${x.d < T ? ' · 보내지 못했어요' : ''}</small></span><button data-a="nplan" data-v="${x.id}">고치기</button><button data-a="nunplan" data-v="${x.id}">${S.arm === 'u' + x.id ? '한 번 더 누르면 취소' : '취소'}</button></div>`)}</div>`}</section>
  <section class="stk"><h2>알림을 켠 사람 ${t.wait || t.err ? '' : act.length - no.length + '명'}</h2>${t.err ? h`<p class="warn">불러오지 못했어요. (${t.err})</p>` : t.wait ? h`<p class="sub">불러오는 중이에요.</p>` : h`${on.size > 0 && h`<p>${P.filter(p => on.has(p.id)).map(p => p.name + (offs(p) ? `(${offs(p)} 안 받음)` : '')).join(', ')}</p>`}${no.length > 0 && h`<p class="sub"><b>아직 안 켠 사람</b> ${no.map(p => p.name).join(', ')}</p>`}<div class="row"><button data-a="msg" data-v="ntf">알림 켜기 안내 문구</button></div>`}</section>
  ${t.sent?.length > 0 && h`<section class="stk"><h2>최근에 보낸 알림</h2><div class="chk uo">${t.sent.slice(0, 10).map(x => h`<div><span><b>${x.t || KN[x.k] || '알림'}</b><small>${ntime(x)} · ${x.to.length}명 · ${x.auto ? '자동' : x.plan ? '예약' : '직접 보냄'}${x.off.length ? ` · 못 받은 ${x.off.length}명` : ''}</small></span></div>`)}</div></section>`}`;
}

/* ---------- 팀원: 경기 ---------- */
function vTeamGame() {
  const g = cur(), [pOn, pEnd] = pteam(ME.p); if (!g) return h`<div class="stk">${nbar()}${pOn}${nogame()}${pEnd}</div>`;
  const W = week(g), c = tally(g), w = win(g), d = D.lineups[g.id], me = ME.p, left = W.filter(x => win(x).st === 'on' && !vote(x.id, me)).length, pre = w.st === 'pre' && !(c.yes.length + c.no.length + c.maybe.length);
  // 경기 하나: 경기 정보, 내 답, 한마디. 여러 경기면 그대로 이어서 나온다
  const card = x => { const v = me && vote(x.id, me), k = win(x), n = tally(x), L = D.lineups[x.id], id = 'vm_' + x.id; return h`<div class="stk vc">${ticket(x)}${me && L && h`<button class="mypos" data-a="seg" data-v="2" data-p="team"><span>라인업이 나왔어요</span><b>${myPos(L, me)}</b></button>`}
  ${k.st === 'on' ? h`<div class="vote">${Object.entries(VT).map(([y, t]) => h`<button data-a="vote" data-v="${y}|${x.id}" data-p="${me}" data-y="${y}" aria-pressed="${v?.v === y}" ${me ? '' : 'disabled'}>${t}</button>`)}</div>` : k.st !== 'past' && shut(k, v)}
  ${v && k.st !== 'past' && h`<label>한마디 (늦참, 조퇴 등)<div class="row"><input class="grow" id="${id}" data-f="${id}" value="${S.f[id] ?? v.m ?? ''}" maxlength="60" placeholder="예: 30분 늦어요"><button data-a="vmemo" data-v="${x.id}" data-p="${me}">저장</button></div></label>`}
  ${W.length > 1 && k.st !== 'pre' && h`<p class="sub">참석 ${n.yes.length}명 · 불참 ${n.no.length}명 · 미정 ${n.maybe.length}명 · 미응답 ${n.none.length}명</p>`}</div>`; };
  return h`${nbar()}${strip(g)}${seg('team', [['1', pollsOn().length ? '투표' : '참석 투표'], ['2', '라인업']], 1)}<div class="two" data-on="${S.seg.team}"><div class="g2 p1"><div class="stk">${!me && w.st !== 'past' && h`<p class="warn">선수단과 연결되지 않았어요. 운영진에게 이름 연결을 부탁해 주세요.</p>`}${w.st !== 'on' && pOn}
  ${W.length > 1 ? h`<div class="row sp"><h2>${W.every(x => x.d === g.d) ? `${md(g.d)}(${dow(g.d)})` : '이번'} ${W.length}경기</h2>${me && w.st === 'on' && h`<b class="${left ? 'warn' : 'good'}">${left ? `${left}경기 답이 남았어요` : '모두 답했어요'}</b>`}</div>` : me && w.st === 'on' && h`<p class="sub">${pn(me)} 님의 답 · ${winSay(w)}</p>`}
  ${W.map(card)}${w.st === 'on' && pOn}${pEnd}</div>${pre ? h`<div class="stk"></div>` : h`<div class="stk"><h2>${W.length > 1 ? `${g.t} ${g.opp}전 ` : '지금까지 '}${c.yes.length}명 참석</h2>${counts(c)}<div class="names">${[['yes', '참석'], ['maybe', '미정'], ['no', '불참'], ['none', '미응답']].map(([k, t]) => c[k].length > 0 && h`<p><b>${t}</b>${c[k].map(p => p.name + (vote(g.id, p.id)?.m ? `(${vote(g.id, p.id).m})` : '')).join(', ')}</p>`)}</div></div>`}</div>
  <div class="stk p2"><h2>라인업</h2>${d ? h`${me && h`<p class="mine"><b>${myPos(d, me)}</b></p>`}${absent(g).length > 0 && h`<p class="warn">${absent(g).map(([k, p, v]) => `${KP[k]} ${pn(p)} ${v}`).join(', ')}. 바뀔 수 있어요.</p>`}<div class="g2 lu">${field(d, 1)}<div class="stk"><div class="ord">${d.order.map((p, i) => h`<div class="${p === me ? 'me' : ''}"><b class="n big">${i + 1}</b><span>${pn(p)}<small>${KP[posOf(d, p)]}</small></span></div>`)}</div>${d.memo && h`<div class="cardx"><h3>작전 메모</h3><p class="memo">${d.memo}</p></div>`}</div></div>` : h`<div class="emp0">아직 확정된 라인업이 없어요.</div>`}</div></div>`;
}

/* ---------- 운영진: 경기 ---------- */
function gameForm(g) {
  const v = (k, z) => S.f['g_' + k] ?? g?.[k] ?? z ?? '';
  const I = (k, t, type = 'text', z, x = '') => h`<label class="${x}">${t}<input id="g_${k}" data-f="g_${k}" type="${type}" value="${v(k, z)}"></label>`;
  return h`<div class="cardx"><h3>${g ? '경기 정보 고치기' : '새 경기'}</h3><div class="f2">${I('d', '날짜', 'date', '')}${I('t', '시작 시간', 'time', '14:00')}${I('opp', '상대 팀')}${I('league', '리그')}${I('place', '구장', 'text', '', 'full')}${g && [I('us', '우리 점수', 'number'), I('them', '상대 점수', 'number')]}${g && g.d >= today() && [I('va', '투표 시작일', 'date', win(g).a), I('vz', '투표 마감일', 'date', win(g).z)]}</div>${!g && h`<p class="sub">팀원 투표는 경기가 있는 주 월요일부터 수요일까지 자동으로 열려요.</p>`}<div class="row sp"><button data-a="form" data-v="">취소</button><button class="pri" data-a="gsave" data-v="${g?.id || ''}">${g ? '저장' : '경기 추가'}</button></div>${g && (isHead() || !D.lineups[g.id]) && h`<button data-a="gdel" data-v="${g.id}">${S.arm === g.id ? '한 번 더 누르면 투표와 라인업까지 삭제돼요' : '이 경기 삭제'}</button>`}</div>`;
}
function vGame() {
  const g = cur(), add = S.form === 'new' ? gameForm() : h`<div class="row bt3">${g && S.form !== g.id && h`<button data-a="form" data-v="${g.id}">경기 정보 고치기</button>`}<button data-a="form" data-v="new">+ 경기 추가</button><button data-a="paste">일정표 붙여 넣기</button><button data-a="pnew">+ 모임·기타 투표</button></div>`;
  const prow = pollsOn().map(x => { const t = ptally(x); return h`<div><i>${t.left.length}</i><span><b>${x.t}</b><small>${[pkn(x), x.att && `${pword(x).yes} ${t.yes.length}명`, `답 안 한 사람 ${t.left.length}명`, pdue(x)].filter(Boolean).join(' · ')}</small></span><button data-a="pgo" data-v="${x.id}">보기</button></div>`; });
  if (!g) return h`<div class="stk">${nask()}${nogame(1)}<div class="chk">${prow}${schedRow()}</div>${add}</div>`;
  const c = tally(g), w = win(g), pub = D.lineups[g.id], done = g.us != null && g.us !== '', bx = list('box').some(b => b.d === g.d && b.teams.some(t => same(t.name, g.opp)) && b.teams.some(t => same(t.name, US)));
  const ask = Object.values(D.members).filter(m => !m.ok).length, step = (ok, t, s, b, all) => h`<div class="${ok ? 'ok' : ''}"><i>${ok ? '✓' : ''}</i><span><b>${t}</b><small>${s}</small></span>${(all || isHead()) && b}</div>`;
  const out = absent(g), twin = week(g).filter(x => x.id !== g.id), can = isHead();
  const alarm = out.length > 0 && h`<div class="alarm"><p>${pub ? '공개한 라인업을 고쳐야 해요' : '짜 둔 라인업을 고쳐야 해요'}</p><b>${out.slice(0, 3).map(([k, p, v]) => `${KP[k]} ${pn(p)} ${v}`).join(', ')}${out.length > 3 ? ` 외 ${out.length - 3}명` : ''}</b>${can ? h`<button data-a="tab" data-v="line">교체 선수 고르기</button>` : h`<p>감독에게 알려 주세요.</p>`}</div>`;
  return h`${nask()}${strip(g)}${seg('game', [['1', '할 일'], ['2', `참석 현황 ${c.yes.length}명`]], 1)}<div class="g2 two" data-on="${S.seg.game}"><div class="stk p1">${alarm}${ticket(g)}<div class="chk">${twin.map(x => h`<div><i>+</i><span><b>${md(x.d)}(${dow(x.d)}) ${x.t} ${x.opp}전도 있어요</b><small>참석 ${tally(x).yes.length}명, 미응답 ${tally(x).none.length}명</small></span><button data-a="pick" data-v="${x.id}">보기</button></div>`)}${ask > 0 && h`<div><i>${ask}</i><span><b class="warn">로그인 확인</b><small>${ask}명이 이름 확인을 기다려요</small></span><button data-a="tab" data-v="collect">확인하기</button></div>`}
  ${step(c.yes.length >= 9, '인원', `${w.st === 'pre' && !c.yes.length ? '' : `참석 ${c.yes.length}명, 미응답 ${c.none.length}명 · `}${{ pre: `투표 ${wd(w.a)} 시작`, on: `투표 ${wd(w.z)} 마감`, end: '투표 마감됨', past: '투표 끝' }[w.st]}`, h`<button data-a="msg" data-v="ask">투표 요청 문구</button>`, 1)}
  ${step(!!pub && !out.length, '라인업', out.length ? `참석이 아닌 선수 ${out.length}명이 들어 있어요` : pub ? '팀원에게 공개됨' : D.drafts[g.id] ? '초안 있음, 아직 비공개' : '아직 안 짬', h`<button data-a="tab" data-v="line">라인업 짜기</button>`)}
  ${step(g.gw, '게임원 등록', '앱과 별도로 직접 등록하고 체크만', h`<button data-a="gw" data-v="${g.id}" aria-pressed="${!!g.gw}">${g.gw ? '되돌리기' : '등록했어요'}</button>`, 1)}
  ${step(done && bx, '결과와 기록', bx ? `${g.us}:${g.them}, 박스스코어 입력됨` : done ? `${g.us}:${g.them}, 박스스코어는 월·수 아침에 들어와요` : '경기 뒤 월·수 아침에 자동으로 들어와요', h`<button data-a="paste">기록 넣기</button>`, 1)}
  ${prow}${schedRow()}</div>${S.form === g.id && gameForm(g)}${add}</div>
  <div class="stk p2"><h2>참석 현황</h2>${w.st !== 'past' && h`<div class="row sp"><p class="sub grow">팀원 투표 ${span(w)} · ${{ pre: '아직 안 열림', on: '받는 중', end: '마감됨' }[w.st]}</p>${w.st !== 'on' && h`<button data-a="vopen" data-v="${g.id}">${S.arm === 'v' + g.id ? '한 번 더 누르면 열려요' : w.st === 'pre' ? '지금 열기' : '다시 열기'}</button>`}</div>`}${counts(c)}<div class="vg">${restLast(players(), g.d.slice(0, 7)).map(p => { const v = vote(g.id, p.id), z = !v && resting(p, g.d.slice(0, 7)); return h`<button class="${v?.v || (z ? 'zz' : '')}" data-a="vcyc" data-p="${p.id}">${p.name}<small>${VT[v?.v] || (z ? '휴면' : '미응답')}</small></button>`; })}</div>${players().some(p => vote(g.id, p.id)?.m) && h`<p class="sub">${players().filter(p => vote(g.id, p.id)?.m).map(p => `${p.name}: ${vote(g.id, p.id).m}`).join(' / ')}</p>`}
  <div class="row sp"><p class="sub grow">누를 때마다 참석, 불참, 미정, 미응답 순으로 바뀌어요.</p><button data-a="tab" data-v="collect">붙여 넣어 한 번에</button></div></div></div>`;
}

/* ---------- 운영진: 라인업 보드 ---------- */
const draft = g => tidy(D.drafts[g.id] || D.lineups[g.id] || {});
function vLine() {
  const g = cur(); if (!g) return nogame(1);
  const d = draft(g), R = ratings(), on = Object.values(d.pos), yes = going(g.id), bench = yes.filter(p => !on.includes(p.id)), gone = on.filter(p => !yes.some(y => y.id === p)), pub = D.lineups[g.id];
  const live = pub && JSON.stringify([pub.pos, pub.order, pub.memo, pub.mode].map(x => x && typeof x === 'object' && !Array.isArray(x) ? Object.entries(x).sort() : x)) === JSON.stringify([d.pos, d.order, d.memo, d.mode].map(x => x && typeof x === 'object' && !Array.isArray(x) ? Object.entries(x).sort() : x));
  const need = slots(d).length, info = p => { const r = R[p]?.r; return r ? `출루율 ${f3(r.obp)} · 인플레이 ${pc(r.con)} · ${r.PA}타석` : '기록 없음'; };
  return h`<div class="ctl"><label>경기${strip(g, 1)}</label><label>선발투수<select id="sp" data-a2="sp"><option value="">자동으로 고르기</option>${yes.map(p => h`<option value="${p.id}" ${d.sp === p.id ? 'selected' : ''}>${p.name}${p.pos?.includes('P') ? ' (투수 기록 있음)' : ''}</option>`)}</select></label>
  <label>타순 방식<select id="md" data-a2="mode">${[['9', '9명'], ['dh', '지명타자 (투수 타석 없음)'], ['10', '10번 타자까지']].map(([k, t]) => h`<option value="${k}" ${d.mode === k ? 'selected' : ''}>${t}</option>`)}</select></label>
  <div class="row"><button class="pri" data-a="auto" ${yes.length < need ? 'disabled' : ''}>초안 짜기</button><button data-a="clear">비우기</button>${yes.length < need ? h`<span class="warn">참석 ${yes.length}명, ${need}명이 필요해요</span>` : ''}</div></div>
  ${seg('line', [['1', `자리 배치 · 대기 ${bench.length}명`], ['2', '타순·공개']], 1)}<div class="lb" data-on="${S.seg.line}"><div class="stk la">${field(d)}${gone.length > 0 && h`<p class="warn">참석이 아닌데 들어가 있어요: ${gone.map(pn).join(', ')}</p>`}</div>
  <div class="stk lw"><h2>대기 ${bench.length}명</h2><div class="bench" data-drop="bench">${bench.length ? bench.map(p => { const n = benched(p.id, g.d), st = D.staff[p.id]?.st; return h`<button class="chip ${S.sel === p.id ? 'sel' : ''}" data-a="chip" data-v="${p.id}" data-drag="${p.id}">${p.name}<small>${(p.pos || []).map(k => KP[k].replace('수', '')).join('·') || '포지션 미입력'}</small>${n > 0 && h`<small class="w">${n > 1 ? `${n}경기 연속 대기` : '직전 경기 대기'}</small>`}${st && st !== '정상' && h`<small class="w">${st}</small>`}</button>`; }) : h`<span class="sub">참석한 팀원이 모두 들어갔어요.</span>`}</div>
  <p class="sub">끌어다 놓거나, 선수를 누른 뒤 자리를 누르세요. 바꾼 내용은 바로 저장돼요.</p></div>
  <div class="stk lo"><h2>타순</h2><div class="ord">${d.order.map((p, i) => h`<div><b class="n big">${i + 1}</b><span>${pn(p)} · ${KP[posOf(d, p)]}<small>${info(p)}</small></span><button data-a="up" data-v="${p}" aria-label="${pn(p)} 위로" ${i ? '' : 'disabled'}>▲</button><button data-a="dn" data-v="${p}" aria-label="${pn(p)} 아래로" ${i < d.order.length - 1 ? '' : 'disabled'}>▼</button></div>`)}${d.order.length === 0 && h`<div class="emp0">자리에 선수를 넣으면 타순이 생겨요.</div>`}</div></div>
  <div class="stk lm"><label>작전 메모 (공개하면 팀원에게도 보여요)<textarea id="lmemo" data-f="lmemo">${S.f.lmemo ?? d.memo}</textarea></label>${S.f.lmemo != null && S.f.lmemo !== d.memo && h`<button data-a="lmemo">메모 저장</button>`}
  <p class="${live ? 'good' : 'sub'}">${live ? '지금 보이는 라인업이 팀원에게 공개돼 있어요.' : pub ? '공개된 라인업과 달라요. 다시 공개해야 팀원에게 반영돼요.' : '아직 팀원에게 공개하지 않았어요.'}</p>
  <div class="row"><button class="pri grow" data-a="pub" ${on.length < need || live ? 'disabled' : ''}>확정하고 공개</button><button class="grow" data-a="msg" data-v="line" ${on.length < need ? 'disabled' : ''}>공지 문구</button></div>${live && g.d >= today() && h`<div class="row">${nbtn('line:' + g.id, '라인업 알림 쓰기')}</div><p class="sub">${nlast('line:' + g.id) || '참석자마다 자기 타순과 자리가 들어가요.'}</p>`}
  <details><summary class="sub">자동 초안 기준</summary><p class="sub">출루율과 사사구를 뺀 인플레이%를 더한 점수가 높은 선수를 뛰어 본 포지션에 배치해요. 타석이 적은 선수는 팀 평균 10타석을 섞어 과대평가를 줄여요. 1번은 출루율, 4번은 장타율이 가장 높은 선수예요. 선수단에서 부상이나 휴식으로 표시한 선수는 빼요.</p></details></div></div>`;
}

/* ---------- 기록 ---------- */
const BC = [['G', '경기', r => r.G], ['PA', '타석', r => r.PA], ['avg', '타율', r => f3(r.avg)], ['obp', '출루율', r => f3(r.obp)], ['slg', '장타율', r => f3(r.slg)], ['ops', 'OPS', r => f3(r.ops)], ['H', '안타', r => r.H], ['D', '2루타', r => r.D], ['T', '3루타', r => r.T], ['HR', '홈런', r => r.HR], ['RBI', '타점', r => r.RBI], ['R', '득점', r => r.R], ['SB', '도루', r => r.SB], ['BB', '볼넷', r => r.BB], ['HBP', '사구', r => r.HBP], ['K', '삼진', r => r.K]];
const PC = [['G', '경기', r => r.G], ['W', '승', r => r.W], ['L', '패', r => r.L], ['outs', '이닝', r => ip(r.outs)], ['era', '방어율', r => r.outs ? r.era.toFixed(2) : '-'], ['whip', 'WHIP', r => r.outs ? r.whip.toFixed(2) : '-'], ['K', '삼진', r => r.K], ['BB', '볼넷', r => r.BB], ['HBP', '사구', r => r.HBP], ['H', '피안타', r => r.H], ['R', '실점', r => r.R], ['ER', '자책', r => r.ER]];
const BS = { G: 'b', H: 'b', D: 'b', T: 'b', HR: 'b', RBI: 'b', R: 'b', SB: 'c', BB: 'c', HBP: 'c', K: 'c' }, PS = { G: 'b', W: 'b', L: 'b', HBP: 'b', R: 'b', ER: 'b' };
const csel = (k, items) => h`<div class="seg cs" role="group" aria-label="기록 묶음">${items.map(([v, t]) => h`<button data-a="cset" data-v="${v}" data-p="${k}" aria-pressed="${S[k] === v}">${t}</button>`)}</div>`;
// 표 정렬: 항목을 누르면 내림차순, 한 번 더 누르면 오름차순(순위와 이름은 오름차순부터). 값이 없는 줄은 늘 맨 아래
const byCol = ([k, d]) => (x, y) => { const a = x[k], b = y[k]; if (k === 'name') return d * String(a).localeCompare(String(b), 'ko'); const p = Number.isFinite(a), q = Number.isFinite(b); return p && q ? (a - b) * d : q - p; };
const hd = (p, k, t, cls = '') => { const [c, d] = S.so[p], on = c === k; return h`<th class="${cls}" aria-sort="${on ? d < 0 ? 'descending' : 'ascending' : 'none'}"><button data-a="sort" data-v="${k}" data-p="${p}" aria-pressed="${on}">${t}${on && h`<i>${d < 0 ? '▼' : '▲'}</i>`}</button></th>`; };
function batTable(T, tags) {
  const all = T.bat.slice().sort((x, y) => (tags ? x.few - y.few : 0) || byCol(S.so.bat)(x, y) || y.PA - x.PA), me = D.players[ME.p]?.name, few = all.filter(r => r.few), a = S.low || few.length === all.length ? all : all.filter(r => !r.few || !tags && S.view === 'team' && r.name === me);
  return h`${csel('cs', [['a', '타율·OPS'], ['b', '안타·타점'], ['c', '도루·사사구']])}<div class="scroll" tabindex="0"><table class="cx ${S.cs}"><thead><tr>${hd('bat', 'name', '선수', 'name')}${tags && h`<th class="tg">대응</th>`}${BC.map(([c, t]) => hd('bat', c, t, 's' + (BS[c] || 'a')))}</tr></thead><tbody>${a.map(r => h`<tr class="${!tags && S.view === 'team' && r.name === me ? 'me' : ''}"><td class="name">${r.name}<small>${r.no}</small></td>${tags && h`<td class="tg"><span class="tag ${tag(r)[1]}">${tag(r)[0]}</span></td>`}${BC.map(c => h`<td class="s${BS[c[0]] || 'a'}">${c[2](r)}</td>`)}</tr>`)}</tbody></table></div>${few.length > 0 && few.length < all.length && h`<button data-a="low">${S.low ? `타석 ${T.need}개 미만 접기` : `타석 ${T.need}개 미만 ${few.length}명도 보기`}</button>`}`;
}
const pitTable = T => T.pit.length > 0 && h`${csel('ps', [['a', '이닝·방어율'], ['b', '승패·실점']])}<div class="scroll" tabindex="0"><table class="cx ${S.ps}"><thead><tr>${hd('pit', 'name', '투수', 'name')}${PC.map(c => hd('pit', c[0], c[1], 's' + (PS[c[0]] || 'a')))}</tr></thead><tbody>${T.pit.slice().sort((x, y) => byCol(S.so.pit)(x, y) || y.outs - x.outs).map(r => h`<tr><td class="name">${r.name}<small>${r.no}</small></td>${PC.map(c => h`<td class="s${PS[c[0]] || 'a'}">${c[2](r)}</td>`)}</tr>`)}</tbody></table></div>`;
const kpis = T => h`<div class="kp"><div><b class="big">${T.w}승 ${T.l}패${T.dr ? ` ${T.dr}무` : ''}</b><span>전적</span></div><div><b class="big">${(T.rs / T.n || 0).toFixed(1)}</b><span>경기당 득점</span></div><div><b class="big">${(T.ra / T.n || 0).toFixed(1)}</b><span>경기당 실점</span></div><div><b class="big">${f3(sum(T.bat, r => r.H) / sum(T.bat, r => r.AB))}</b><span>팀 타율</span></div></div>`;
// 파이썬 수집 파일(앱에_넣을_기록.json)을 읽어 무엇이 새로운지 보여 준다
const peers = () => keep('peers', () => { try { return JSON.parse(D.base.peers?.json || '[]'); } catch { return []; } });
function vFile() {
  const m = S.file, busy = S.busy; if (!m) return h`<h2>수집 파일 넣기</h2><p class="sub">컴퓨터에서 모은 <b>앱에_넣을_기록.json</b>을 고르면 같은 조 팀의 작년과 올해 기록이 한 번에 들어가요.</p><input type="file" id="gofile" accept=".json,application/json" aria-label="수집 파일">`;
  const by = {}; m.sched.forEach(x => { const y = by[yr(x.d, x.div)] ||= [0, 0]; y[0]++; }); m.box.forEach(x => (by[yr(x.doc.d, x.doc.div)] ||= [0, 0])[1]++);
  return h`<h2>수집 파일 넣기</h2><div class="cardx"><h3>${md(m.made)}에 모은 기록</h3>${m.peers.map(p => h`<p><b>${p.league} ${p.div}</b> ${p.teams.length}팀</p>`)}${Object.keys(by).sort().reverse().map(y => h`<p>${y}년: 경기 결과 ${by[y][0]}개, 박스스코어 ${by[y][1]}경기</p>`)}<p class="${m.fresh.length || !m.box.length ? 'sub' : 'good'}">${m.box.length ? `박스스코어 중 ${m.fresh.length}경기가 새로 들어가거나 바뀌어요.` : '선수 기록은 없고 경기 결과만 들어 있어요.'}</p>${m.bad > 0 && h`<p class="warn">읽지 못한 박스스코어 ${m.bad}경기는 빠져요.</p>`}${plan(m.sched).map(p => h`<p class="${p.k === 'move' ? 'warn' : 'good'}">우리 경기 ${planSay(p)}</p>`)}<div class="row sp"><button data-a="fclear" ${busy ? 'disabled' : ''}>취소</button><button class="pri" data-a="fsave" ${busy ? 'disabled' : ''}>앱에 넣기</button></div></div>`;
}
// 일정표에서 우리 경기 가운데 앱의 경기 목록과 다른 것(boxscore.js의 planOurs, 서버도 같은 것을 쓴다). 지난 해 경기는 기록에만 쌓고 경기 목록에는 넣지 않는다
const plan = (sc, all = sc) => { const known = team(US).res; return planOurs(sc, all, { us: US, G: games().filter(g => !g.ex), today: today(), skip: g => inBase(US, g.d) || yr(g.d, g.div) < thisY() || g.us !== '' && known.some(r => r.d === g.d && same(r.opp, g.opp)) }); };
// 월·수 아침에 서버(api/schedule.js)가 게임원을 읽는다. 기록은 바로 들어가고, 아직 안 치른 우리 경기가 바뀌면 base/auto에 두어 확인하고 눌러야 들어간다
const fresh = () => { const old = new Set(sched().map(x => SK.map(k => x[k]).join('\t'))); return readRows(D.base.auto?.rows).filter(x => !old.has(SK.map(k => x[k]).join('\t'))); };
const goLog = () => keep('golog', () => { try { return JSON.parse(D.base.auto?.log || '[]'); } catch { return []; } });
// 자동으로 들어간 기록. 마지막으로 바뀐 날 것만 보여 주고, 게임원에서 고쳐진 기록은 어디가 바뀌었는지도 적는다
function goNews() {
  const a = goLog(), L = a.filter(x => x.at === a[0]?.at), add = L.filter(x => x.k === 'new'), fix = L.filter(x => x.k === 'fix'); if (!L.length) return '';
  return h`<details class="gol" ${S.gol ? 'open' : ''}><summary data-a="gol">${md(L[0].at)}에 ${[add.length && `새 기록 ${add.length}경기`, fix.length && `고쳐진 기록 ${fix.length}경기`].filter(Boolean).join(', ')}</summary>${[...fix, ...add].map(x => h`<p><b>${md(x.d)} ${x.t}</b>${x.k === 'fix' ? h`${x.diff.map(d => h`<small>${d}</small>`)}${x.more > 0 && h`<small>외 ${x.more}곳</small>`}` : h`<small>새로 들어옴</small>`}</p>`)}</details>`;
}
function schedRow() {
  const au = D.base.auto || {}, nw = fresh(), pl = plan(nw, readRows(au.rows)), at = [D.base.sched?.at, au.ok].filter(Boolean).sort().pop(), n = at ? Math.round((new Date(today() + 'T00:00') - new Date(at + 'T00:00')) / 864e5) : null, go = h`<button data-a="gorun" ${S.going ? 'disabled' : ''}>${S.going ? '읽는 중' : '지금 확인'}</button>`, busy = S.going && h`<small>게임원을 읽고 있어요. 1분쯤 걸려요.</small>`;
  if (pl.length) return h`<div><i>${pl.length}</i><span><b class="warn">게임원 일정이 바뀌었어요</b>${pl.map(p => h`<small>${planSay(p)}</small>`)}${pl.some(p => p.k === 'off') && h`<small>취소된 경기는 투표와 라인업이 함께 지워져서 자동으로 빼지 않아요. 경기 정보 고치기에서 지워 주세요.</small>`}</span><button data-a="sapply">${pl.every(p => p.k === 'off') ? '확인했어요' : '반영하기'}</button></div>`;
  const late = n == null || n > 7, fail = au.err && (!at || au.at >= at);
  return h`<div class="${late || fail ? '' : 'ok'}"><i>${late || fail ? '' : '✓'}</i><span><b>게임원 일정과 기록</b><small>${at ? `마지막 확인 ${md(at)}${n ? `, ${n}일 전` : ', 오늘'}` : '아직 확인한 적 없음'} · 월·수 아침 자동</small>${fail && h`<small class="warn">${md(au.at)} 확인 실패: ${au.err}</small>`}${busy}${goNews()}</span>${go}</div>`;
}
function preview() {
  const gs = S.parsed; if (!gs) return '';
  const sc = S.sched || [];
  if (!gs.length && !sc.length) return h`<p class="warn">박스스코어나 일정표를 찾지 못했어요. 게임원 페이지를 전체 선택(Ctrl+A)해서 복사했는지 확인해 주세요.</p>`;
  const ros = players().map(p => p.name);
  return h`<div class="stk">${gs.map((g, i) => { const us = g.teams.find(t => same(t.name, US)), nw = us ? us.bat.filter(b => !ros.includes(b.name)).map(b => b.name) : [], skip = g.teams.filter(t => inBase(t.name, g.d)), dup = D.box[g.id];
    return h`<div class="cardx"><div class="row sp"><h3>${g.teams[0].name} ${g.teams[0].r} : ${g.teams[1].r} ${g.teams[1].name}</h3><label style="flex:0 0 160px">날짜<input type="date" id="pd${i}" data-pd="${i}" value="${g.d}"></label></div><p class="sub">${yr(g.d, g.division)}년 ${g.league} · 타자 ${g.teams[0].bat.length}명 / ${g.teams[1].bat.length}명 · 투수 ${g.teams[0].pit.length}명 / ${g.teams[1].pit.length}명</p>
    ${g.teams.map(t => t.warn.length ? h`<p class="warn">${t.name}: ${t.warn.join(', ')}</p>` : t.bat.length ? h`<p class="good">${t.name}: 기록지 합계와 일치</p>` : '')}
    ${g.forfeit && h`<p class="warn">몰수 경기로 보여 타율과 방어율 계산에서 빼요.</p>`}${skip.length > 0 && h`<p class="sub">${skip.map(t => t.name).join(', ')}의 이 날짜 경기는 이미 합산돼 있어 다시 더하지 않아요.</p>`}${nw.length > 0 && h`<p class="warn">선수단에 없는 이름: ${nw.join(', ')}</p>`}${dup && h`<p class="warn">이미 저장된 경기예요. 저장하면 덮어써요.</p>`}</div>`; })}
    ${sc.length > 0 && h`<div class="cardx"><h3>일정표 ${sc.length}경기</h3>${plan(sc).map(p => h`<p class="${p.k === 'move' ? 'warn' : 'good'}">${p.k === 'add' ? '우리 경기 추가' : p.k === 'move' ? `우리 경기 날짜 변경 (${md(p.x.d)} → ${md(p.g.d)})` : '우리 경기 정보 채움'}: ${md(p.g.d)}(${dow(p.g.d)}) ${p.g.t} vs ${p.g.opp}</p>`)}<p class="sub">끝난 경기 ${sc.filter(x => x.as !== '' && x.bs !== '').length}개의 점수는 각 팀 전적에 들어가요. 연도는 요일로 맞췄어요: ${sc.map(x => x.d).sort()[0]} ~ ${sc.map(x => x.d).sort().pop()}</p>${S.f.py && sc.some(x => yr(x.d, x.div) !== S.f.py) && h`<p class="warn">${S.f.py}년과 요일이 맞지 않는 일정이 ${sc.filter(x => yr(x.d, x.div) !== S.f.py).length}개 있어요. 연도를 다시 골라 주세요.</p>`}${sc.bad?.length > 0 && h`<p class="warn">읽지 못한 줄 ${sc.bad.length}개: ${sc.bad.slice(0, 3).join(' / ')}</p>`}</div>`}
    <button class="pri" data-a="psave">${[gs.length && `박스스코어 ${gs.length}경기`, sc.length && `일정 ${sc.length}개`].filter(Boolean).join(', ')} 저장</button></div>`;
}
// 팀 단위 기록. 개인 기록이 있는 경기로 계산하고, 득점과 실점은 몰수·기권을 뺀 모든 경기로 센다
const tstat = T => { const b = k => sum(T.bat, r => r[k]), p = k => sum(T.pit, r => r[k]), pa = b('PA'), ab = b('AB'), hh = b('H'), obp = (hh + b('BB') + b('HBP')) / pa, slg = (hh + b('D') + 2 * b('T') + 3 * b('HR')) / ab, o = p('outs');
  return { rpg: T.rs / T.n, avg: hh / ab, obp, slg, ops: obp + slg, hr: pa ? b('HR') : NaN, sb: b('SB') / T.m, bbb: (b('BB') + b('HBP')) / pa, bk: b('K') / pa, rapg: T.ra / T.n, era: p('ER') * 21 / o, whip: (p('H') + p('BB')) * 3 / o, oba: p('H') / p('ab'), k7: p('K') * 21 / o, bb7: (p('BB') + p('HBP')) * 21 / o, err: T.err == null ? NaN : T.err / T.bn, sba: T.err == null ? NaN : T.sbA / T.bn }; };
const fx = n => x => Number.isFinite(x) ? x.toFixed(n) : '-';
// [항목, 이름, 표시, 낮을수록 좋은 항목]
const TS = [['타격', [['rpg', '경기당 득점', fx(1)], ['avg', '타율', f3], ['obp', '출루율', f3], ['slg', '장타율', f3], ['ops', 'OPS', f3], ['hr', '홈런', fx(0)], ['sb', '경기당 도루', fx(1)], ['bbb', '사사구 비율', pc], ['bk', '삼진 비율', pc, 1]]], ['투수·수비', [['rapg', '경기당 실점', fx(1), 1], ['era', '방어율', fx(2), 1], ['whip', 'WHIP', fx(2), 1], ['oba', '피안타율', f3, 1], ['k7', '7이닝당 삼진', fx(1)], ['bb7', '7이닝당 사사구', fx(1), 1], ['err', '경기당 실책', fx(1), 1], ['sba', '경기당 도루 허용', fx(1), 1]]]];
// 순위표 칸: [항목, 이름, 표시, 묶음, 넓은 화면에서만]
const RC = [['g', '경기', String, 'a'], ['w', '승', String, 'a'], ['l', '패', String, 'a'], ['dr', '무', String, 'a'], ['pts', '승점', String, 'a'], ['wp', '승률', x => x.toFixed(3), 'a', 1], ['gd', '득실차', x => (x > 0 ? '+' : '') + x, 'a', 1],
  ['rpg', '득점', fx(1), 'b'], ['avg', '타율', f3, 'b'], ['obp', '출루율', f3, 'b'], ['slg', '장타율', f3, 'b', 1], ['ops', 'OPS', f3, 'b'], ['sb', '도루', fx(1), 'b'], ['bbb', '사사구', pc, 'b', 1], ['bk', '삼진', pc, 'b', 1],
  ['rapg', '실점', fx(1), 'c'], ['era', '방어율', fx(2), 'c'], ['whip', 'WHIP', fx(2), 'c'], ['oba', '피안타율', f3, 'c', 1], ['k7', '삼진', fx(1), 'c'], ['bb7', '사사구', fx(1), 'c', 1], ['err', '실책', fx(1), 'c'], ['sba', '도루 허용', fx(1), 'c', 1]];
// 같은 조 순위. 게임원 팀랭킹처럼 승점(승 3, 무 1)으로 매기고, 승점이 같으면 같은 순위에 승률이 높은 팀을 먼저 보여 준다. 3위 결정전 같은 플레이오프는 넣지 않는다
const gkey = p => `${p.season}|${p.league}|${p.div}`;
const stand = p => keep('st|' + gkey(p), () => { const a = p.teams.map(n => { const T = team(n, { ys: [p.season], lg: p.league, div: p.div, reg: 1 }); return { name: n, T, g: T.res.length, w: T.w, l: T.l, dr: T.dr, pts: T.w * 3 + T.dr, wp: T.w / (T.w + T.l) || 0, gd: T.rs - T.ra, ...tstat(T) }; }); a.forEach(r => { r.rk = 1 + a.filter(x => x.pts > r.pts).length; }); return a; });
function rankTable(p) {
  const a = stand(p).slice().sort((x, y) => byCol(S.so.rank)(x, y) || x.rk - y.rk || y.wp - x.wp), rest = sched().filter(x => x.as === '' && p.league === lgOf(x.league) && p.div.split(', ').includes(x.div) && yr(x.d, x.div) === p.season && x.d >= today()).length, miss = a.filter(r => r.T.m < r.T.n);
  return h`<h2>${p.league} ${p.div}</h2><div class="scroll" tabindex="0"><table class="tx ${S.rs}"><thead><tr>${hd('rank', 'rk', '순위', 'rkc')}${hd('rank', 'name', '팀', 'name')}${RC.map(([k, t, , g, w]) => hd('rank', k, t, `s${g} ${w ? 'xw' : ''}`))}</tr></thead><tbody>${a.map(r => h`<tr class="${same(r.name, US) ? 'me' : ''}"><td class="rkc">${r.rk}</td><td class="name"><button data-a="tm" data-v="${gkey(p)}|${r.name}">${r.name}</button></td>${RC.map(([k, , f, g, w]) => h`<td class="s${g} ${w ? 'xw' : ''}">${f(r[k])}</td>`)}</tr>`)}</tbody></table></div>
  <p class="sub">${D.base.sched?.at ? `${md(D.base.sched.at)}까지 모은 결과` : '모은 결과'}로 계산했어요. ${S.rs === 'a' ? '승점은 승 3점, 무 1점이고 플레이오프는 넣지 않아요.' : S.rs === 'b' ? '득점과 도루는 경기당이에요.' : '실점과 실책은 경기당, 방어율과 삼진은 7이닝 기준이에요.'}${rest ? ` 남은 경기 ${rest}개.` : ''}${S.rs !== 'a' && miss.length > 0 ? ` 개인 기록이 빠진 경기가 있는 팀: ${miss.map(r => `${r.name} ${r.T.n - r.T.m}`).join(', ')}.` : ''}</p>`;
}
// 순위표에서 고른 팀의 자세한 기록 (그 시즌, 그 부문만)
function vTeam(p, r) {
  const a = stand(p), T = r.T, me = same(r.name, US), us = !me && a.find(x => same(x.name, US)), on = ['bat', 'pit', 'game'].includes(S.seg.tm) && T.has ? S.seg.tm : 'team'; S.seg.tm = on;
  const place = (k, low) => { const v = a.map(x => x[k]).filter(Number.isFinite); return Number.isFinite(r[k]) ? 1 + v.filter(x => low ? x < r[k] : x > r[k]).length + '위' : '-'; }, avg = k => { const v = a.map(x => x[k]).filter(Number.isFinite); return sum(v, x => x) / v.length; };
  return h`<div class="row sp"><button data-a="tm" data-v="">← 순위로</button>${!me && h`<button data-a="tmo" data-v="${r.name}">상대 분석 보기</button>`}</div><div><h2>${r.name}</h2><p class="sub">${p.season}년 ${p.league} ${p.div} · ${a.length}팀 중 ${r.rk}위 · 승점 ${r.pts}</p></div>${kpis(T)}${T.has && seg('tm', [['team', '팀 기록'], ['bat', '타자'], ['pit', '투수'], ['game', '경기']])}${T.m < T.n && h`<p class="sub">${T.n}경기 중 ${T.m}경기의 개인 기록으로 계산했어요.</p>`}${{
    team: () => T.has ? h`<div class="g2">${TS.map(([t, L]) => h`<div class="stk"><table class="ts tv"><thead><tr><th class="name">${t}</th><th>기록</th><th>조 순위</th><th>조 평균</th>${us && h`<th>우리</th>`}</tr></thead><tbody>${L.map(([k, n, f, low]) => h`<tr><td class="name">${n}</td><td><b>${f(r[k])}</b></td><td>${place(k, low)}</td><td>${f(avg(k))}</td>${us && h`<td>${f(us[k])}</td>`}</tr>`)}</tbody></table></div>`)}</div><p class="sub">조 순위는 좋은 쪽이 1위예요. 삼진 비율, 실점, 방어율처럼 낮을수록 좋은 항목은 낮은 팀이 1위예요.</p>` : h`<div class="emp0">이 팀의 개인 기록이 아직 없어요.</div>${byGame(T)}`,
    bat: () => batTable(T, !me), pit: () => h`${pitTable(T)}<p class="sub">방어율은 7이닝 기준이에요.</p>`, game: () => byGame(T)
  }[on]()}`;
}
// 상대 요약에 붙는 비교표: 고른 기간의 이 팀과 우리
const versus = (T, U) => h`<h2>팀 기록 비교</h2><div class="g2">${((x, y) => TS.map(([t, L]) => h`<table class="ts"><thead><tr><th class="name">${t}</th><th>${T.name}</th><th>러버덕스</th></tr></thead><tbody>${L.map(([k, n, f, low]) => { const w = Number.isFinite(x[k]) && Number.isFinite(y[k]) && f(x[k]) !== f(y[k]) ? (low ? x[k] < y[k] : x[k] > y[k]) ? 1 : 2 : 0; return h`<tr><td class="name">${n}</td><td>${w === 1 ? h`<b>${f(x[k])}</b>` : f(x[k])}</td><td>${w === 2 ? h`<b>${f(y[k])}</b>` : f(y[k])}</td></tr>`; })}</tbody></table>`))(tstat(T), tstat(U))}</div><p class="sub">러버덕스는 같은 기간의 모든 리그 기록이에요. 더 좋은 쪽이 굵은 글씨예요.</p>`;
// 기록 화면에서 고른 연도와 리그. 연도를 고르지 않았으면 기록이 있는 가장 최근 해
function recNow() {
  const ys = team(US).ys, y = S.ry === 'all' ? '' : ys.includes(S.ry) ? S.ry : ys[0] || '', Y = team(US, { ys: y ? [y] : null }), lg = Y.lgs.includes(S.rl) ? S.rl : '';
  return { ys, y, lgs: Y.lgs, lg, T: lg ? team(US, { ys: y ? [y] : null, lg }) : Y, title: `${y ? y + '년' : '전체 기간'} ${lg || (Y.lgs.length > 1 ? '모든 리그' : Y.lgs[0] || '')}`.trim() };
}
const era = T => { const o = sum(T.pit, r => r.outs); return o ? (sum(T.pit, r => r.ER) * 21 / o).toFixed(2) : '-'; }, tavg = T => f3(sum(T.bat, r => r.H) / sum(T.bat, r => r.AB)), wl = T => `${T.w}승 ${T.l}패${T.dr ? ` ${T.dr}무` : ''}`;
// 연도마다 한 줄, 리그가 둘 이상이면 리그별 줄을 아래에 붙인다
const sumRows = ys => ys.flatMap(y => { const Y = team(US, { ys: [y] }); return [{ y, lg: '', T: Y }, ...(Y.lgs.length > 1 ? Y.lgs.map(lg => ({ y, lg, T: team(US, { ys: [y], lg }) })) : [])]; });
function vRec() {
  const { ys, y, lgs, lg, T } = recNow(), staff = S.view === 'staff', items = [['rank', '순위'], ['sum', '요약'], ['bat', '타자'], ['pit', '투수'], ['res', '결과'], ...(staff ? [['in', '붙여 넣기']] : [])], on = items.some(x => x[0] === S.seg.rec) ? S.seg.rec : 'rank', none = h`<div class="emp0">아직 기록이 없어요.</div>`; S.seg.rec = on;
  const pick = on !== 'in' && ys.length > 0 && h`<div class="row pks"><select class="pk" id="ry" data-go="ry" aria-label="연도 선택">${ys.map(x => h`<option value="${x}" ${x === y ? 'selected' : ''}>${x}년</option>`)}${ys.length > 1 && h`<option value="all" ${y ? '' : 'selected'}>전체 기간</option>`}</select><select class="pk" id="rl" data-go="rl" aria-label="리그 선택">${lgs.length !== 1 && h`<option value="">모든 리그</option>`}${lgs.map(x => h`<option value="${x}" ${x === lg || lgs.length === 1 ? 'selected' : ''}>${x}</option>`)}</select></div>`;
  const left = T.left > 0 && h`<p class="warn">리그를 나누지 않고 합쳐 둔 ${T.left}경기는 빠졌어요. 그 경기의 박스스코어를 다시 붙여 넣으면 리그별로 나뉘어요.</p>`, xls = staff && T.has && h`<button data-a="msg" data-v="rxls">엑셀용 표</button>`, d1 = y ? md : yd;
  // 같은 조 결과를 모두 모은 부문은 직접 계산하고, 없는 리그만 게임원에서 옮겨 둔 순위표를 쓴다
  const grp = peers().filter(p => (!y || p.season === y) && (!lg || p.league === lg)), tm = on === 'rank' && S.tm && peers().find(p => S.tm.startsWith(gkey(p) + '|')), tr = tm && stand(tm).find(r => S.tm === `${gkey(tm)}|${r.name}`);
  if (tr) return h`${seg('rec', items)}<div class="stk">${vTeam(tm, tr)}</div>`;
  const ranks = list('base').filter(b => b.rank && !grp.some(p => p.league === lgOf(b.title)) && (!y || (b.year || yr(b.asof)) === y) && (!lg || lgOf(b.title) === lg));
  return h`${seg('rec', items)}${pick}<div class="stk">${{
    in: () => h`<div class="g2"><div class="stk">${vFile()}<h2>게임원 기록 붙여 넣기</h2><p class="sub">박스스코어나 일정표 페이지를 전체 복사해서 붙여 넣으세요. 여러 경기를 한 번에 넣어도 되고, 다른 팀 경기는 상대 팀 기록으로 쌓여요.</p><label>기록 연도<select id="py" data-f="py">${[['', '자동 (가장 가까운 해)'], ...[0, 1, 2, 3].map(i => String(+thisY() - i)).map((x, i) => [x, `${x}년${i === 1 ? ' (작년)' : i ? '' : ' (올해)'}`])].map(([k, t]) => h`<option value="${k}" ${(S.f.py || '') === k ? 'selected' : ''}>${t}</option>`)}</select></label><p class="sub">게임원 박스스코어에는 연도가 없어요. 지난 시즌 기록을 넣을 때는 연도를 먼저 골라 주세요.</p><textarea id="paste" data-f="paste" aria-label="박스스코어">${S.f.paste ?? ''}</textarea><div class="row"><button class="pri" data-a="parse">읽기</button>${(S.f.paste || S.parsed) && h`<button data-a="pclear">지우기</button>`}</div>${preview()}<details><summary class="sub">담기 버튼 설치하기</summary><div class="stk" style="padding-top:10px"><p>크롬 북마크에 넣어두면, 게임원 화면에서 한 번 눌러 박스스코어나 일정표를 담을 수 있어요. 어느 팀, 어느 리그 화면이든 똑같이 써요.</p><ol style="margin:0;padding-left:20px"><li>아래 버튼으로 코드를 복사해요.</li><li>크롬 북마크 관리자(Ctrl+Shift+O)에서 새 북마크를 추가해요.</li><li>이름은 '게임원 담기', URL에는 복사한 코드를 붙여 넣어요.</li><li>게임원 화면을 넘기며 누르고, 다 담으면 여기에 한 번만 붙여 넣어요.</li></ol><button data-a="mark">버튼 코드 복사</button><p class="sub">이미 담은 화면에서 다시 누르면 모두 비울 수 있어요.</p></div></details><details id="kb" ${S.kb ? 'open' : ''}><summary class="sub">마이 페이지의 KBO 기록 바꾸기</summary><div class="stk" style="padding-top:10px"><p>${D.base.kbo?.rows ? `지금은 ${md(D.base.kbo.at)}에 직접 넣은 ${D.base.kbo.year}년 타자 ${D.base.kbo.rows.split('\n').length}명을 써요.` : `지금은 앱에 들어 있는 ${window.KBO.year}년 타자 ${window.KBO.rows.split('\n').length}명을 써요.`}</p><p class="sub">직접 모은 표를 붙여 넣으세요. 첫 줄에 항목 이름(선수명, 타수, 안타, 2루타, 3루타, 홈런, 볼넷, 삼진)이 있어야 하고, 사구, 도루, 타점, 득점, 포지션도 있으면 함께 읽어요. 타점이나 득점이 없으면 그 항목은 비교에서 빠져요. 표가 여러 개로 나뉘어 있으면 이어서 붙이면 돼요.</p><label>연도<input id="ky" data-f="ky" inputmode="numeric" maxlength="4" value="${S.f.ky ?? thisY()}"></label><textarea id="kt" data-f="kt" aria-label="KBO 기록 표">${S.f.kt ?? ''}</textarea><div class="row"><button class="pri" data-a="ksave">읽고 저장</button>${D.base.kbo?.rows && h`<button data-a="kreset">앱에 든 기록으로 되돌리기</button>`}</div></div></details></div><div class="stk">${list('box').length > 0 && h`<h2>저장한 박스스코어 ${list('box').length}경기</h2><div class="chk">${list('box').sort((a, b) => b.d.localeCompare(a.d)).slice(0, S.more ? 9999 : 20).map(b => h`<div><span><b>${b.teams[0].name} ${b.teams[0].r}:${b.teams[1].r} ${b.teams[1].name}</b><small>${b.d} · ${b.league}</small></span><button data-a="bdel" data-v="${b.id}">${S.arm === b.id ? '한 번 더' : '삭제'}</button></div>`)}</div>${list('box').length > 20 && h`<button data-a="more">${S.more ? '최근 20경기만 보기' : `모두 보기`}</button>`}`}</div></div>`,
    sum: () => T.res.length ? h`${kpis(T)}${left}<h2>연도·리그별 정리</h2><div class="scroll" tabindex="0"><table class="yl"><thead><tr><th class="name">구분</th><th>전적</th><th>득점</th><th>실점</th><th>타율</th><th>방어율</th></tr></thead><tbody>${sumRows(ys).map(r => h`<tr class="${r.lg ? 'in' : ''} ${r.y === y && r.lg === lg ? 'me' : ''}"><td class="name"><button data-a="rset" data-v="${r.y}|${r.lg}">${r.lg ? '└ ' + r.lg : r.y + '년'}</button></td><td>${wl(r.T)}</td><td>${r.T.rs}</td><td>${r.T.ra}</td><td>${tavg(r.T)}</td><td>${era(r.T)}</td></tr>`)}</tbody></table></div><p class="sub">줄을 누르면 그 연도와 리그의 기록만 볼 수 있어요. 몰수와 기권은 전적에만 넣고 득점, 실점, 개인 기록에서는 뺐어요. 콜드게임은 모두 넣어요. 연도가 적힌 분류는 그 연도로, 나머지 1, 2월 경기는 앞 시즌으로 봐요. 방어율은 7이닝 기준이에요.</p>` : none,
    bat: () => T.has ? h`${kpis(T)}${left}${batTable(T)}${xls}` : h`${left}${none}`,
    pit: () => T.has ? h`${left}${pitTable(T)}<p class="sub">방어율은 7이닝 기준이에요.</p>${xls}` : h`${left}${none}`,
    rank: () => h`${grp.length > 0 && h`<div class="seg" role="group" aria-label="순위표 보기">${[['a', '승점'], ['b', '타격'], ['c', '투수·수비']].map(([v, t]) => h`<button data-a="cset" data-v="${v}" data-p="rs" aria-pressed="${S.rs === v}">${t}</button>`)}</div>${grp.map(rankTable)}<p class="sub">팀 이름을 누르면 자세한 기록이 나오고, 항목을 누르면 내림차순과 오름차순이 바뀌어요.</p>`}${ranks.map(b => h`<h2>${b.title}</h2><p class="sub">게임원 ${yd(b.asof)} 확인 (승점제)</p><div class="scroll"><table><thead><tr><th class="name">팀</th><th>순위</th><th>경기</th><th>승</th><th>패</th><th>무</th><th>승점</th></tr></thead><tbody>${b.rank.split('\n').map(l => l.split(',')).map(c => h`<tr class="${same(c[1], US) ? 'me' : ''}"><td class="name">${c[1]}</td><td>${c[0]}</td>${c.slice(2).map(x => h`<td>${x}</td>`)}</tr>`)}</tbody></table></div>`)}${!ranks.length && !grp.length && h`<div class="emp0">이 연도와 리그의 순위표가 없어요. 같은 조 팀의 결과를 모두 모은 시즌만 순위를 만들 수 있어요.</div>`}`,
    res: () => h`<h2>경기 결과 ${T.res.length}경기</h2>${left}<div class="scroll"><table><tbody>${T.res.slice().reverse().map(r => h`<tr><td class="name">${d1(r.d)} ${r.opp}</td><td>${r.us}:${r.them}</td><td>${how(r)}${r.r}</td><td class="sub">${r.nobox && !r.ff ? '개인 기록 입력 전' : ''}</td></tr>`)}</tbody></table></div>
  <p class="sub">몰수와 기권은 개인 기록과 경기당 득점·실점에서 뺐어요. 콜드게임은 모두 넣어요.</p>`
  }[on]()}</div>`;
}

/* ---------- 상대 ---------- */
// 한 팀의 경기별 박스스코어 (앱에 붙여 넣은 경기만 자세히, 합산 기록에만 있는 경기는 점수만)
function byGame(T) {
  const bx = keep('boxes', () => list('box').sort((a, z) => a.d.localeCompare(z.d))), out = T.res.slice().reverse(); bx.forEach(b => { const i = b.teams.findIndex(t => same(t.name, T.name)); if (i >= 0 && T.ok(b.d, b.league, b.div) && !out.some(r => r.d === b.d && same(r.opp, b.teams[1 - i].name))) out.push({ d: b.d, opp: b.teams[1 - i].name, us: b.teams[i].r, them: b.teams[1 - i].r, r: '' }); });
  out.sort((a, z) => z.d.localeCompare(a.d)); if (!out.length) return '';
  return h`<div class="gl">${out.map(r => {
    const bs = bx.filter(x => x.d === r.d && x.teams.some(t => same(t.name, T.name)) && x.teams.some(t => same(t.name, r.opp))), b = bs.find(x => x.teams.find(t => same(t.name, T.name)).r === r.us) || bs[0], head = h`<b>${yd(r.d)} ${r.opp}</b> ${r.us}:${r.them} ${how(r)}${r.r}`;
    if (!b || b.forfeit || r.ff) return h`<p>${head}<small>${b?.forfeit || r.ff ? how(r) + ' 경기, 전적에만 반영' : '점수만 있음'}</small></p>`;
    const m = b.teams.find(t => same(t.name, T.name)), B = rows(m.bat, XB), P = rows(m.pit, XP);
    return h`<details><summary>${head}<small>선발 ${P[0]?.name || '-'} · 안타 ${m.h} · 실책 ${m.e} · 도루 ${sum(B, x => x.SB)}</small></summary><div class="scroll"><table><thead><tr><th class="name">타순</th>${['위치', '타석', '타수', '안타', '타점', '득점', '도루', '사사구', '삼진'].map(x => h`<th>${x}</th>`)}</tr></thead><tbody>${B.map(x => h`<tr><td class="name">${x.start ? x.order + '. ' : '└ '}${x.name}</td><td>${x.pos ? KP[x.pos] : '교체'}</td>${[x.PA, x.AB, x.H, x.RBI, x.R, x.SB, x.BB + x.HBP, x.K].map(y => h`<td>${y}</td>`)}</tr>`)}</tbody></table></div><p class="sub">${P.map(x => `${x.name} ${ip(x.outs)}이닝 ${x.R}실점(자책 ${x.ER}) 피안타 ${x.H} 사사구 ${x.BB + x.HBP} 삼진 ${x.K}`).join(' / ')}</p></details>`; })}</div>`;
}
/* 타구 방향: 기록지의 수비 위치 표기로 나눈다. 좌측 = 3루·유격·좌익·좌중, 우측 = 1루·2루·우익·우중 */
const ZN = [['LF', '좌익', 13, 27, 'L'], ['LC', '좌중', 31, 16, 'L'], ['CF', '중견', 50, 12, 'C'], ['RC', '우중', 69, 16, 'R'], ['RF', '우익', 87, 27, 'R'], ['3B', '3루', 17, 58, 'L'], ['SS', '유격', 35, 42, 'L'], ['2B', '2루', 65, 42, 'R'], ['1B', '1루', 83, 58, 'R'], ['P', '투수', 50, 60, 'C'], ['C', '포수', 50, 89, 'C']];
const zone = w => /^좌중/.test(w) ? 'LC' : /^우중/.test(w) ? 'RC' : { 좌: 'LF', 우: 'RF', 중: 'CF', 유: 'SS', 3: '3B', 2: '2B', 1: '1B', 투: 'P', 포: 'C' }[w[0]] || '';
const side = w => ZN.find(z => z[0] === zone(w))?.[4], isHit = w => /안$|안타$|루타$|[^\d]\d$|홈/.test(w), isGr = w => /땅|내안|번/.test(w), isFl = w => /플|직/.test(w);
/* 사람별 특징. 10개 이상이면 배지, 5~9개는 점선 배지(참고), 5개 미만은 판단하지 않는다 */
const SD = { L: ['좌측', '← 좌측', '3루·유격·좌익'], C: ['가운데', '↑ 가운데', '투수·중견'], R: ['우측', '우측 →', '1루·2루·우익'] };
const isOut = w => ['LF', 'LC', 'CF', 'RC', 'RF'].includes(zone(w)), isIn = w => /내안/.test(w), xb = w => /홈/.test(w) ? 4 : +(w.match(/[^\d]([23])$/)?.[1] || 0);
function traits(W) {
  const n = W.length, c = { L: 0, C: 0, R: 0 }; W.forEach(w => c[side(w)]++);
  const top = Object.keys(c).sort((x, y) => c[y] - c[x])[0], one = c[top] * 2 >= n ? top : '', gr = W.filter(isGr).length, of = W.filter(isOut).length, inn = W.filter(isIn).length, ex = W.filter(xb), few = n < 10 ? ' q' : '';
  const tags = [[one ? SD[one][1] : '↔ 스프레이', (one ? 'b' : 'j') + few], gr * 2 >= n && ['땅볼', 'c' + few], of >= n * .65 && ['외야', 'c' + few], inn > 2 && ['내야안타', 'c'], ex.length > 2 && ['장타', 'c']].filter(Boolean);
  const opp = one === 'L' ? 'R' : one === 'R' ? 'L' : '', z = ZN.map(([k, t]) => [t, W.filter(w => zone(w) === k).length]).filter(x => x[1] > 2 && x[1] * 4 >= n).sort((x, y) => y[1] - x[1]).slice(0, 2);
  const kinds = [[2, '2루타'], [3, '3루타'], [4, '홈런']].map(([k, t]) => [t, ex.filter(w => xb(w) === k).length]).filter(x => x[1]);
  const text = [one ? `${n}개 중 ${c[one]}개가 ${SD[one][2]} 쪽이에요.` : `좌측 ${c.L}개, 가운데 ${c.C}개, 우측 ${c.R}개로 한쪽에 몰리지 않아요.`, opp && c[opp] < 2 && `${SD[opp][0]} 타구는 ${c[opp] ? '1개뿐이에요.' : '없었어요.'}`, z.length > 0 && (z.length > 1 ? `수비 위치로는 ${z.map(([t, x]) => `${t} ${x}개`).join(', ')}가 가장 많아요.` : `수비 위치로는 ${z[0][0]} 쪽이 ${z[0][1]}개로 가장 많아요.`), inn > 2 && `내야안타가 ${inn}개 있어요.`, ex.length > 0 && (kinds.length > 1 ? `장타가 ${ex.length}개(${kinds.map(([t, x]) => `${t} ${x}`).join(', ')}) 있어요.` : `${kinds[0][0]}${kinds[0][0] === '홈런' ? '이' : '가'} ${ex.length}개 있어요.`)].filter(Boolean).join(' ');
  return { tags, text };
}
// 타구가 간 곳을 야구장에 그린다. 상대 분석과 마이가 함께 쓴다
function zmap(W) {
  const n = W.length, pct = k => Math.round(W.filter(w => side(w) === k).length / n * 100), mx = Math.max(...ZN.map(z => W.filter(w => zone(w) === z[0]).length));
  return h`<div class="field ro low">${grass}${ZN.map(([k, t, x, y]) => { const a = W.filter(w => zone(w) === k); return h`<div class="zn" style="left:${x}%;top:${y}%;--o:${a.length ? .35 + .65 * a.length / mx : 0}"><b class="big">${a.length}</b>${t}${a.length > 0 && h`<small>안타 ${a.filter(isHit).length}</small>`}</div>`; })}</div><div class="lcr">${[['L', '좌측'], ['C', '가운데'], ['R', '우측']].map(([k, t]) => h`<div style="flex:${Math.max(pct(k), 20)}"><b class="big">${pct(k)}%</b>${t}</div>`)}</div>`;
}
const tagRow = t => t.tags.map(([x, k]) => h`<span class="tag ${k}">${x}</span>`);
function spray(T) {
  if (!T.bip.length) return '';
  const cnt = {}; T.bip.forEach(x => (cnt[x.n] ||= []).push(x.w));
  const nm = Object.entries(cnt).sort((a, z) => z[1].length - a[1].length), who = cnt[S.bp] ? S.bp : '', W = who ? cnt[who] : T.bip.map(x => x.w), n = W.length;
  const many = nm.filter(x => x[1].length > 4);
  return h`<div class="g2 sp2"><div class="stk"><div class="bp" role="group" aria-label="타자 선택">${[['', T.bip.map(x => x.w)], ...nm.filter(x => x[1].length > 4)].map(([k, w]) => { const [d, ...more] = traits(w).tags, p = z => Math.round(w.filter(y => side(y) === z).length / w.length * 100); return h`<button data-a="bp" data-v="${k}" aria-pressed="${who === k}"><span class="nm">${k || '전체'}<small>${w.length}개</small></span><span class="tag ${d[1]}">${d[0]}</span><small>${k ? more.map(x => x[0]).join(' · ') : `좌 ${p('L')}% · 우 ${p('R')}%`}</small></button>`; })}</div>${nm.some(x => x[1].length < 5) && h`<div class="bps" role="group" aria-label="표본이 적은 타자"><span class="sub">표본 적음</span>${nm.filter(x => x[1].length < 5).map(([k, w]) => h`<button data-a="bp" data-v="${k}" aria-pressed="${who === k}">${k}<small>${w.length}</small></button>`)}</div>`}</div>
  <div class="stk">${zmap(W)}
  <div class="tr">${who ? h`<p><b>${who}</b>${n > 4 && tagRow(traits(W))}</p>` : ''}${who && n > 4 && h`<p>${traits(W).text}</p>`}<p class="sub">${who || '팀 전체'} ${n}개 중 안타 ${W.filter(isHit).length}개, 땅볼·내야안타 ${W.filter(isGr).length}개, 뜬공·직선타 ${W.filter(isFl).length}개, 상대 실책 ${W.filter(w => /실$/.test(w)).length}개${n < 10 ? '. 10개 미만이라 참고만 하세요.' : '.'}</p></div></div></div>
  ${many.length > 0 && h`<details><summary class="sub">타자별 설명 모두 보기</summary><div class="trs">${many.map(([k, w]) => { const t = traits(w); return h`<div class="tr"><p><b>${k}</b>${tagRow(t)}</p><p>${t.text}</p></div>`; })}</div></details>`}
  <details><summary class="sub">배지 기준과 읽는 법</summary><p class="sub">타구 절반 이상이 한 방향이면 좌측·가운데·우측, 아니면 스프레이예요. 땅볼은 땅볼과 내야안타가 절반 이상, 외야는 외야로 간 타구가 65% 이상, 내야안타와 장타는 각각 3개 이상일 때 붙어요. 점선 배지는 타구가 5~9개라 참고만 하세요. 좌측과 우측은 포수가 보는 방향이에요. 기록지에 적힌 수비 위치 기준이라 정확한 낙구 지점은 아니고, 좌타·우타는 기록에 없어요. 삼진과 사사구는 빠지고, 박스스코어를 넣은 경기만 계산해요.</p></details>`;
}
function vOpp() {
  const nm = [], push = n => { if (n && !same(n, US) && !nm.some(x => same(x, n))) nm.push(n); };
  games().filter(g => g.d >= today()).forEach(g => push(g.opp)); list('base').forEach(b => push(b.team)); list('box').forEach(b => b.teams.forEach(t => push(t.name))); sched().forEach(x => { push(x.a); push(x.b); }); games().forEach(g => push(g.opp)); team(US).res.slice().reverse().forEach(r => push(r.opp));
  if (!nm.length) return h`<div class="emp0">상대 팀 기록이 없어요.</div>`;
  const n = nm.find(x => same(x, S.opp)) || nm[0], all = team(n), [last, now] = span2();
  // 기본은 작년과 올해를 합친 기록. 그 두 해에 기록이 없고 더 오래된 기록만 있으면 전체 기간
  const yv = S.oy || (all.res.length && !all.ys.some(y => span2().includes(y)) ? 'all' : '2'), ysOf = v => v === '2' ? span2() : v === 'all' ? null : [v], cntOf = v => { const z = team(n, { ys: ysOf(v) }); return z.res.length ? z.res.length + '경기' : '없음'; };
  const Y = team(n, { ys: ysOf(yv) }), lg = Y.lgs.includes(S.ol) ? S.ol : '', Z = lg ? team(n, { ys: ysOf(yv), lg }) : Y, dv = Z.divs.includes(S.div) ? S.div : '', T = dv ? team(n, { ys: ysOf(yv), lg, div: dv }) : Z, sc = list('scout').find(s => same(s.team, n)), hh = team(US).res.filter(r => same(r.opp, n)), staff = S.view === 'staff', memo = staff && isHead(), to = T.res[T.res.length - 1]?.d;
  // 같은 조 명단을 받아 두었으면 다음 상대, 같은 조, 그 밖의 팀으로 나눠 보여 준다
  const put = new Set(), pickup = a => a.filter(x => !put.has(x) && put.add(x)), soon = games().filter(g => g.d >= today() && !g.ex), groups = !peers().length ? [] : [['다음 상대', pickup(nm.filter(x => soon.some(g => same(g.opp, x))))], ...peers().map(p => [`${p.league} 같은 조`, pickup(nm.filter(x => p.teams.some(t => same(t, x))).sort((a, z) => a.localeCompare(z, 'ko')))]), ['그 밖의 팀', pickup(nm)]].filter(x => x[1].length), opt = x => h`<option value="${x}" ${x === n ? 'selected' : ''}>${x} · ${has(x)}</option>`;
  const has = x => (z => z.has ? (z.m < z.res.length ? `${z.res.length}경기 중 ` : '') + z.m + '경기 기록' : z.res.length ? '점수만 ' + z.res.length + '경기' : '기록 없음')(recent(x)), items = [['sum', '요약'], ['bat', '타자'], ...(T.bip.length ? [['dir', '타구']] : []), ...(T.pit.length ? [['pit', '투수']] : []), ['game', '경기'], ['memo', '메모']], on = items.some(x => x[0] === S.seg.opp) ? S.seg.opp : 'sum';
  return h`<div class="row pks"><select class="pk" id="po" data-go="opp" aria-label="상대 팀 선택">${groups.length > 1 ? groups.map(([g, a]) => h`<optgroup label="${g}">${a.map(opt)}</optgroup>`) : nm.map(opt)}</select></div><div class="row pks fl"><select class="pk" id="oy" data-go="oy" aria-label="기록 기간">${[['2', `작년+올해`], [now, `올해 ${now}`], [last, `작년 ${last}`], ...(all.ys.some(y => !span2().includes(y)) ? [['all', '전체 기간']] : [])].map(([v, t]) => h`<option value="${v}" ${v === yv ? 'selected' : ''}>${t} · ${cntOf(v)}</option>`)}</select>${Y.lgs.length > 1 && h`<select class="pk" id="ol" data-go="ol" aria-label="리그">${['', ...Y.lgs].map(x => h`<option value="${x}" ${lg === x ? 'selected' : ''}>${x || '모든 리그'}</option>`)}</select>`}${Z.divs.length > 1 && h`<select class="pk" id="pd" data-go="div" aria-label="부문">${['', ...Z.divs].map(x => h`<option value="${x}" ${dv === x ? 'selected' : ''}>${x || '모든 부문'}</option>`)}</select>`}</div>
  <p class="sub" style="margin-bottom:10px">${hh.length ? '우리와 맞대결: ' + hh.map(r => `${yd(r.d)} ${r.us}:${r.them} ${r.r}`).join(', ') : '우리와 맞대결 기록이 없어요.'}${to ? ` · 상대 기록은 ${yd(to)} 경기까지` : ''}${T.divs.length === 1 ? ` · ${T.divs[0]}` : ''}</p>
  ${T.left > 0 && h`<p class="warn">합쳐 둔 기록이라 나눌 수 없는 ${T.left}경기는 빠졌어요.</p>`}${staff && yv === '2' && !Y.ys.includes(last) && h`<p class="sub" style="margin-bottom:10px">작년(${last}) 기록은 아직 없어요. 기록 탭 붙여 넣기에서 ${last}년을 고르고 넣으면 여기에 함께 쌓여요.</p>`}
  ${T.has ? h`${h`<div class="seg" role="group" aria-label="보기 선택">${items.map(([v, t]) => h`<button class="${v === 'memo' ? 'mo' : v === 'sum' && on === 'memo' ? 'alt' : ''}" data-a="seg" data-v="${v}" data-p="opp" aria-pressed="${on === v}">${t}</button>`)}</div>`}<div class="stk">${{
    sum: (pts = points(T)) => h`${kpis(T)}<div class="g2 two" data-on="${on === 'memo' ? 2 : 1}"><div class="stk p1"><h2>공략 포인트</h2><ul class="pts">${pts.map(([a, b]) => h`<li><b>${a}</b>${b}</li>`)}</ul>${pts.out > 0 && h`<p class="sub">지난 시즌에만 뛴 ${pts.out}명은 뺐어요. 타자, 투수 메뉴에는 나와요.</p>`}${versus(T, team(US, { ys: ysOf(yv) }))}</div><div class="stk p2"><h2>감독 메모</h2>${memo ? h`<textarea id="smemo" data-f="smemo" style="min-height:220px" aria-label="감독 메모">${S.f.smemo ?? sc?.text ?? ''}</textarea><button data-a="smemo" data-v="${n}">메모 저장</button><p class="sub">저장한 메모는 팀원 화면에도 보여요.</p>` : h`<p class="memo">${sc?.text || '아직 메모가 없어요.'}</p>`}</div></div>`,
    bat: () => h`${batTable(T, 1)}<p class="sub">OPS 1.30 이상은 경계, 사사구 30% 이상은 볼넷 금지, 삼진 25% 이상이거나 타율 .250 이하는 공략이에요.</p>`,
    dir: () => spray(T), pit: () => pitTable(T), game: () => byGame(T)
  }[on === 'memo' ? 'sum' : on]()}</div>` : h`<div class="stk">${T.res.length > 0 && kpis(T)}<div class="emp0">${all.has ? '고른 기간에는 개인 기록이 없어요.' : staff ? '이 팀의 박스스코어를 기록 탭에 붙여 넣으면 분석이 만들어져요.' : '아직 이 팀의 기록이 없어요.'}</div>${byGame(T)}</div>`}`;
}

/* ---------- 전체 일정 ---------- */
// 우리 경기: 앞으로의 경기는 앱의 경기 목록에서, 지난 경기는 게임원 일정표와 앱의 경기를 합쳐서 보여 준다(3위 결정전은 일정표에 없다)
const ourPast = () => keep('past|' + today(), () => {
  const G = games().filter(g => !g.ex && (g.d < today() || g.us != null && g.us !== '')), hit = new Set();
  const a = sched().filter(x => x.as !== '' && (same(x.a, US) || same(x.b, US))).map(x => { const i = same(x.a, US), opp = i ? x.b : x.a, g = G.find(y => y.d === x.d && same(y.opp, opp)); if (g) hit.add(g.id); const won = /^기권/.test(x.st) ? ((x.st === '기권1') === i ? 1 : -1) : 0; return { d: x.d, t: x.t, y: yr(x.d, x.div), opp, league: x.league, us: +(i ? x.as : x.bs), them: +(i ? x.bs : x.as), won, st: x.st }; });
  return [...a, ...G.filter(g => !hit.has(g.id)).map(g => ({ d: g.d, t: g.t, y: yr(g.d), opp: g.opp, league: g.league, us: g.us, them: g.them, won: 0, st: '' }))].map(x => ({ ...x, r: x.us === '' || x.us == null ? '' : ['패', '무', '승'][Math.sign(x.won || x.us - x.them) + 1] })).sort((x, y) => (y.d + y.t).localeCompare(x.d + x.t));
});
// 올해 우리와 같은 조인 팀들의 경기. 몰수나 기권은 점수 대신 표시만 한다
const grpGames = () => keep('grp', () => { const y = peers().map(p => p.season).sort().pop(), P = peers().filter(p => p.season === y); return sched().filter(x => yr(x.d, x.div) === y && P.some(p => p.league === lgOf(x.league) && p.div.split(', ').includes(x.div))); });
const mark = st => /^기권/.test(st) ? '기권' : ['몰수', '콜드'].includes(st) ? st : '';
const dday = d => { const n = Math.round((new Date(d + 'T00:00') - new Date(today() + 'T00:00')) / 864e5); return n ? `${n}일 남음` : '오늘 경기'; };
const cday = x => h`<span class="cal-d"><b>${md(x.d)}</b><small>${dow(x.d)} ${x.t}</small></span>`;
// 전체 일정의 도구 두 가지: 한 장 일정표(sheet.js)와 캘린더 연결(api/cal.js가 만드는 /rubberducks.ics)
const calUrl = k => k + '://' + location.host + '/rubberducks.ics', gcid = () => 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(calUrl('webcal'));
const gadd = g => { const a = g.d.replace(/-/g, ''), t = /^\d\d:\d\d$/.test(g.t || ''), e = t && new Date(Date.parse(`${g.d}T${g.t}:00Z`) + 72e5).toISOString().replace(/[-:]|\.\d+Z/g, ''), z = new Date(Date.parse(g.d + 'T00:00Z') + 864e5).toISOString().slice(0, 10).replace(/-/g, ''); return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: `러버덕스 vs ${g.opp}`, dates: t ? `${a}T${g.t.replace(':', '')}00/${e}` : `${a}/${z}`, ctz: 'Asia/Seoul', location: g.place || '', details: [g.league, `참석 투표 ${span(win(g))}`, location.origin + '/'].filter(Boolean).join('\n') }); };
const sheetData = next => { const gs = next.filter(x => !x.poll), n = l => gs.filter(g => lgOf(g.league) === l).length, ls = [...new Set(gs.map(g => lgOf(g.league)))].filter(Boolean), a = next[0].d, z = next.at(-1).d, meet = next.length - gs.length; return { today: today(), title: '다가오는 일정', sub: [a === z ? wd(a) : `${wd(a)} ~ ${wd(z)}`, gs.length && `${gs.length}경기${ls.length > 1 ? ` (${ls.map(l => `${l} ${n(l)}`).join(', ')})` : ''}`, meet && `모임 ${meet}건`].filter(Boolean).join(' · '), rows: next.map(x => x.poll ? { d: x.d, t: x.t, name: x.name, info: [pkn(x), x.pl].filter(Boolean).join(' · '), vote: '', poll: 1 } : { d: x.d, t: x.t || '', name: 'vs ' + x.opp, info: [x.league, x.place].filter(Boolean).join(' · ') || '장소 미정', vote: `투표 ${span(win(x))}` }) }; };
// 일정이 바뀌면 그림도 다시 그린다
function sheetFor(next) {
  const d = sheetData(next), key = JSON.stringify(d); if (S.sh?.key === key || S.shing === key) return; S.shing = key;
  Sheet.draw(d).then(b => { if (S.shing !== key) return; if (S.sh) URL.revokeObjectURL(S.sh.url); S.sh = { key, url: URL.createObjectURL(b), file: new File([b], `러버덕스_일정_${today()}.png`, { type: 'image/png' }) }; }).catch(() => { if (S.shing === key) S.sh = { key, err: 1 }; }).finally(() => { if (S.shing === key) S.shing = ''; paint(true); });
}
function calTools(next, up) {
  const kk = Push.kakao, dev = S.seg.dev ||= Push.ios ? 'ios' : /Android/i.test(navigator.userAgent) ? 'and' : 'pc', tab = (k, t) => h`<button data-a="cx" data-v="${k}" aria-pressed="${S.cx === k}">${t}</button>`, bar = h`<div class="row bt3">${next.length > 0 && tab('img', '한 장 일정표')}${tab('cal', '내 캘린더에 넣기')}</div>`;
  if (S.cx === 'img' && next.length) {
    setTimeout(() => sheetFor(next)); const x = S.sh, can = x?.file && navigator.canShare?.({ files: [x.file] });
    return h`${bar}<div class="calx">${x?.err ? h`<p class="warn">그림을 만들지 못했어요. 화면을 새로 열어 다시 눌러 주세요.</p>` : x ? h`<img class="shimg" src="${x.url}" alt="러버덕스 다가오는 일정 한 장"><div class="row">${can && h`<button class="pri grow" data-a="shshare">단톡방에 공유</button>`}<button class="${can ? '' : 'pri '}grow" data-a="shsave">이미지 저장</button></div><p class="sub">${kk ? '카카오톡 안에서 저장이 안 되면 그림을 길게 눌러 저장하거나 ' : '저장이 안 되면 그림을 길게 눌러 저장해 주세요.'}${kk && h`<button data-a="calout">다른 브라우저로 열기</button>`}</p>` : h`<p class="sub">일정표를 그리고 있어요.</p>`}</div>`;
  }
  if (S.cx !== 'cal') return bar;
  const body = {
    ios: () => h`<p>한 번 연결해 두면 날짜나 시간이 바뀌어도 캘린더가 저절로 따라와요.</p>${kk ? h`<p class="warn">카카오톡 안에서는 연결이 안 될 수 있어요.</p><button class="pri" data-a="calout">다른 브라우저로 열기</button>` : h`<div class="lnks"><a class="lnk pri" href="${calUrl('webcal')}">아이폰 캘린더에 연결</a></div><p class="sub">창이 뜨면 '구독'을 눌러 주세요. 그만 볼 때는 캘린더 앱에서 '러버덕스' 캘린더의 구독을 취소하면 돼요.</p>`}`,
    and: () => h`<h3>컴퓨터에서 한 번만 연결하기</h3><p>구글 캘린더는 휴대폰에서 새 캘린더를 연결할 수 없어요. 아래 주소를 컴퓨터에서 열어 한 번만 추가하면, 그다음부터는 휴대폰에도 나오고 바뀐 일정도 저절로 따라와요.</p><button class="pri" data-a="calcopy" data-v="g">연결 주소 복사</button>${up.length > 0 && h`<h3>휴대폰에 바로 넣기</h3><p class="sub">경기마다 누르면 들어가요. 바로 넣은 일정은 나중에 바뀌어도 따라가지 않아요.</p><div class="chk">${up.map(g => h`<div><span><b>${wd(g.d)} ${g.t}</b><small>vs ${g.opp}</small></span><a class="lnk" href="${gadd(g)}" target="_blank" rel="noopener">넣기</a></div>`)}</div>`}`,
    pc: () => h`<p>한 번 연결해 두면 날짜나 시간이 바뀌어도 캘린더가 저절로 따라와요. 같은 구글 계정을 쓰는 휴대폰에도 나와요.</p><div class="lnks"><a class="lnk pri" href="${gcid()}" target="_blank" rel="noopener">구글 캘린더에 연결</a><button data-a="calcopy" data-v="u">주소 복사</button></div><p class="sub">창이 안 뜨면 구글 캘린더 왼쪽의 '다른 캘린더' 옆 +를 누르고 'URL로 추가'에 복사한 주소를 붙여 넣으세요.</p>`
  }[dev];
  return h`${bar}<div class="calx">${seg('dev', [['ios', '아이폰'], ['and', '안드로이드'], ['pc', '컴퓨터']])}${body()}${dev !== 'ios' && h`<p class="sub">구글은 바뀐 일정이 하루쯤 늦게 나올 수 있어요.</p>`}<p class="sub">경기만 들어가고 모임은 들어가지 않아요.</p></div>`;
}
function vCal() {
  const up = games().filter(g => !g.ex && g.d >= today() && (g.us == null || g.us === '')), all = grpGames(), on = all.length && S.seg.cal === 'all' ? 'all' : 'us'; S.seg.cal = on;
  const head = h`${all.length > 0 && seg('cal', [['us', '우리 팀'], ['all', '같은 조 전체']])}`, at = D.base.sched?.at, foot = at && h`<p class="sub">게임원 일정은 ${md(at)}에 확인했어요.</p>`;
  if (on === 'us') {
    const past = ourPast(), ys = [...new Set(past.map(x => x.y))].sort().reverse(), y = ys.includes(S.cy) ? S.cy : ys[0], P = past.filter(x => x.y === y), n = k => P.filter(x => x.r === k).length;
    const meet = polls().filter(x => x.d && x.d >= today()).map(x => ({ ...x, poll: 1, t: x.tm || '', name: x.t })), next = [...up, ...meet].sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t));
    const mrow = x => { const a = ME.p ? psay(x, ans(x, ME.p)) : ''; return h`<button data-a="pgo" data-v="${x.id}">${cday(x)}<span class="cal-m"><b>${x.name}</b><small>${[pkn(x), x.pl].filter(Boolean).join(' · ')}</small><small>${a ? `내 답 ${a} · ` : ''}투표 ${pend(x) ? '마감' : `${wd(x.z)}까지`}</small></span><span class="cal-s"><b>${dday(x.d)}</b><small>${pend(x) ? '투표 마감' : '투표 중'}</small></span></button>`; };
    return h`${head}<div class="g2"><section class="stk"><h2>다가오는 일정 ${next.length}</h2>${calTools(next, up)}${next.length ? h`<div class="cal">${next.map(g => { if (g.poll) return mrow(g); const w = win(g), v = ME.p && vote(g.id, ME.p); return h`<button data-a="calgo" data-v="${g.id}">${cday(g)}<span class="cal-m"><b>${g.opp}</b><small>${[g.league, g.place].filter(Boolean).join(' · ') || '장소 미정'}</small><small>${v ? `내 답 ${VT[v.v]} · ` : ''}투표 ${span(w)}</small></span><span class="cal-s"><b>${dday(g.d)}</b><small>${{ pre: '투표 전', on: '투표 중', end: '투표 마감' }[w.st]}</small></span></button>`; })}</div>` : h`<div class="emp0">예정된 일정이 없어요.</div>`}${foot}</section>
    <section class="stk"><div class="row sp"><h2 class="grow">지난 경기</h2>${ys.length > 0 && h`<select id="cy" data-go="cy" aria-label="연도">${ys.map(k => h`<option value="${k}" ${k === y ? 'selected' : ''}>${k}년</option>`)}</select>`}</div>${P.length ? h`<p class="sub">${P.length}경기 ${n('승')}승 ${n('패')}패 ${n('무')}무</p><div class="cal past">${P.map(x => h`<div>${cday(x)}<span class="cal-m"><b>${x.opp}</b><small>${x.league}</small></span><span class="cal-s"><b class="${x.r === '승' ? 'good' : ''}">${x.r ? `${x.r} ${mark(x.st) === '기권' ? '' : `${x.us}:${x.them}`}` : '결과 입력 전'}</b><small>${mark(x.st)}</small></span></div>`)}</div>` : h`<div class="emp0">아직 지난 경기가 없어요.</div>`}</section></div>`;
  }
  const line = x => { const t = n => same(n, US) ? h`<u>${n}</u>` : n; return h`<div>${cday(x)}<span class="cal-m"><b>${t(x.a)} : ${t(x.b)}</b><small>${[lgOf(x.league), x.place].filter(Boolean).join(' · ')}</small></span><span class="cal-s"><b>${x.as === '' ? x.d < today() ? '결과 전' : dday(x.d) : mark(x.st) === '기권' ? `${x.st === '기권1' ? x.a : x.b} 승` : `${x.as}:${x.bs}`}</b><small>${mark(x.st)}</small></span></div>`; };
  const by = (x, y) => (x.d + x.t).localeCompare(y.d + y.t), next = all.filter(x => x.as === '' && x.d >= today()).sort(by), done = all.filter(x => !next.includes(x)).sort((x, y) => by(y, x)), ms = [...new Set(done.map(x => x.d.slice(0, 7)))], m = ms.includes(S.cm) ? S.cm : ms[0], M = done.filter(x => x.d.slice(0, 7) === m);
  return h`${head}<div class="g2"><section class="stk"><h2>다가오는 경기 ${next.length}</h2>${next.length ? h`<div class="cal">${next.map(line)}</div>` : h`<div class="emp0">예정된 경기가 없어요.</div>`}${foot}</section>
  <section class="stk"><div class="row sp"><h2 class="grow">지난 경기</h2>${ms.length > 0 && h`<select id="cm" data-go="cm" aria-label="월">${ms.map(k => h`<option value="${k}" ${k === m ? 'selected' : ''}>${k.slice(0, 4)}년 ${+k.slice(5)}월 (${done.filter(x => x.d.slice(0, 7) === k).length}경기)</option>`)}</select>`}</div><div class="cal past">${M.map(line)}</div></section></div>`;
}

/* ---------- 마이 페이지 (비교 계산은 my.js, KBO 기록은 kbo2026.js) ---------- */
const GRP = { C: 'C', '1B': 'I', '2B': 'I', '3B': 'I', SS: 'I', LF: 'O', CF: 'O', RF: 'O' }, GN = { C: '포수', I: '내야수', O: '외야수' };
// 그 해 기록지에 적힌 선수별 자리와 경기 수: '팀|이름' → { SS: 7, P: 2 }
const spots = y => keep('spots|' + y, () => { const m = {}; list('box').forEach(x => { if (x.forfeit || yr(x.d, x.div) !== y) return; x.teams.forEach(t => rows(t.bat, XB).forEach(r => { if (!KP[r.pos]) return; const o = m[norm(t.name) + '|' + r.name] ||= {}; o[r.pos] = (o[r.pos] || 0) + 1; })); }); return m; });
const spotOf = (y, t, n) => Object.entries(spots(y)[norm(t) + '|' + n] || {}).sort((a, b) => b[1] - a[1]);
const grpOf = a => { const c = {}; a.forEach(([k, n]) => GRP[k] && (c[GRP[k]] = (c[GRP[k]] || 0) + n)); return Object.entries(c).sort((x, z) => z[1] - x[1])[0]?.[0] || ''; };
// 같은 조 팀들의 그 해 타자. 두 리그에 함께 있는 팀은 한 번만 센다
const pool = (y, k = 'bat') => keep('pool|' + k + y, () => { const ts = []; peers().filter(p => p.season === y).forEach(p => p.teams.forEach(t => ts.some(z => same(z, t)) || ts.push(t))); return { n: ts.length, a: ts.flatMap(t => team(t, { ys: [y] })[k].map(r => ({ ...r, tm: t }))) }; });
const eun = s => { const c = s.charCodeAt(s.length - 1) - 44032; return s + (c >= 0 && c % 28 ? '은' : '는'); }, wa = s => { const c = s.charCodeAt(s.length - 1) - 44032; return s + (c >= 0 && c % 28 ? '과' : '와'); };
// 운영진이 직접 넣은 KBO 기록이 있으면 그것을, 없으면 앱에 들어 있는 기록을 쓴다
// 선수 사진은 앱에 넣지 않고 선수 페이지로만 잇는다. 번호는 KBO와 네이버가 같다
const nav1 = q => `https://m.sports.naver.com/player/index?playerId=${q.id}&category=kbo`, who = q => q.id ? h`<a href="${nav1(q)}" target="_blank" rel="noopener">${q.name}</a>` : q.name;
// 나와 닮은 선수를 겹친 그림. 타자와 투수 모두 여덟 항목이다. 바깥쪽일수록 자기 리그에서 앞서고, 안쪽 선이 리그 중간이다
const radar = (ax, me, he) => {
  const n = ax.length, X = 160, Y = 138, R = n === 5 ? 88 : 74, at = (i, t) => { const q = -Math.PI / 2 + i * 2 * Math.PI / n, r = R * (.1 + .9 * (100 - t) / 99); return [X + r * Math.cos(q), Y + r * Math.sin(q)].map(v => +v.toFixed(1)); };
  const line = f => ax.map((x, i) => at(i, f(x)).join(',')).join(' '), tx = n === 5 ? [[X, 20, 'middle'], [251, 104, 'start'], [X + 64, 230, 'middle'], [X - 64, 230, 'middle'], [69, 104, 'end']]
    : ax.map((_, i) => { const q = -Math.PI / 2 + i * 2 * Math.PI / n, c = Math.cos(q), s = Math.sin(q); return Math.abs(c) < .2 ? [X, s < 0 ? Y - R - 30 : Y + R + 20, 'middle'] : [X + (R + 9) * c, Y + (R + 9) * s + (s < -.2 ? -12 : s > .2 ? 6 : -4), c > 0 ? 'start' : 'end'].map(v => typeof v === 'number' ? +v.toFixed(1) : v); });
  return h`<figure class="rad"><figcaption><span><i></i>${me}</span><span><i class="he"></i>${he}</span></figcaption>
  <svg viewBox="${n === 5 ? '0 0 320 254' : `0 ${Y - R - 46} 320 ${2 * R + 90}`}" role="img" aria-label="자기 리그에서 상위 몇 %인지 비교. ${ax.map(x => `${x.s} ${me} ${x.me}%, ${he} ${x.he}%`).join('. ')}"><polygon class="gr" points="${line(() => 1)}"/>${ax.map((x, i) => { const [a, b] = at(i, 1); return h`<line class="gr" x1="${X}" y1="${Y}" x2="${a}" y2="${b}"/>`; })}<polygon class="he" points="${line(x => x.he)}"/><polygon class="mid" points="${line(() => 50)}"/><polygon class="me" points="${line(x => x.me)}"/>${ax.map((x, i) => { const [a, b] = at(i, x.me), [c, d] = at(i, x.he); return h`<circle class="he" cx="${c}" cy="${d}" r="4"/><circle class="me" cx="${a}" cy="${b}" r="4"/>`; })}
  ${ax.map((x, i) => h`<text x="${tx[i][0]}" y="${tx[i][1]}" text-anchor="${tx[i][2]}"><tspan class="n">${x.s}</tspan><tspan x="${tx[i][0]}" dy="17"><tspan class="m">${x.me}%</tspan> · ${x.he}%</tspan></text>`)}</svg></figure>`;
};
const kbo = () => D.base.kbo?.rows ? D.base.kbo : window.KBO;
// 우리 팀 선수 한 명의 경기별 기록. 한 경기에 두 번 나온 것은 합친다. b: 타자 기록, p: 투수 기록
const mylog = n => keep('mylog|' + n, () => {
  const add = a => a.length ? a.reduce((o, r) => { for (const k in r) if (typeof r[k] === 'number') o[k] = (o[k] || 0) + r[k]; o.dec ||= r.dec; return o; }, {}) : null;
  const lost = keep('lost', () => sched().filter(y => /^(몰수|기권)/.test(y.st)));
  return list('box').filter(x => !x.forfeit && x.teams.some(t => same(t.name, US)) && !lost.some(y => y.d === x.d && pair(y, x.teams[0].name, x.teams[1].name))).sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t)).map(x => {
    const i = x.teams.findIndex(t => same(t.name, US)), m = x.teams[i], o = x.teams[1 - i], of = (s, k) => add(rows(s, k).filter(r => r.name === n));
    return { d: x.d, y: yr(x.d, x.div), opp: o.name, us: m.r, them: o.r, r: m.r > o.r ? '승' : m.r < o.r ? '패' : '무', b: of(m.bat, XB), p: of(m.pit, XP) };
  });
});
// 경기별 막대. 한 줄이 한 경기이고, 진한 칸과 옅은 칸을 쌓는다
function bars(G, hi, lo, unit, say) {
  const mx = Math.max(1, ...G.map(x => hi(x) + lo(x))), u = Math.min(unit, 88 / mx);
  return h`<div class="gbar" role="img" aria-label="${G.map(say).join(', ')}">${G.map((x, i) => { const m = +x.d.slice(5, 7), new1 = !i || +G[i - 1].d.slice(5, 7) !== m; return h`<div><span>${hi(x) || ''}</span><i class="pale" style="height:${(lo(x) * u).toFixed(1)}px"></i><i style="height:${(hi(x) * u).toFixed(1)}px"></i><small>${new1 ? m + (i ? '' : '월') : ''}</small></div>`; })}</div>`;
}
// 경기별 기록: 막대, 최근 흐름, 최고의 경기, 지난해와 비교, 경기 목록
function myGames(name, pit, T2) {
  const k = pit ? 'p' : 'b', all = mylog(name).filter(x => x[k]), ys = [...new Set(all.map(x => x.y))].sort().reverse(), y = ys.includes(S.mly) ? S.mly : ys[0], G = all.filter(x => x.y === y); if (!G.length) return '';
  const tot = a => a.reduce((o, x) => { for (const c in x[k]) if (typeof x[k][c] === 'number') o[c] = (o[c] || 0) + x[k][c]; return o; }, {}), bb = r => r.BB + r.HBP, tb = r => r.H + r.D + 2 * r.T + 3 * r.HR;
  const val = r => pit ? r.outs ? r.ER * 21 / r.outs : Infinity : r.H / r.AB, show = v => pit ? isFinite(v) ? v.toFixed(2) : '-' : f3(v), nm = pit ? '방어율' : '타율';
  const say = r => pit ? `${ip(r.outs)}이닝 ${r.ER}자책` : r.PA ? `${r.AB}타수 ${r.H}안타` : '타석 없음', more = r => (pit ? [[r.K, '삼진'], [r.H, '피안타'], [bb(r), '사사구'], [r.dec === '승', '승리투수'], [r.dec === '패', '패전']] : [[r.HR, '홈런'], [r.T, '3루타'], [r.D, '2루타'], [r.RBI, '타점'], [r.R, '득점'], [r.SB, '도루'], [bb(r), '사사구']]).filter(x => x[0]).map(([v, s]) => v === true ? s : `${s} ${v}`).join(' · ');
  // 최고의 경기를 고르는 점수. 타자는 루타와 사사구에 타점·득점·도루를 절반씩, 투수는 아웃과 삼진에서 내보낸 주자와 자책점을 뺀다
  const pt = r => pit ? r.outs + r.K - r.H - bb(r) - 2 * r.ER : tb(r) + bb(r) + (r.RBI + r.R + r.SB) / 2, best = G.reduce((a, x) => pt(x[k]) >= pt(a[k]) ? x : a), n = pit ? 3 : 5, last = G.length >= n + 2 && tot(G.slice(-n)), S0 = tot(G), d = last && (val(last) - val(S0)) * (pit ? -1 : 1), step = pit ? 1 : .05;
  const row = x => h`<div><span class="cal-d"><b>${md(x.d)}</b><small>${dow(x.d)}</small></span><span class="cal-m"><b>${x.opp}</b><small>${more(x[k]) || (pit || !x[k].PA ? '' : '출루 없음')}</small></span><span class="cal-s"><b>${say(x[k])}</b><small>${x.r} ${x.us}:${x.them}</small></span></div>`, L = G.slice().reverse(), prev = ys[ys.indexOf(y) + 1], A = prev && tot(all.filter(x => x.y === prev)), ok = r => pit ? r.outs >= My.PIT.min : r.PA >= My.BAT.min;
  const f1 = v => v.toFixed(1), CMP = pit ? [['방어율', val, v => v.toFixed(2), 1], ['7이닝당 삼진', r => r.K * 21 / r.outs, f1], ['7이닝당 사사구', r => bb(r) * 21 / r.outs, f1, 1], ['피안타율', r => r.H / (r.AB || r.BF - bb(r)), f3, 1]] : [['타율', val, f3], ['출루율', r => (r.H + bb(r)) / r.PA, f3], ['장타율', r => tb(r) / r.AB, f3], ['삼진 비율', r => r.K / r.PA, pc, 1]];
  return h`<div class="row sp"><h2 class="grow">${pit ? '등판별 기록' : '경기별 기록'}</h2>${ys.length > 1 && h`<select id="mly" class="fit" data-go="mly" aria-label="연도">${ys.map(v => h`<option value="${v}" ${v === y ? 'selected' : ''}>${v}년</option>`)}</select>`}</div>
  ${pit ? bars(G, x => x[k].K, x => Math.max(0, x[k].outs - x[k].K), 6, x => `${md(x.d)} ${say(x[k])} 삼진 ${x[k].K}`) : bars(G, x => x[k].H, x => bb(x[k]), 16, x => `${md(x.d)} 안타 ${x[k].H} 사사구 ${bb(x[k])}`)}
  <p class="sub gleg"><i></i>${pit ? '삼진' : '안타'} <i class="pale"></i>${pit ? '그 밖의 아웃' : '볼넷·사구'} <span>숫자는 ${pit ? '삼진' : '안타'}, 아래는 월</span></p>
  <div class="mybx">${last && h`<div><small>최근 ${n}경기 ${nm}</small><b class="big">${show(val(last))}</b><small>${y}년 ${show(val(S0))}${d >= step ? ', 좋아지는 중' : ''}</small></div>`}<div><small>최고의 경기</small><b>${md(best.d)} ${best.opp}전</b><small>${[say(best[k]), more(best[k]).split(' · ').slice(0, 2).join(' · ')].filter(Boolean).join(' · ')}</small></div></div>
  ${A && ok(A) && ok(S0) && h`<table class="myt yr"><thead><tr><th class="name">지난해와 비교</th><th>${prev}년</th><th>${y}년</th></tr></thead><tbody>${CMP.map(([s, f, show, low]) => { const a = show(f(A)), b = show(f(S0)), up = a !== b && (low ? f(S0) < f(A) : f(S0) > f(A)); return h`<tr><td class="name">${s}</td><td>${a}</td><td>${up ? h`<small class="good">나아짐</small> <b>${b}</b>` : b}</td></tr>`; })}</tbody></table>`}
  <div class="cal past">${L.slice(0, 5).map(row)}</div>${L.length > 5 && fold('mlg', `이전 경기 ${L.length - 5}개 더 보기`, h`<div class="cal past">${L.slice(5).map(row)}</div>`)}`;
}
function vMe() {
  const bat = y => team(US, { ys: [y] }).bat, mates = players().filter(p => team(US).bat.some(r => r.name === p.name)), pid = isStaff() && D.players[S.mp] ? S.mp : D.players[ME.p] ? ME.p : isStaff() ? (mates.find(p => p.name === ME.name) || mates[0])?.id : '', p = D.players[pid];
  // 다른 선수의 마이 페이지는 운영진만 본다
  const pick = isStaff() && mates.length > 1 && h`<select class="pk" id="mp" data-go="mp" aria-label="선수 선택">${mates.map(x => h`<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${x.name}${x.id === ME.p ? ' (나)' : ''}</option>`)}</select>`;
  if (!p) return h`<div class="emp0">선수단과 연결되지 않았어요. 운영진에게 이름 연결을 부탁해 주세요.</div>`;
  const all = team(US).ys, arm1 = y => team(US, { ys: [y] }).pit, has = (f, y) => f(y).find(r => r.name === p.name), yp = all.filter(y => has(arm1, y)), pit = yp.length > 0 && (S.seg.mk === 'p' || !all.some(y => has(bat, y)));
  // 볼 해: 견줄 만큼 뛴 가장 최근 해, 없으면 마지막으로 뛴 해. 투수는 견줄 같은 조 기록이 있는 해만 따진다
  const C = pit ? My.PIT : My.BAT, src = pit ? arm1 : bat, ys = all.filter(y => has(src, y)), y = ys.find(k => C.ok(has(src, k)) && (!pit || pool(k, 'pit').n)) || ys[0], r = y && has(src, y);
  const g = games().find(x => x.d >= today() && !x.ex), v = g && vote(g.id, pid), w = g && win(g), W = owes(D.dues, [{ id: pid, ...p }])[0], mine = pid === ME.p;
  const go = mine && h`<div class="mygo">${g && h`<button data-a="tab" data-v="game"><small>${md(g.d)}(${dow(g.d)}) ${g.opp}전</small><b>${v ? VT[v.v] : w.st === 'pre' ? '투표 전' : '답 없음'}</b></button>`}${!deny.dues && h`<button data-a="tab" data-v="due"><small>내 회비</small><b class="${W ? 'warn' : ''}">${W ? won(W.amt) + ' 남음' : '밀린 돈 없음'}</b></button>`}</div>`;
  const top3 = r && (pit ? [[isFinite(r.era) ? r.era.toFixed(2) : '-', '방어율'], [ip(r.outs), '이닝'], [r.K, '삼진']] : [[f3(r.avg), '타율'], [r.HR, '홈런'], [r.RBI, '타점']]);
  const at = y ? spotOf(y, US, p.name) : [], gk = grpOf(at) || grpOf((p.pos || []).map(k => [k, 1])), head = h`${pick}<div class="myhd"><div><h2>${p.name}<span class="big">${p.no}</span></h2><p class="sub">${r ? `${y}년 ${r.G}경기 ${pit ? `${r.W}승 ${r.L}패` : `${r.PA}타석`}` : '아직 기록이 없어요'}</p></div>${r && h`<div class="myk">${top3.map(([a, b]) => h`<span><b class="big">${a}</b>${b}</span>`)}</div>`}</div>${go}${yp.length > 0 && seg('mk', [['b', '타자'], ['p', '투수']])}`;
  if (!r) return h`<div class="stk my">${head}</div>`;
  const P = pool(y, pit ? 'pit' : 'bat'), few = !C.ok(r), enough = !few && P.a.filter(C.ok).length >= (pit ? 15 : 20), unit = pit ? `${C.min / 3}이닝` : `${C.min}타석`;
  // 피홈런은 대부분 0개라 하나만 맞아도 뒤처져 보인다. 강점과 아쉬운 점에는 넣지 않는다
  const X = enough && My.standing(r, src(y), P.a, C), R = X ? X.rows : [], R1 = R.filter(x => x.k !== 'hr'), hi = R1.filter(x => x.top <= 33).sort((a, b) => a.top - b.top), lo = R1.filter(x => x.top >= 67).sort((a, b) => b.top - a.top), nm = a => a.slice(0, 2).map(x => x.s).join(', ');
  const peersAt = !pit && enough && gk ? P.a.filter(x => C.ok(x) && grpOf(spotOf(y, x.tm, x.name)) === gk) : [], best = peersAt.length >= 8 && Math.max(1, Math.round((1 + peersAt.filter(x => My.ops(x) > My.ops(r) + 1e-9).length) / peersAt.length * 100));
  const fmt = x => ({ d23: () => `${r.D + r.T}개`, rbi: () => r.RBI, run: () => r.R, sb: () => `${r.SB}개`, bb: () => pc(x.v), kk: () => pc(x.v), era: () => x.v.toFixed(2), whip: () => x.v.toFixed(2), pk: () => `${r.K}개`, pb: () => `${r.BB}개`, hb: () => `${r.HBP}개`, hr: () => `${r.HR}개`, lob: () => pc(x.v), ip: () => x.v.toFixed(1) })[x.k]?.() ?? f3(x.v), KB = pit ? window.KBOP : kbo(), K = enough && KB && My.similar(r, P.a, KB, pit ? '' : gk, C), b = K?.best, kind = pit ? '투수' : '타자';
  const line = q => pit ? [`방어율 ${q.era.toFixed(2)}`, `${q.W}승 ${q.L}패`, q.SV > 9 ? `${q.SV}세이브` : q.HD > 9 && `${q.HD}홀드`, `${ip(q.outs)}이닝`, `삼진 ${q.K}`].filter(Boolean).join(' · ') : `타율 ${f3(q.avg)} · 홈런 ${q.HR} · 도루 ${q.SB}`, role = q => pit ? { S: '선발 투수', R: '구원 투수' }[q.pos] || 'KBO 투수' : GN[q.pos] || 'KBO 타자';
  // 표에 쓰는 실제 숫자. KBO 방어율은 9이닝 기준으로 적는다
  const raw = (k, v, he) => k === 'era' ? (he ? v * 27 / 21 : v).toFixed(2) : k === 'oba' || k === 'avg' ? f3(v) : k === 'rbi' || k === 'sb' ? v.toFixed(2) : k === 'ip' ? v.toFixed(1) + '이닝' : k === 'hr' || k === 'hb' ? (v * 100).toFixed(1) + '%' : pc(v);
  // 전체가 리그 중간보다 아래면 가장 잘하는 항목을 앞에 세운다
  const lead = X && X.all.top > 50 && (hi[0] || R1.filter(x => x.top < 50).sort((a, b) => a.top - b.top)[0]), rest = hi.filter(x => x !== lead), W2 = pit ? [] : recent(US).bip.filter(x => x.n === p.name).map(x => x.w), by = myGames(p.name, pit);
  const where = at.length > 0 && !pit && h`<h3>뛴 자리</h3><div class="myps">${at.map(([k, n]) => h`<div><span>${KP[k]}</span><i style="width:${Math.round(n / at[0][1] * 100)}%"></i><b>${n}경기</b></div>`)}</div>${best && h`<p>${y}년 같은 조 ${GN[gk]} ${peersAt.length}명 중 <b>공격 상위 ${best}%</b></p>`}<p class="sub">기록지 타순표에 적힌 자리예요. 수비 기록은 아직 모으지 않아 자리만 보여 드려요.</p>`;
  const p4 = (W2.length > 0 || where) && h`<section class="stk p4">${W2.length > 0 && h`<h2>내 타구분포도</h2>${zmap(W2)}<div class="tr">${W2.length > 4 && h`<p>${tagRow(traits(W2))}</p><p>${traits(W2).text}</p>`}<p class="sub">최근 두 해 타구 ${W2.length}개 중 안타 ${W2.filter(isHit).length}개예요. 좌측과 우측은 포수가 보는 방향이고, 기록지의 수비 위치 기준이에요.${W2.length < 10 ? ' 10개 미만이라 참고만 하세요.' : ''}</p></div>`}${where}</section>`;
  const tabs = [X && ['1', '내 위치'], b && ['2', '닮은 선수'], by && ['3', pit ? '등판별' : '경기별'], p4 && ['4', W2.length ? '타구분포도' : '뛴 자리']].filter(Boolean), on = tabs.some(x => x[0] === S.seg.me) ? S.seg.me : tabs[0]?.[0];
  return h`<div class="stk my">${head}${X ? h`<section class="mysay">${lead ? h`<p>${lead.top <= 33 ? '가장 큰 강점' : '가장 나은 점'}</p><b>${lead.s} 팀 ${lead.rank}위, 리그 상위 ${lead.top}%</b>` : h`<p>${X.all.s} (${X.all.n} ${pit ? X.all.v.toFixed(2) : f3(X.all.v)})</p><b>팀 ${X.all.rank}위, 리그 상위 ${X.all.top}%</b>`}<p>${[rest.length && `${lead ? '또 다른 ' : ''}강점 ${nm(rest)}`, lo.length ? `아쉬운 점 ${nm(lo)}` : '뒤처지는 항목 없음', lead && `${X.all.n} 팀 ${X.all.rank}위`].filter(Boolean).join(' · ')}</p>${b && h`<button data-a="seg" data-v="2" data-p="me"><span>닮은 KBO 선수</span><b>${b.name}</b></button>`}</section>` : h`<div class="emp0">${few ? `${unit}부터 팀, 리그, KBO ${kind}와 견줘 드려요. 지금은 ${pit ? ip(r.outs) + '이닝' : r.PA + '타석'}이에요.` : `${y}년에는 견줄 같은 조 기록이 아직 부족해요.`}</div>`}
  ${tabs.length > 1 && h`<div class="seg segm" role="group" aria-label="보기 선택">${tabs.map(([v, t]) => h`<button data-a="seg" data-v="${v}" data-p="me" aria-pressed="${on === v}">${t}</button>`)}</div>`}<div class="g2 four ${X ? '' : 'few'}" data-on="${on}">
  ${X && h`<section class="stk p1"><h2>팀과 리그에서 내 위치</h2><div class="myax"><div class="ax hd"><span></span><span class="tr2"><em>열위</em><em>리그 중간</em><em>우위</em></span><span>팀 · 리그</span></div>${R.map(x => { const d = Math.max(-50, Math.min(50, 50 - x.top)); return h`<div class="ax"><span><b>${x.n}</b><small>${fmt(x)}</small></span><span class="tr2" role="img" aria-label="리그 상위 ${x.top}%"><i class="${x.top <= 33 ? 'up' : x.top >= 67 ? 'dn' : ''}" style="${d >= 0 ? `left:50%;width:${Math.max(d, 1.5)}%` : `right:50%;width:${-d}%`}"></i></span><span><b>${x.rank}위</b><small>상위 ${x.top}%</small></span></div>`; })}</div>
  <p class="sub">팀은 ${unit} 이상 ${X.T}명, 리그는 ${y}년 같은 조 ${P.n}팀의 ${unit} 이상 ${kind} ${X.P}명과 견줬어요.${pit ? ' 피홈런, 삼진, 볼넷, 사구 순위는 상대한 타자 한 명당 비율로 매기고, 위기 관리는 내보낸 주자 가운데 점수로 이어지지 않은 비율이에요.' : ' 홈런과 타점 순위는 타석당, 도루는 출루당, 득점은 출루했을 때 홈을 밟은 비율로 매겨요.'}</p></section>`}
  ${b && h`<section class="stk p2"><h2>나와 닮은 ${KB.year} KBO 선수</h2><div class="mykb"><p>${role(b)}</p><b>${b.name}</b><p>${line(b)}</p></div>
  ${radar(b.ax, p.name, b.name)}
  <p>${wa(b.like[0].s)} ${b.like[1].s}에서 가장 닮았고, ${eun(b.like[b.like.length - 1].s)} 달라요.</p>
  <p class="sub">숫자는 자기 리그에서 상위 몇 %인지예요. 바깥쪽일수록 앞서고, 안쪽 ${{ 6: '육각형', 7: '칠각형', 8: '팔각형' }[b.ax.length] || '도형'}이 리그 중간이에요.${pit ? '' : ' 선구안은 볼넷·사구를 얼마나 얻는지, 컨택은 삼진을 얼마나 적게 당하는지예요.'}</p>
  <details class="rt"><summary class="sub">표로 보기</summary><table class="myt"><thead><tr><th class="name">기록과 순위</th><th>${p.name}</th><th>${b.name}</th></tr></thead><tbody>${b.ax.map(x => h`<tr><td class="name">${x.n}</td><td><small>${raw(x.k, x.mv)}</small> 상위 ${x.me}%</td><td><small>${raw(x.k, x.hv, 1)}</small> 상위 ${x.he}%</td></tr>`)}</tbody></table></details>
  ${b.id && h`<div class="lnks"><a class="lnk" href="${nav1(b)}" target="_blank" rel="noopener">네이버 선수 페이지</a><a class="lnk" href="https://www.koreabaseball.com/Record/Player/${pit ? 'Pitcher' : 'Hitter'}Detail/Total.aspx?playerId=${b.id}" target="_blank" rel="noopener">KBO 공식 페이지</a></div>`}
  <h3>다음으로 닮은 ${kind}</h3><div class="chk uo mynx">${[...K.more, ...(pit ? ['S', 'R'].map(k => K.of(k)) : [K.same])].filter((q, i, a) => q && q.name !== b.name && a.findIndex(z => z?.name === q.name) === i).map((q, i) => h`<div><span><b>${who(q)}</b><small>${i < K.more.length ? role(q) : `${role(q)} 중에서 가장 닮음`} · ${pit ? `방어율 ${q.era.toFixed(2)} · 삼진 ${q.K}` : `타율 ${f3(q.avg)} · 홈런 ${q.HR}`}</small></span><small>닮은 점<br>${q.like.slice(0, 2).map(x => x.s).join(', ')}</small></div>`)}</div>
  <p class="sub">${pit ? `타자 ${r.BF}명을 상대한 기록` : `${r.PA}타석`}으로 견준 재미용 비교예요. 경기가 쌓이면 바뀔 수 있어요.</p>
  <details><summary class="sub">어떻게 견주나요</summary>${pit ? h`<p class="sub">사회인 리그와 KBO는 숫자 크기가 달라서, 각자 자기 리그 안에서 얼마나 앞서는지로 바꿔 견줘요. 방어율, 위기 관리, 피안타율, 피홈런, 삼진, 볼넷, 사구, 경기당 이닝 여덟 가지를 함께 봐요. 같은 조 투수들의 경기를 반으로 나눠 견줘 보니 삼진, 볼넷, 이닝은 다음 경기에도 비슷하게 나오고 점수, 안타, 홈런은 들쭉날쭉해서, 꾸준한 항목을 더 크게 반영해요. 승패와 세이브는 팀의 영향이 커서 넣지 않아요. 기록이 적으면 리그 평균을 타자 20명만큼 섞어 과장을 줄여요. 사회인 경기 방어율은 7이닝 기준이에요.</p><p class="sub">KBO 기록은 위키백과 선수 문서(CC BY-SA 4.0)의 ${KB.year}년 성적에, 거기 없는 30명을 네이버 스포츠 기록 화면을 보고 더한 것이에요. 타자 150명 이상을 상대한 ${K.n}명이고, 빠진 선수가 있을 수 있어요.</p>` : h`<p class="sub">사회인 리그와 KBO는 숫자 크기가 달라서, 각자 자기 리그 안에서 얼마나 앞서는지로 바꿔 견줘요. 타율, 2·3루타, 홈런, 타점, 득점, 도루, 볼넷·사구, 삼진 여덟 가지를 함께 봐요. 같은 조 타자들의 경기를 반으로 나눠 견줘 보니 타율, 삼진, 도루는 다음 경기에도 비슷하게 나오고 홈런, 득점, 볼넷은 들쭉날쭉해서, 꾸준한 항목을 더 크게 반영해요. 타석이 적은 기록은 리그 평균 ${My.MIN}타석을 섞어 과장을 줄여요. 타점은 타석당, 도루는 출루 한 번에 몇 개인지, 득점은 출루했을 때 홈을 밟은 비율로 봐요. 수비 기록은 없어서 자리만 보여 드려요.</p><p class="sub">${KB === window.KBO ? h`KBO 기록은 위키백과 선수 문서(CC BY-SA 4.0)의 ${KB.year}년 성적에, 거기 없는 11명을 네이버 스포츠 기록 화면을 보고 더한 것이에요. 300타석 이상 ${K.n}명이고, 빠진 선수가 있을 수 있어요.` : h`KBO 기록은 운영진이 ${md(KB.at)}에 넣은 ${KB.year}년 타자 ${K.n}명이에요.`}</p>`}</details></section>`}
  ${by && h`<section class="stk p3">${by}</section>`}${p4}</div></div>`;
}

/* ---------- 선수단 ---------- */
// 휴면과 학생을 정하는 화면. 누른 사람의 줄이 움직이지 않도록 이름 순서를 그대로 둔다
const past = p => (p.log || '').split(' ').filter(Boolean).map(x => { const [a, z] = x.split('~'), f = k => `${k.slice(2, 4)}년 ${+k.slice(5)}월`; return a === z ? f(a) : `${f(a)}~${a.slice(0, 4) === z.slice(0, 4) ? +z.slice(5) + '월' : f(z)}`; }).join(', ');
function vKind(y) {
  const by = k => players().filter(p => kindOf(p) === k), TX = { 휴면: '회비와 투표 미응답에서 빠져요', 학생: '회비는 일반과 같고, 학생이라는 표시는 이 메뉴에서만 보여요', 면제: '회비만 빠지고 투표는 그대로예요' };
  return h`<div class="cardx kn">${['휴면', '학생', '면제'].map(k => h`<div><b>${k} ${by(k).length}명</b><span>${by(k).map(p => p.name).join(', ') || '없음'}<small>${TX[k]}</small></span></div>`)}</div>
  <p class="sub">이름 옆을 누르면 바로 저장돼요. 휴면에서 돌아오면 일반이나 학생을 누르세요. 쉰 달은 휴면으로 남아 미납이 되지 않아요.</p>
  <div class="kl">${players().map(p => h`<div><span><b>${p.name}</b><small>${y ? `${y}년 출전 ${plays(y)[p.name] || 0}경기` : ''}</small></span>${kindSeg(p)}${(p.rest || p.log) && h`<div class="rs">${p.rest && h`<label>휴면 시작한 달<input type="month" id="rs_${p.id}" data-go="prest" data-p="${p.id}" value="${p.rest}"></label>`}${p.log && h`<small>지난 휴면: ${past(p)}</small>`}</div>`}</div>`)}</div>`;
}
function vMan() {
  const y = team(US).ys[0], T = team(US, { ys: y ? [y] : null }), kd = S.seg.man === '2' && players().length > 0;
  return h`<div class="stk">${isHead() && !players().length && h`<div class="cardx"><h3>지금까지 쓰던 자료 넣기</h3><p class="sub">받은 자료 파일(rubberducks-data.json)을 고르면 선수단, 경기, 기록이 한 번에 들어가요.</p><input type="file" id="dbfile" accept="application/json,.json" aria-label="자료 파일"></div>`}<div class="row sp"><div class="grow"><h2>선수단 ${players().length}명</h2>${players().length > 0 && h`<p class="sub">${KIND.filter(k => k !== '학생').map(k => [k, players().filter(p => kindShow(p) === k).length]).filter(([k, n]) => n || k === '일반').map(([k, n]) => `${k} ${n}`).join(' · ')}</p>`}</div><button data-a="padd">+ 선수 추가</button></div>${players().length > 0 && seg('man', [['1', '명단'], ['2', '휴면·학생']])}
  ${kd && vKind(y)}${!kd && h`<div class="mg">${restLast(players(), '9999').map(p => { const r = T.bat.find(x => x.name === p.name), a = attend(p.id), st = D.staff[p.id] || {}, n = benched(p.id, '9999'), sick = st.st && st.st !== '정상' ? st.st : '';
    if (S.ed === p.id) return h`<div class="cardx"><div class="row sp"><h3>${p.name}</h3><button data-a="ped" data-v="">닫기</button></div><div class="f2"><label>이름<input id="p_name" data-f="p_name" value="${S.f.p_name ?? p.name}"></label><label>등번호<input id="p_no" data-f="p_no" value="${S.f.p_no ?? p.no}"></label></div><div><p class="sub">가능 포지션 (누른 순서대로 우선)</p><div class="poss">${POS.map(k => h`<button data-a="ppos" data-v="${k}" data-p="${p.id}" aria-pressed="${(p.pos || []).includes(k)}">${KP[k]}</button>`)}</div></div><div><p class="sub">회원 구분</p>${kindSeg(p)}</div>${p.rest && h`<label>휴면을 시작한 달<input type="month" id="p_rest" data-f="p_rest" value="${S.f.p_rest ?? p.rest}"></label>`}<div><p class="sub">상태 (운영진만 봐요)</p><div class="poss">${['정상', '부상', '휴식'].map(k => h`<button data-a="pst" data-v="${k}" data-p="${p.id}" aria-pressed="${(st.st || '정상') === k}">${k}</button>`)}</div></div><label>메모 (운영진만 봐요)<input id="p_note" data-f="p_note" value="${S.f.p_note ?? st.note ?? ''}"></label><div class="row sp"><button data-a="poff" data-v="${p.id}">${S.arm === p.id ? '한 번 더 누르면 명단에서 빠져요' : '명단에서 빼기'}</button><button class="pri" data-a="psv" data-v="${p.id}">저장</button></div></div>`;
    return h`<button data-a="ped" data-v="${p.id}"><span class="nm">${p.name}<small>${p.no}</small>${kindShow(p) !== '일반' && h`<i class="kt">${kindShow(p)}</i>`}</span><small>${(p.pos || []).map(k => KP[k].replace('수', '')).join('·') || '포지션 미입력'}</small><small>${r ? `${r.G}경기 ${r.PA}타석` : '기록 없음'}${r ? h`<span class="wide"> · 경기당 ${(r.PA / r.G).toFixed(1)}</span>` : ''}${a.y ? ` · 참석 ${a.y} 선발 ${a.s}` : ''}</small>${(sick || n > 0) && h`<small class="warn">${[sick, n > 1 ? `${n}경기 연속 대기` : n ? '직전 경기 대기' : ''].filter(Boolean).join(' · ')}</small>`}${st.note && h`<small>메모: ${st.note}</small>`}</button>`; })}</div>`}${!kd && h`<p class="sub">선수를 누르면 고칠 수 있어요. 타석은 ${y ? y + '년' : ''} 기록, 참석과 선발은 이 앱에서 라인업을 공개한 경기부터 세요.</p>`}</div>`;
}

/* ---------- 유니폼 신청: 키와 몸무게가 있어 운영진만 읽고 쓴다 ---------- */
const orders = sent => list('uniform').filter(o => !!o.sent === sent).sort((a, b) => sent ? b.sent.localeCompare(a.sent) || b.at - a.at : a.at - b.at);
// 쓰고 있는 배번 → 쓰는 사람. 본인 번호는 빼고 본다.
const usedNo = (name = '', id = '') => { const m = new Map(); players().forEach(p => p.no && norm(p.name) !== norm(name) && m.set(String(p.no), p.name)); list('uniform').forEach(o => o.no && o.id !== id && norm(o.name) !== norm(name) && !m.has(o.no) && m.set(o.no, o.name + ' 신청')); return m; };
const pickNo = (o, id) => { const u = usedNo(o.name, id); return [o.no1, o.no2].find(n => n && !u.has(n)) || ''; };
const issues = o => { const u = usedNo(o.name, o.id), want = [o.no1, o.no2].filter(Boolean), miss = Uniform.missing(o), a = []; if (o.no && u.has(o.no)) a.push(`배번 ${o.no}(${u.get(o.no)}): 이미 쓰는 번호예요`); if (!o.no && want.length) { miss.splice(miss.indexOf('배번'), 1); a.push(`희망 배번 ${want.map(n => `${n}(${u.get(n) || '확인 필요'})`).join(', ')}: 이미 쓰는 번호예요`); } if (miss.length) a.push(`빠진 항목: ${miss.join(', ')}`); return a; };
const ready = () => orders(false).filter(o => !issues(o).length);
const uLine = o => [[o.cm && o.cm + 'cm', o.kg && o.kg + 'kg'].filter(Boolean).join(' '), o.top && '상의 ' + o.top, o.arm && '겨트 ' + o.arm, o.bot && '하의 ' + o.bot, [o.fit, o.style].filter(Boolean).join(' '), o.quilt && '누빔 ' + o.quilt, o.hook && '고리 ' + o.hook, o.cap && '모자 ' + o.cap, o.back, o.brim && '챙 ' + o.brim, o.capno && '모자 배번 ' + o.capno, o.logo && '헬멧 로고 ' + o.logo].filter(Boolean).join(' · ');
function uRow(o) {
  const bad = o.sent ? [] : issues(o), open = S.ed === o.id, on = players().some(p => norm(p.name) === norm(o.name));
  return h`<div><span><b>${o.name || '이름 없음'} <span class="sub">${o.no}</span></b><small>${uLine(o) || '아직 적은 내용이 없어요.'}</small>${!o.sent && o.no && o.no === o.no2 && o.no1 && o.no1 !== o.no2 && h`<small>1지망 ${o.no1}번은 이미 쓰고 있어 2지망으로 정했어요.</small>`}${bad.map(x => h`<small class="warn">${x}</small>`)}${o.sent && h`<small>${md(o.sent)} 업체 전달</small>`}</span><button data-a="ued" data-v="${open ? '' : o.id}" aria-expanded="${open}">${open ? '닫기' : '고치기'}</button>
  ${open && h`<div class="cardx" style="flex:1 0 100%"><div class="f2">${Uniform.FIELDS.map(f => { const v = S.f['u_' + f.k] ?? o[f.k] ?? '', id = 'u_' + f.k; return h`<label>${f.t}${f.k === 'kg' ? ' (kg)' : f.k === 'cm' ? ' (cm)' : ''}${f.o ? h`<select id="${id}" data-f="${id}">${['', ...f.o].map(x => h`<option value="${x}" ${x === v ? 'selected' : ''}>${x || '선택'}</option>`)}</select>` : h`<input id="${id}" data-f="${id}" value="${v}" placeholder="${f.k === 'quilt' ? '없음 또는 위치' : ''}">`}</label>`; })}</div><div class="row sp"><button data-a="udel" data-v="${o.id}">${S.arm === o.id ? '한 번 더 누르면 지워져요' : '신청 삭제'}</button><button class="pri" data-a="usv" data-v="${o.id}">저장</button></div></div>`}
  ${!open && (o.sent || (!on && o.name && o.no && !bad.length)) && h`<div class="row" style="flex:1 0 100%">${!on && o.name && o.no && !bad.length && h`<button data-a="uadd" data-v="${o.id}">선수단에 추가</button>`}${o.sent && h`<button data-a="uback" data-v="${o.id}">전달 전으로</button>`}</div>`}</div>`;
}
/* ---------- 취합: 단톡 투표와 유니폼 답장을 한 칸에서 받는다 ---------- */
function votePreview(g) {
  const { items, unknown, changed, assumed } = S.vp, by = v => items.filter(x => x.v === v), diff = g ? items.filter(x => { const o = vote(g.id, x.p); return o && o.v !== x.v; }) : [];
  return h`<div class="cardx" id="vprev"><h3>${g ? `${md(g.d)} ${g.opp}전에 ${items.length}명을 넣을까요?` : '넣을 경기를 먼저 추가해 주세요'}</h3>${g?.ex && h`<p class="warn">지금 고른 경기는 예시예요. 실제 경기를 추가한 뒤 골라 주세요.</p>`}
  <div class="names">${Object.entries(VT).map(([k, t]) => by(k).length > 0 && h`<p><b>${t} ${by(k).length}</b>${by(k).map(x => pn(x.p) + (x.m ? `(${x.m})` : '')).join(', ')}</p>`)}</div>
  ${assumed > 0 && h`<p class="warn">참석인지 불참인지 적혀 있지 않은 ${assumed}명은 참석으로 봤어요.</p>`}${changed.length > 0 && h`<p class="warn">답이 두 번 나와 나중 것으로 넣었어요: ${changed.map(pn).join(', ')}</p>`}${diff.length > 0 && h`<p class="warn">저장된 답과 달라요: ${diff.map(x => `${pn(x.p)} ${VT[vote(g.id, x.p).v]} → ${VT[x.v]}`).join(', ')}</p>`}${unknown.length > 0 && h`<p class="warn">선수단에 없는 이름이라 빠져요: ${unknown.join(', ')}</p>`}
  <div class="row sp"><button data-a="vcancel">취소</button><button class="pri" data-a="vsave" ${g && items.length ? '' : 'disabled'}>저장</button></div></div>`;
}
function vCollect() {
  const g = cur(), c = g && tally(g), a = orders(false), done = orders(true), ok = ready(), logo = ok.filter(o => o.logo === 'O').length;
  return h`${vLogins()}${seg('col', [['1', '경기 투표'], ['3', `모임·기타 ${pollsOn().length}`], ['2', `유니폼 ${a.length}`]], 1)}<div class="stk ${S.seg.col === '3' ? 'nomo' : ''}" style="margin-bottom:18px"><h2>받은 답 붙여 넣기</h2><p class="sub">단톡 투표 결과나 답글, 유니폼 답장을 그대로 넣으세요. 어느 쪽인지 알아서 나눠요. 투표와 유니폼은 따로 넣어 주세요.</p><textarea id="upaste" data-f="upaste" aria-label="받은 답" style="min-height:72px">${S.f.upaste ?? ''}</textarea><div class="row"><button class="pri" data-a="cparse">정리하기</button></div>${S.vp && votePreview(g)}</div>
  <div class="g2 two three" data-on="${S.seg.col}"><section class="stk p1"><h2>경기 투표</h2>${g ? h`${strip(g, 1)}${counts(c)}<div class="names">${[['yes', '참석'], ['no', '불참'], ['maybe', '미정'], ['none', '미응답']].map(([k, t]) => c[k].length > 0 && h`<p><b>${t}</b>${c[k].map(p => p.name + (vote(g.id, p.id)?.m ? `(${vote(g.id, p.id).m})` : '')).join(', ')}</p>`)}</div><div class="row"><button class="pri" data-a="msg" data-v="ask">투표 요청 문구</button><button data-a="msg" data-v="who">취합 결과 문구</button></div>` : h`${nogame()}<button data-a="tab" data-v="game">경기 추가하러 가기</button>`}</section>
  <section class="stk p3">${vPolls()}</section>
  <section class="stk p2"><h2>유니폼 신청 ${a.length}명</h2>${a.length ? h`<div class="chk uo">${a.map(uRow)}</div>` : h`<div class="emp0">아직 들어온 신청이 없어요. 양식을 보내고 받은 답장을 위에 붙여 넣으세요.</div>`}
  ${a.length > 0 && h`<p class="sub">${ok.length ? `${ok.length}명 전달 가능${logo ? `, 헬멧 로고 추가금 ${won(logo * Uniform.FEE)}` : ''}.` : ''}${a.length > ok.length ? ` 확인이 필요한 ${a.length - ok.length}명은 전달 문구에서 빠져요.` : ''}</p>`}
  <div class="row"><button class="${ok.length ? '' : 'pri'}" data-a="msg" data-v="uform">신청 양식</button><button data-a="unew">직접 적기</button>${ok.length > 0 && h`<button class="pri" data-a="msg" data-v="uven">업체 전달 문구</button><button data-a="msg" data-v="uxls">엑셀용 표</button><button data-a="usent">${ok.length}명 전달 완료로 표시</button>`}</div>
  ${done.length > 0 && h`<h3>전달한 신청 ${done.length}명</h3><div class="chk uo">${done.map(uRow)}</div>`}<p class="sub">신청 내용은 운영진만 볼 수 있어요. 유니폼을 받은 뒤 삭제하면 키와 몸무게도 함께 지워져요.</p></section></div>`;
}

/* ---------- 총무 ---------- */
// dues에는 월 회비(문서 이름이 2026-12)와 리그비·벌금({ kind, title, d, amount, who, paid })이 함께 있다. 낸 사람 수 × 금액으로 세는 방법이 같다
const { isYm } = Bank, got = d => (d.amount || 0) * Object.values(d.paid || {}).filter(x => x === 'y').length, n0 = n => Math.round(n).toLocaleString('ko-KR');
const bills = () => list('dues').filter(d => !isYm(d.id)).sort((a, b) => b.d.localeCompare(a.d) || a.title.localeCompare(b.title, 'ko'));
const cashOf = (du, le) => { const led = L(0, le).sort((a, b) => b.d.localeCompare(a.d)), f = t => sum(led.filter(x => x.t === t), x => x.amt), a = L(0, du), o = { led, dt: sum(a.filter(d => isYm(d.id)), got), bt: sum(a.filter(d => !isYm(d.id)), got), inn: f('in'), out: f('out') }; return { ...o, all: o.dt + o.bt + o.inn - o.out }; }, cash = () => cashOf(D.dues, D.ledger);
// 그 달의 상태: y 납부, x 면제, z 휴면, n 미납, 빈칸은 아직 오지 않은 달
const duesOf = (p, du) => Notify.duesOf(p, du, today());
// 밀린 돈: 금액이 정해진 회비, 리그비, 벌금 가운데 아직 안 들어온 것
const owes = (du = D.dues, P = players()) => Notify.owes(du, P, today());
function oweTable(a = owes()) {
  if (!a.length) return h`<p class="good">밀린 돈이 없어요.</p>`; const K = ['회비', '리그비', '벌금', '기타'].filter(k => a.some(o => o.w.some(x => x.k === k))), many = k => k === '회비' || new Set(a.flatMap(o => o.w.filter(x => x.k === k).map(x => x.t))).size > 1, s = (o, k) => sum(o.w.filter(x => x.k === k), x => x.amt);
  return h`<table class="ow"><thead><tr><th class="name">이름</th>${K.map(k => h`<th>${k}</th>`)}<th>합계</th></tr></thead><tbody>${a.map(o => h`<tr class="${o.p.id === ME.p ? 'me' : ''}"><td class="name">${o.p.name}<small>${o.w.filter(x => many(x.k)).map(x => x.t).join(', ')}</small></td>${K.map(k => h`<td>${s(o, k) ? n0(s(o, k)) : '-'}</td>`)}<td class="hot">${n0(o.amt)}</td></tr>`)}</tbody><tfoot><tr><td class="name">${a.length}명</td>${K.map(k => h`<td>${n0(sum(a, o => s(o, k)))}</td>`)}<td class="hot">${n0(sum(a, o => o.amt))}</td></tr></tfoot></table>`;
}
// 한 해의 이월금, 수입, 지출. 회비는 몇 월 회비인지로, 리그비와 벌금은 들어온 날(at)로 나눈다
const SUMS = '월 합계', came = () => list('dues').filter(d => !isYm(d.id) && d.amount > 0).flatMap(d => Object.entries(d.paid || {}).filter(([, v]) => v === 'y').map(([p]) => ({ d: d.at?.[p] || d.d, b: d.id, n: d.title, amt: d.amount })));
const years = () => [...new Set([...list('dues').filter(d => isYm(d.id) && d.amount > 0 && (d.id <= ym0() || got(d))).map(d => d.id), ...came().map(x => x.d), ...list('ledger').map(x => x.d)].map(d => d.slice(0, 4)))].sort().reverse();
const yearNow = () => { const ys = years(), y = today().slice(0, 4); return ys.includes(S.dy) ? S.dy : ys.find(k => k <= y) || ys[0] || y; };
function yearOf(y) {
  const { led } = cash(), M = list('dues').filter(d => isYm(d.id)), C = came(), inY = d => d.slice(0, 4) === y, first = x => x.c === '이월금' && x.t === 'in', all = a => sum(a, x => x.amt), g = {};
  const mo = Array.from({ length: 12 }, (_, i) => { const k = `${y}-${p2(i + 1)}`, l = led.filter(x => x.d.slice(0, 7) === k); return { k, du: sum(M.filter(d => d.id === k), got), et: all(C.filter(x => x.d.slice(0, 7) === k)) + all(l.filter(x => x.t === 'in' && !first(x))), out: all(l.filter(x => x.t === 'out')) }; });
  C.filter(x => inY(x.d)).forEach(x => { const o = g[x.b + x.d.slice(0, 7)] ||= { d: x.d, t: 'in', n: x.n, k: 0, amt: 0 }; o.k++; o.amt += x.amt; if (x.d > o.d) o.d = x.d; });
  return { carry: sum(M.filter(d => d.id < y), got) + all(C.filter(x => x.d < y)) + sum(led.filter(x => x.d < y || inY(x.d) && first(x)), x => x.t === 'in' ? x.amt : -x.amt), mo, inn: sum(mo, x => x.du + x.et), out: sum(mo, x => x.out), sums: led.filter(x => inY(x.d) && x.c === SUMS),
    rows: [...led.filter(x => inY(x.d) && x.c !== SUMS).map(x => ({ d: x.d, t: x.t, n: x.c, m: x.m, amt: x.amt })), ...Object.values(g).map(x => ({ ...x, m: `${x.k}명 입금` }))].sort((a, b) => b.d.localeCompare(a.d)) };
}
const yearLine = y => { const o = yearOf(y); return h`<p class="sub">${y}년 이월금 ${won(o.carry)} + 수입 ${won(o.inn)} - 지출 ${won(o.out)}</p>`; };
const PAY = { y: '입금', n: '미입금', x: '면제' }, billOf = d => { const c = { y: [], n: [], x: [] }; players().filter(p => d.who.includes(p.id)).forEach(p => c[d.paid?.[p.id] || 'n'].push(p)); return c; };
// 팀원이 보는 회비 화면. 총무가 쓰던 현황표와 같은 차례로, 보기만 한다
function vDues() {
  if (deny.dues || deny.ledger) return h`<div class="emp0">회비 화면을 준비하고 있어요. 운영진이 열면 여기서 볼 수 있어요.</div>`;
  const ys = years(), B = bills(); if (!ys.length && !B.length) return h`<div class="emp0">아직 정리한 회비 내역이 없어요.</div>`;
  const y = yearNow(), Y = yearOf(y), W = owes(), my = W.find(o => o.p.id === ME.p), MK = { y: '✓', n: '미', x: '면', z: '휴', '': '·' }, NM = { y: '납부', n: '미납', x: '면제', z: '휴면', '': '아직' }, mon = Array.from({ length: 12 }, (_, i) => D.dues[`${y}-${p2(i + 1)}`]?.amount > 0 ? { id: `${y}-${p2(i + 1)}`, ...D.dues[`${y}-${p2(i + 1)}`] } : null);
  const by = {}; Y.rows.filter(x => x.t === 'out').forEach(x => by[x.n] = (by[x.n] || 0) + x.amt); const act = Y.mo.filter(x => x.du || x.et || x.out), fees = [...new Set(mon.filter(Boolean).map(d => d.amount))];
  return h`<div class="row sp" style="margin-bottom:14px"><div class="money grow"><p class="sub">남은 돈</p><b class="big">${won(cash().all)}</b>${yearLine(y)}</div>${ys.length > 1 && h`<select id="dy" class="fit" data-go="dy" aria-label="연도">${ys.map(k => h`<option value="${k}" ${k === y ? 'selected' : ''}>${k}년</option>`)}</select>`}</div>
  ${seg('due', [['1', '납부 현황'], ['2', '출납부']], 1)}<div class="g2 two" data-on="${S.seg.due}"><section class="stk p1">
    ${D.players[ME.p] && h`<div class="cardx"><p><b>${pn(ME.p)}</b> 님: ${my ? h`<b class="warn">${my.w.map(x => `${x.t} ${won(x.amt)}`).join(', ')}이 아직 확인되지 않았어요</b>` : '밀린 돈이 없어요'}</p></div>`}
    <h3>미입금 현황</h3>${oweTable(W)}
    ${mon.some(Boolean) && h`<h3>${y}년 회비${fees.length === 1 ? ` (한 달 ${won(fees[0])})` : ''}</h3><table class="mx"><thead><tr><th class="name">이름</th>${mon.map((d, i) => h`<th>${i + 1}</th>`)}</tr></thead><tbody>${players().map(p => h`<tr class="${p.id === ME.p ? 'me' : ''}"><td class="name">${p.name}</td>${mon.map(d => { const v = d ? duesOf(p, d) : ''; return h`<td><i class="${v}" title="${NM[v]}" aria-label="${NM[v]}">${MK[v]}</i></td>`; })}</tr>`)}</tbody></table><p class="sub">✓ 납부 · 미 미납 · 면 면제 · 휴 휴면</p>`}
    ${B.filter(d => d.d.slice(0, 4) >= y || billOf(d).n.length).map(d => { const c = billOf(d); return h`<div class="cardx"><h3>${d.title}</h3>${d.amount > 0 ? h`<p>1인 ${won(d.amount)} · 입금 <b>${c.y.length}명</b> · 미입금 <b>${c.n.length}명</b></p><div class="names">${['n', 'y', 'x'].map(k => c[k].length > 0 && h`<p><b>${PAY[k]}</b>${c[k].map(p => p.name).join(', ')}</p>`)}</div>` : h`<p class="sub">금액은 아직 정하지 않았어요.</p><div class="names"><p><b>대상 ${d.who.length}명</b>${players().filter(p => d.who.includes(p.id)).map(p => p.name).join(', ')}</p></div>`}</div>`; })}</section>
  <section class="stk p2"><h2>출납부</h2>
    ${act.length > 0 && h`<table class="mt"><thead><tr><th class="name">${y}년</th><th>회비</th><th>기타</th><th>합계</th><th>지출</th></tr></thead><tbody>${act.map(x => h`<tr><td class="name">${+x.k.slice(5)}월</td><td>${n0(x.du)}</td><td>${n0(x.et)}</td><td>${n0(x.du + x.et)}</td><td>${n0(x.out)}</td></tr>`)}</tbody><tfoot><tr><td class="name">합계</td><td>${n0(sum(act, x => x.du))}</td><td>${n0(sum(act, x => x.et))}</td><td>${n0(Y.inn)}</td><td>${n0(Y.out)}</td></tr></tfoot></table>`}
    ${Y.rows.length > 0 && h`<h3>내역</h3>${Object.keys(by).length > 0 && h`<p class="sub">지출 항목: ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${won(v)}`).join(' · ')}</p>`}<div class="cal past">${Y.rows.map(x => h`<div><span class="cal-d"><b>${md(x.d)}</b></span><span class="cal-m"><b>${x.n}</b>${x.m && h`<small>${x.m}</small>`}</span><span class="cal-s"><b class="${x.t === 'in' ? 'good' : ''}">${x.t === 'in' ? '+' : '-'}${won(x.amt)}</b></span></div>`)}</div>`}
    ${Y.sums.length > 0 && h`<p class="sub">${[['out', '지출'], ['in', '기타 수입']].map(([k, t]) => [Y.sums.filter(x => x.t === k).map(x => +x.d.slice(5, 7)), t]).filter(([a]) => a.length).map(([a, t]) => `${span3(a)}월 ${t}`).join(', ')}은 달별 합계만 있어요.</p>`}${!act.length && !Y.rows.length && h`<div class="emp0">아직 적은 내역이 없어요.</div>`}</section></div>`;
}
const span3 = a => { const s = [...new Set(a)].sort((x, y) => x - y); return s.length > 1 ? `${s[0]}~${s[s.length - 1]}` : s[0]; };

/* ---------- 총무: 리그비·벌금 ---------- */
function vBills() {
  const B = bills(), d = B.find(x => x.id === S.bl) || B.find(x => billOf(x).n.length) || B[0], W = owes(), sel = (id, a, v) => h`<select id="${id}" data-f="${id}">${a.map(k => h`<option ${k === v ? 'selected' : ''}>${k}</option>`)}</select>`;
  const all = h`<h2 style="margin-top:14px">전체 미입금 현황</h2>${oweTable(W)}${W.length > 0 && h`<button data-a="msg" data-v="owe">미입금 안내 문구</button>`}`, top = h`<div class="row sp"><h2 class="grow">리그비·벌금</h2><button data-a="form" data-v="${S.form === 'bill' ? '' : 'bill'}">${S.form === 'bill' ? '닫기' : '+ 새로 만들기'}</button></div>`;
  if (S.form === 'bill') return h`${top}<div class="cardx"><div class="f2"><label>종류${sel('c_k', ['리그비', '벌금', '기타'], S.f.c_k || '리그비')}</label><label>1인 금액<input type="number" inputmode="numeric" id="c_a" data-f="c_a" value="${S.f.c_a ?? ''}" placeholder="나중에 정해도 돼요"></label><label class="full">이름<input id="c_t" data-f="c_t" value="${S.f.c_t ?? ''}" maxlength="30" placeholder="예: 2027 에코킹리그 리그비"></label></div><button class="pri" data-a="cmake">만들고 사람 고르기</button></div>${all}`;
  if (!d) return h`${top}<div class="emp0">리그비나 벌금처럼 따로 걷는 돈을 만들어 두면 입금과 미입금을 표시할 수 있어요.</div>${all}`;
  const c = billOf(d), ed = S.form === 'who';
  return h`${top}${B.length > 1 && h`<select id="bl" data-go="bl" aria-label="걷는 돈">${B.map(x => h`<option value="${x.id}" ${x.id === d.id ? 'selected' : ''}>${x.title}${x.amount > 0 ? billOf(x).n.length ? ` (미입금 ${billOf(x).n.length}명)` : ' (완료)' : ''}</option>`)}</select>`}<div class="cardx"><h3>${d.title}</h3><label>1인 금액<div class="row" style="flex-wrap:nowrap"><input type="number" inputmode="numeric" id="camt" data-f="camt" value="${S.f.camt ?? (d.amount || '')}"><button data-a="camt" data-v="${d.id}">저장</button></div></label>
  ${d.amount > 0 ? h`<p><b>입금 ${c.y.length}명</b> · 미입금 ${c.n.length}명${c.x.length ? ` · 면제 ${c.x.length}명` : ''}</p><p>걷힌 돈 <b>${won(got(d))}</b> / 걷을 돈 ${won((c.y.length + c.n.length) * d.amount)}</p>` : h`<p class="warn">1인 금액을 저장하면 입금을 표시할 수 있어요.</p>`}</div>
  <div class="dues">${ed ? players().map(p => { const on = d.who.includes(p.id); return h`<button class="${on ? 'y' : ''}" data-a="cwho" data-v="${p.id}" data-p="${d.id}" aria-pressed="${on}">${p.name}<small>${on ? '대상' : '빠짐'}</small></button>`; }) : players().filter(p => d.who.includes(p.id)).map(p => { const v = d.paid?.[p.id]; return h`<button class="${v || ''}" data-a="paid" data-v="${p.id}" data-p="${d.id}">${p.name}<small>${PAY[v || 'n']}</small></button>`; })}</div>
  <p class="sub">${ed ? '누르면 대상에 넣거나 빼요. 이미 입금으로 표시한 사람은 뺄 수 없어요.' : '누를 때마다 미입금, 입금, 면제 순으로 바뀌어요.'}</p><div class="row"><button data-a="form" data-v="${ed ? '' : 'who'}" class="${ed ? 'pri' : ''}">${ed ? '다 골랐어요' : '대상 고치기'}</button>${!ed && [h`<button data-a="msg" data-v="bill" data-p="${d.id}" ${c.n.length && d.amount > 0 ? '' : 'disabled'}>안내 문구</button>`, c.n.length > 0 && d.amount > 0 && nbtn('due:' + d.id), h`<button data-a="cdel" data-v="${d.id}">${S.arm === d.id ? '한 번 더 누르면 삭제' : '삭제'}</button>`]}</div>${all}`;
}

/* ---------- 기존 현황 넣기: 총무가 쓰던 표를 옮긴 파일(이름으로 적혀 있다) ---------- */
function mplan() {
  const j = S.mf.j, by = Object.fromEntries(players().map(p => [p.name, p])), miss = new Set(), lost = new Set(), out = {}, fresh = [], again = D.staff._bank?.closed, only = {}, ids = (a, must) => (a || []).map(n => { if (!by[n]) (must ? lost : miss).add(n); return by[n]?.id; }).filter(Boolean), outside = players().filter(p => !j.names.includes(p.name));
  // 현황표에는 있고 선수단에는 없는 회원(휴면 등)을 새로 넣는다. 뺀 선수와 이름이 같으면 그 선수를 되살린다
  (j.add || []).filter(n => !by[n]).forEach(n => { const o = list('players').find(p => p.name === n), { off, ...p } = o || { id: 'n' + hash(n), name: n, no: '', pos: [] }; by[n] = p; fresh.push(n); const { id, ...d } = p; out['players/' + id] = d; });
  ids(j.names);
  for (const [k, m] of Object.entries(j.months)) { const paid = Object.fromEntries(outside.filter(p => !(j.rest?.[p.name] <= k)).map(p => [p.id, 'x'])); ids(m.x).forEach(i => paid[i] = 'x'); ids(m.y, 1).forEach(i => paid[i] = 'y'); only[k] = { amount: j.fee, paid: { ...paid } };
    const bank = again && D.dues[k]?.bank; if (bank) Object.values(bank).forEach(b => paid[b.p] = 'y'); out['dues/' + k] = { amount: j.fee, paid, set: ids(m.y), ...(bank ? { bank } : {}) }; } // 다시 넣을 때는 그 사이 통장으로 들어온 납부를 지킨다. set은 현황에서 온 납부로, 뒤에 넣는 통장 입금과 같은 돈으로 보지 않는다
  j.bills.forEach(({ id, y, ...b }) => { const o = D.dues[id]; out['dues/' + id] = { ...b, amount: b.amount || o?.amount || 0, who: [...new Set([...ids(b.who, 1), ...Object.keys(o?.paid || {})])], paid: { ...o?.paid, ...Object.fromEntries(ids(y, 1).map(i => [i, 'y'])) }, ...(o?.bank ? { bank: o.bank } : {}), ...(o?.at ? { at: o.at } : {}) }; });
  j.ledger.forEach(({ id, ...x }) => out['ledger/' + id] = x);
  const P = {}; Object.entries(j.log || {}).forEach(([n, v]) => { const p = by[n]; if (p && !(p.log || '').split(' ').includes(v)) P[p.id] = { ...p, log: [p.log, v].filter(Boolean).join(' ') }; }); Object.entries(j.rest || {}).forEach(([n, v]) => { const p = by[n]; if (p && !(p.rest && p.rest <= v)) P[p.id] = { ...(P[p.id] || p), rest: v }; });
  Object.values(P).forEach(({ id, ...p }) => out['players/' + id] = p); ids(j.free).forEach(i => { if (!D.staff[i]?.free) out['staff/' + i] = { ...D.staff[i], free: true }; });
  const b = D.staff._bank || {}; out['staff/_bank'] = { ...b, closed: { d: j.made, bal: j.bal }, ...(b.last > j.made ? {} : { last: j.made, bal: j.bal }), at: today() };
  const left = list('ledger').filter(x => x.d <= j.made && !out['ledger/' + x.id] || /^s\d/.test(x.id) && !out['ledger/' + x.id]), prev = left.filter(x => /^s\d/.test(x.id)), old = left.filter(x => !prev.includes(x)), nd = { ...D.dues }, nl = { ...D.ledger }, np = { ...D.players }; [...prev, ...(S.mf.wipe ? old : [])].forEach(x => delete nl[x.id]);
  Object.entries(out).forEach(([k, v]) => { const [c, id] = k.split('/'); if (c === 'dues') nd[id] = v; if (c === 'ledger') nl[id] = v; if (c === 'players') np[id] = v; });
  const mine = Object.fromEntries(j.bills.map(b => [b.id, Object.fromEntries((b.y || []).map(n => [by[n]?.id, 'y']))])), upto = Object.fromEntries(Object.entries(nd).filter(([k, d]) => isYm(k) ? k <= j.made.slice(0, 7) : d.d <= j.made).map(([k, d]) => [k, only[k] || (mine[k] ? { ...d, paid: mine[k] } : d)])), PL = L(0, np).filter(p => !p.off).sort((a, z) => a.name.localeCompare(z.name, 'ko'));
  const flip = Object.keys(j.months).flatMap(k => { const o = D.dues[k], n = out['dues/' + k]; return o ? PL.filter(p => (o.paid?.[p.id] || '') !== (n.paid[p.id] || '')).map(p => [k, p, o.paid?.[p.id], n.paid[p.id] || (resting(p, k) ? 'z' : 'n')]) : []; });
  return { j, out, old, prev, fresh, again, miss: [...miss].filter(n => !lost.has(n)), lost: [...lost], sum: cashOf(upto, Object.fromEntries(Object.entries(nl).filter(([, x]) => x.d <= j.made))), W: owes(upto, PL), flip };
}
function vSheet() {
  const top = h`<div class="row sp"><h2>기존 현황 넣기</h2><button data-a="mclose">닫기</button></div>`; if (S.busy) return h`<div class="emp0">저장하는 중이에요. 화면을 닫지 마세요.</div>`;
  if (!S.mf) return h`<div class="stk" style="max-width:620px">${top}<p class="sub">지금까지 쓰던 회비 현황표를 옮긴 파일을 고르세요. 저장하기 전에 합계를 먼저 보여 드려요.</p><label>현황 파일<input type="file" id="mfile" accept=".json,application/json"></label></div>`;
  const { j, old, prev, fresh, again, miss, lost, sum: t, W, flip } = mplan(), T = { y: '납부', x: '면제', z: '휴면', n: '미납' }, first = sum(j.ledger.filter(x => x.c === '이월금'), x => x.amt), owe = sum(W, o => o.amt), ok = t.all === j.bal && !lost.length, line = (a, b, c) => h`<tr><td class="name">${a}</td><td class="${c || ''}">${b}</td></tr>`;
  return h`<div class="stk" style="max-width:620px">${top}<p class="sub">${yd(j.made)} 기준 현황이에요. 이날까지의 회비와 장부가 이 내용으로 바뀌고, 통장 거래내역을 넣을 때 이날까지의 거래는 건너뛰어요.</p>
  <table><tbody>${line('이월금', won(first))}${line('회비', won(t.dt))}${t.bt > 0 && line('리그비·벌금', won(t.bt))}${line('기타 수입', won(t.inn - first))}${line('지출', '-' + won(t.out))}${line('남은 돈', h`<b>${won(t.all)}</b>`)}</tbody></table><p class="${ok ? 'good' : 'warn'}">${t.all === j.bal ? `현황표의 잔액 ${won(j.bal)}과 같아요.` : `현황표의 잔액 ${won(j.bal)}과 ${won(Math.abs(t.all - j.bal))} 달라요.`}</p>
  <h3>미입금 ${won(owe)}</h3>${owe !== j.owe && h`<p class="warn">현황표의 미입금 ${won(j.owe)}과 달라요.</p>`}${oweTable(W)}
  ${j.bills.filter(b => !b.amount).map(b => h`<p><b>${b.title}</b>: ${b.who.length}명, 금액은 나중에 정해요.</p>`)}
  ${flip.length > 0 && h`<h3>지금 앱과 달라지는 회비 ${flip.length}건</h3><p class="sub">${flip.slice(0, 40).map(([k, p, a, b]) => `${+k.slice(5)}월 ${p.name} ${a ? T[a] : '표시 없음'} → ${T[b]}`).join(', ')}</p>`}
  ${Object.keys(j.rest || {}).length > 0 && h`<p class="sub">휴면: ${Object.entries(j.rest).map(([n, v]) => `${n}(${v.slice(2, 4)}년 ${+v.slice(5)}월부터)`).join(', ')}${(j.free || []).length ? ` · 회비 면제: ${j.free.join(', ')}` : ''}</p>`}
  ${fresh.length > 0 && h`<p><b>선수단에 새로 넣는 회원:</b> ${fresh.map(n => n + (j.rest?.[n] ? '(휴면)' : '')).join(', ')}</p>`}${again && h`<p class="sub">먼저 넣은 ${md(again.d)} 현황이 이 내용으로 바뀌어요.${prev.length ? ` 없어진 내역 ${prev.length}건은 지워요.` : ''}</p>`}
  ${miss.length > 0 && h`<p class="sub">선수단에 없어 빼는 이름: ${miss.join(', ')}</p>`}${lost.length > 0 && h`<p class="warn">선수단에서 찾지 못한 이름: ${lost.join(', ')}. 선수단에 먼저 추가해 주세요.</p>`}
  ${old.length > 0 && h`<div class="cardx"><p class="warn">장부에 ${md(j.made)}까지의 내역이 이미 ${old.length}건 있어요. 겹치면 두 번 계산돼요.</p><p class="sub">${old.slice(0, 5).map(x => `${md(x.d)} ${x.c} ${won(x.amt)}`).join(', ')}${old.length > 5 ? ` 외 ${old.length - 5}건` : ''}</p><button data-a="mwipe" aria-pressed="${!!S.mf.wipe}">${S.mf.wipe ? '지우지 않기' : `${old.length}건 지우고 넣기`}</button></div>`}
  <button class="pri" data-a="msave" ${ok ? '' : 'disabled'}>${S.mf.wipe && old.length ? `기존 ${old.length}건 지우고 저장` : '저장'}</button></div>`;
}

/* ---------- 통장 거래내역 넣기 (읽기와 계산은 bank.js) ---------- */
// 건너뛸 거래, 이름이 다른 입금자, 마지막으로 넣은 날은 운영진만 읽는 staff/_bank에 둔다
const BERR = { need: '비밀번호가 걸린 파일이에요. 비밀번호를 적고 열기를 눌러 주세요.', pw: '비밀번호가 맞지 않아요. 다시 적어 주세요.', old: '이 파일은 바로 열 수 없어요. 엑셀에서 연 다음 표를 복사해서 붙여 넣어 주세요.', web: '이 브라우저에서는 파일을 열 수 없어요. 크롬이나 사파리로 열거나, 표를 복사해서 붙여 넣어 주세요.', col: '거래 후 잔액 칸을 찾지 못했어요. 표의 모든 칸을 함께 복사해 주세요.', none: '거래 내역을 찾지 못했어요. 카카오뱅크에서 받은 거래내역이 맞는지 확인해 주세요.' };
const lastFee = () => { const k = Object.keys(D.dues).filter(m => isYm(m) && D.dues[m].amount > 0).sort().pop(); return k ? D.dues[k].amount : 0; };
function bctx() {
  const o = D.staff._bank || {}, fd = Votes.finder(players()), fee = S.bank.fee || lastFee();
  return { find: s => [...new Set(fd(s || '').map(n => n.id))], player: id => D.players[id] && !D.players[id].off ? D.players[id] : null, dues: D.dues, ledger: D.ledger, skip: o.skip || {}, alias: o.alias || {}, fee: ym => D.dues[ym]?.amount > 0 ? D.dues[ym].amount : fee, resting, free: id => !!D.staff[id]?.free, stamp: stamp(), bills: bills().filter(b => b.amount > 0), closed: o.closed };
}
const bplan = () => { const x = bctx(), pl = Bank.plan(S.bank.rows, x), out = Bank.docs(pl, x), b = S.bank, first = b.open > 0 && !D.staff._bank?.last && !list('ledger').some(l => l.c === '이월금'), on = first && (b.first ?? (!list('ledger').length && !cash().all)); if (on) out['ledger/b0'] = { d: b.rows[0].d, t: 'in', c: '이월금', m: '통장에 있던 돈', amt: b.open }; return { x, pl, out, first, on }; };
const what = (a, d) => { const m = a.filter(isYm), b = a.filter(k => !isYm(k)); return [...b.map(k => D.dues[k]?.title || ''), m.length && mon(m, d) + ' 회비'].filter(Boolean).join(' + '); };
const mon = (a, d) => a.map(k => (k.slice(0, 4) === d.slice(0, 4) ? '' : k.slice(2, 4) + '년 ') + +k.slice(5) + '월').join(', ');
function bline(o, i) {
  const r = o.r, c = r.ch || {}, open = r.ed || o.to === 'hold', opt = (v, t, on) => h`<option value="${v}" ${on ? 'selected' : ''}>${t}</option>`, sel = (go, name, a) => h`<select data-go="${go}" data-p="${i}" id="${go}${i}" aria-label="${name}">${a}</select>`, ym = r.d.slice(0, 7);
  const say = o.to === 'due' ? h`<b>${pn(o.p)}</b> ${what(o.yms, r.d)}${o.rest ? `, 나머지 ${won(o.rest)}은 다른 수입` : ''}` : o.to === 'hold' ? h`${o.note}${r.memo ? ` · 메모: ${r.memo}` : ''}` : o.to === 'skip' ? '넣지 않아요' : h`<b>${o.c}</b>${o.m ? ' ' + o.m : ''}`;
  const cat = () => [sel('bc', '항목', Bank.CATS.map(k => opt(k, k, k === o.c))), h`<label class="full">장부에 적을 내용<input id="bm${i}" data-go="bm" data-p="${i}" value="${o.m}" maxlength="60"></label>`];
  return h`<div class="bk"><div class="t"><b>${md(r.d)} ${r.who || r.kind}</b><b>${r.amt > 0 ? '+' : '-'}${won(Math.abs(r.amt))}</b></div><div class="l"><span>${say}</span>${o.to !== 'hold' && h`<button data-a="bed" data-v="${i}">${r.ed ? '접기' : '고치기'}</button>`}</div>${o.owe && h`<p class="warn">${mon([o.owe], r.d)} 회비가 미납이에요. 그 달 회비로 낸 돈이면 고쳐 주세요.</p>`}${o.to === 'due' && o.note && h`<p class="warn">${o.note}</p>`}${o.same > 0 && h`<p class="warn">회비 ${o.same}달치와 금액이 같아요. 회비로 낸 돈이면 고쳐 주세요.</p>`}
  ${open && h`<div class="f2">${r.amt > 0 ? h`<div class="full">${sel('bto', '어디에 적을지', [o.to === 'hold' && opt('', '골라 주세요', true), opt('in', '다른 수입', o.to === 'in'), opt('skip', '넣지 않기', o.to === 'skip'), h`<optgroup label="회비로 낸 회원">${players().map(p => opt(p.id, p.name, o.to === 'due' && o.p === p.id))}</optgroup>`])}</div>` : h`<div class="full">${sel('bto', '어디에 적을지', [o.to === 'hold' && opt('', '골라 주세요', true), opt('out', '지출', o.to === 'out'), opt('skip', '넣지 않기', o.to === 'skip')])}</div>`}
  ${o.to === 'due' && (() => { const m = o.yms.filter(isYm); return [o.open.length > 0 && h`<label class="full">무엇으로 냈는지${sel('bb', '무엇으로 냈는지', [opt('due', '회비', m.length === o.yms.length), !(m.length === o.yms.length) && !(o.yms.length === 1) && opt('', what(o.yms, r.d), true), o.open.map(b => opt(b.id, `${b.title} ${won(b.amount)}`, o.yms.length === 1 && o.yms[0] === b.id))])}</label>`, m.length > 0 && h`<label>시작하는 달${sel('bym', '시작하는 달', Array.from({ length: 25 }, (_, n) => Bank.next(ym, n - 12)).map(k => opt(k, `${k.slice(0, 4)}년 ${+k.slice(5)}월`, k === m[0])))}</label>`, m.length > 0 && o.max > 1 && h`<label>몇 달치${sel('bn', '몇 달치', Array.from({ length: Math.min(o.max, 24) }, (_, n) => opt(n + 1, `${n + 1}달`, n + 1 === m.length)))}</label>`]; })()}${['in', 'out'].includes(o.to) && cat()}</div>`}</div>`;
}
function vBank() {
  const b = S.bank ||= {}, top = h`<div class="row sp"><h2>통장 거래내역 넣기</h2><button data-a="bclose">${b.rows ? '취소' : '닫기'}</button></div>`;
  if (S.busy) return h`<div class="emp0">저장하는 중이에요. 화면을 닫지 마세요.</div>`;
  if (!b.rows) return h`<div class="stk" style="max-width:620px">${top}<p class="sub">카카오뱅크 앱의 모임통장 관리 메뉴에서 거래내역을 엑셀로 받은 뒤, 메일로 온 파일을 고르세요. 이미 넣은 거래는 건너뛰니 기간이 겹쳐도 괜찮아요.</p>
  <label>엑셀 파일<input type="file" id="bfile"></label>${b.f && h`<p>고른 파일: <b>${b.f.name}</b></p>`}${b.err && h`<p class="warn" role="alert">${BERR[b.err]}</p>`}${b.lock && h`<label>파일 비밀번호<input type="password" id="bpw" data-f="bpw" inputmode="numeric" autocomplete="off" value="${S.f.bpw ?? ''}"></label><p class="sub">보통 통장 주인의 생년월일 6자리예요.</p><button class="pri" data-a="bopen">열기</button>`}
  <p class="sub">파일과 비밀번호는 이 기기에서만 쓰고 저장하지 않아요. 계좌번호도 읽지 않아요.</p>${b.how ? h`<label>복사한 거래내역 표<textarea id="bpaste" data-f="bpaste" style="min-height:120px">${S.f.bpaste ?? ''}</textarea></label><button data-a="btext">읽기</button>` : h`<div class="row"><button data-a="bhow">파일 대신 붙여 넣기</button></div>`}</div>`;
  const { pl, out, first, on } = bplan(), n = t => pl.filter(o => o.to === t), sect = (t, name, sub) => { const a = pl.map((o, i) => [o, i]).filter(([o]) => o.to === t); return a.length > 0 && h`<section class="stk"><div class="row sp"><h3>${name} ${a.length}건</h3>${t === 'hold' && a.filter(([o]) => o.r.amt > 0).length > 2 && h`<button data-a="ball">입금은 모두 다른 수입으로</button>`}</div>${sub && h`<p class="sub">${sub}</p>`}<div>${a.map(([o, i]) => bline(o, i))}</div></section>`; };
  const nd = { ...D.dues }, nl = { ...D.ledger }; Object.entries(out).forEach(([k, v]) => { const [c, id] = k.split('/'); (c === 'dues' ? nd : nl)[id] = v; });
  const t = cashOf(nd, nl), after = t.all, closed = D.staff._bank?.closed, cut = Bank.cut(b.rows, closed), gap = after - b.bal, left = -sum([...n('hold'), ...n('skip')], o => o.r.amt), done = n('done').length, cnt = pl.length - done - n('hold').length, R = b.rows, now = !(D.staff._bank?.last > R[R.length - 1].d);
  // 손으로 납부를 표시했지만 통장 입금과 이어지지 않은 사람
  const lone = Object.keys(nd).filter(k => isYm(k) && !(closed && k <= closed.d.slice(0, 7)) && k >= R[0].d.slice(0, 7) && k <= R[R.length - 1].d.slice(0, 7) && nd[k].amount > 0).sort().map(k => [k, players().filter(p => nd[k].paid?.[p.id] === 'y' && !Object.values(nd[k].bank || {}).some(z => z.p === p.id))]).filter(([, a]) => a.length);
  return h`<div class="stk">${top}<div class="cardx"><p><b>${yd(R[0].d)}~${(R[0].d.slice(0, 4) === R[R.length - 1].d.slice(0, 4) ? md : yd)(R[R.length - 1].d)} 거래 ${R.length}건</b>${done ? `, 이미 넣은 ${done}건은 건너뛰어요.` : ''}</p>${cut.n > 0 && h`<p class="${cut.ok ? 'sub' : 'warn'}">${md(closed.d)}까지는 넣어 둔 현황에 들어 있어요.${cut.ok ? '' : ` 그런데 그날 통장 잔액은 ${won(cut.bal)}이고 현황은 ${won(closed.bal)}이라 ${won(Math.abs(cut.bal - closed.bal))} 달라요.`}</p>`}${b.gap.length > 0 && h`<p class="warn">${[...new Set(b.gap)].slice(0, 4).map(md).join(', ')} 앞뒤로 잔액이 이어지지 않아요. 빠진 거래가 있는지 확인해 주세요.</p>`}${b.bad > 0 && h`<p class="warn">금액이나 잔액을 읽지 못한 줄이 ${b.bad}개 있어요.</p>`}
  <label>월 회비 1인 금액<input type="number" inputmode="numeric" id="bfee" data-go="bfee" value="${b.fee || lastFee() || ''}" placeholder="예: 30000"></label><p class="sub">금액을 정해 두지 않은 달에만 써요. 정해 둔 달은 그 달 금액으로 계산해요.</p>
  ${first && h`<div class="row sp"><span class="grow">첫 거래 전 통장에 있던 <b>${won(b.open)}</b>${on ? '을 이월금으로 함께 넣어요.' : '은 넣지 않아요.'}${!on && b.first == null ? ' 앱에 이미 적은 돈이 있어서예요.' : ''}</span><button data-a="bfirst" data-v="${on ? '' : 1}">${on ? '빼기' : '넣기'}</button></div>`}</div></div>
  <div class="g2" style="margin-top:20px"><div class="stk" style="gap:24px">${sect('hold', '골라 주세요', '고르지 않은 거래는 넣지 않고 다음에 다시 보여 드려요.')}${sect('due', '회비·리그비')}</div><div class="stk" style="gap:24px">${sect('out', '지출')}${sect('in', '다른 수입')}${sect('skip', '넣지 않을 거래')}</div></div>
  <div class="cardx" style="margin-top:20px"><p>저장하면 앱의 남은 돈 <b>${won(after)}</b>${now && h`<br>통장 잔액 <b>${won(b.bal)}</b>`}</p>${now && (gap === 0 ? h`<p class="good">통장 잔액과 같아요.</p>` : h`<p class="warn">통장 잔액보다 ${won(Math.abs(gap))} ${gap > 0 ? '많아요' : '적어요'}. ${gap === left && left ? '고르지 않았거나 넣지 않을 거래만큼의 차이예요.' : '이 파일보다 앞선 거래나 이월금이 빠졌는지, 손으로 적은 내역과 겹치는지 확인해 주세요.'}</p>`)}${now && gap !== 0 && lone.map(([k, a]) => h`<p class="warn">${mon([k], R[0].d)} 납부로 표시했지만 이 파일에서 입금을 찾지 못한 ${a.length}명: ${a.map(p => p.name).join(', ')}</p>`)}<p class="sub">지출과 다른 수입은 내용 칸까지 팀원에게 보여요. 사람 이름이 있으면 저장하기 전에 고쳐 주세요.</p><button class="pri" data-a="bsave" ${S.busy || !(cnt || Object.keys(out).length) ? 'disabled' : ''}>${cnt}건 저장</button></div>`;
}
function vMoney() {
  if (S.form === 'bank') return vBank(); if (S.form === 'sheet') return vSheet();
  const ym = S.f.ym || today().slice(0, 7), du = D.dues[ym] || { amount: 0, paid: {} }, P = restLast(players(), ym), paid = P.filter(p => du.paid?.[p.id] === 'y'), fr = P.filter(p => du.paid?.[p.id] === 'x'), zz = P.filter(p => !du.paid?.[p.id] && resting(p, ym)), owe = P.filter(p => !du.paid?.[p.id] && !resting(p, ym));
  const { led, all } = cash(), bk = D.staff._bank?.last ? D.staff._bank : null, few = S.f.lall ? led : led.slice(0, 30);
  const g = cur(), gy = g ? going(g.id).length : 0, c = +S.f.cost || 0, each = gy ? Math.ceil(c / gy / 100) * 100 : 0;
  return h`${seg('money', [['1', '회비'], ['3', '리그비·벌금'], ['2', '장부']], 1)}<div class="g2 two three" data-on="${S.seg.money}"><div class="stk p1"><div class="money"><p class="sub">남은 돈</p><b class="big">${won(all)}</b>${yearLine(yearNow())}</div>
  <div class="cardx"><button data-a="bank">통장 거래내역 넣기</button><p class="sub">${bk ? h`${yd(bk.last)} 거래까지 넣었고, 그때 통장 잔액은 ${won(bk.bal)}이에요. ${bk.bal === all ? '앱의 남은 돈과 같아요.' : `앱의 남은 돈과 ${won(Math.abs(bk.bal - all))} 차이 나요.`}` : '카카오뱅크에서 받은 엑셀을 고르면 회비와 장부가 자동으로 채워져요.'}</p><button data-a="sheet">${bk?.closed ? '기존 현황 다시 넣기' : '기존 현황 넣기'}</button>${!bk?.closed && h`<p class="sub">쓰던 회비 현황표를 옮긴 파일이 있으면 통장보다 먼저 넣어 주세요.</p>`}</div>
  <h2>월 회비</h2><div class="f2"><label>달<input type="month" id="ym" data-f="ym" value="${ym}"></label><label>1인 금액<div class="row" style="flex-wrap:nowrap"><input type="number" inputmode="numeric" id="due" data-f="due" value="${S.f.due ?? (du.amount || '')}" placeholder="예: 20000"><button data-a="due" data-v="${ym}">저장</button></div></label></div>
  <p><b>납부 ${paid.length}명</b> · 미납 ${owe.length}명${fr.length ? ` · 면제 ${fr.length}명` : ''}${zz.length ? ` · 휴면 ${zz.length}명` : ''}</p>${du.amount ? h`<p>걷힌 돈 <b>${won(paid.length * du.amount)}</b> / 걷을 돈 ${won((paid.length + owe.length) * du.amount)}</p>` : h`<p class="warn">1인 금액을 저장해야 납부를 표시하고 합계를 계산할 수 있어요.</p>`}
  <div class="dues">${P.map(p => { const v = du.paid?.[p.id], z = !v && resting(p, ym); return h`<button class="${v || (z ? 'zz' : '')}" data-a="paid" data-v="${p.id}" data-p="${ym}">${p.name}<small>${v === 'y' ? '납부' : v === 'x' ? '면제' : z ? '휴면' : '미납'}</small></button>`; })}</div><p class="sub">누를 때마다 미납, 납부, 면제 순으로 바뀌어요. 휴면 회원은 자동으로 빠져요. 휴면과 면제는 선수단 → 휴면·학생에서 정해요.</p><div class="row"><button data-a="msg" data-v="due" ${owe.length && du.amount ? '' : 'disabled'}>미납 안내 문구</button>${owe.length > 0 && du.amount > 0 && ym <= ym0() && nbtn('due:' + ym)}</div></div>
  <div class="stk p3">${vBills()}</div>
  <div class="stk p2"><h2>수입·지출 적기</h2><div class="f2"><label>날짜<input type="date" id="l_d" data-f="l_d" value="${S.f.l_d ?? today()}"></label><label>구분<select id="l_t" data-f="l_t">${[['out', '지출'], ['in', '수입']].map(([k, t]) => h`<option value="${k}" ${(S.f.l_t || 'out') === k ? 'selected' : ''}>${t}</option>`)}</select></label><label>항목<select id="l_c" data-f="l_c">${Bank.CATS.map(k => h`<option ${(S.f.l_c || '리그비') === k ? 'selected' : ''}>${k}</option>`)}</select></label><label>금액<input type="number" inputmode="numeric" id="l_a" data-f="l_a" value="${S.f.l_a ?? ''}"></label><label class="full">내용<input id="l_m" data-f="l_m" value="${S.f.l_m ?? ''}"></label></div><button class="pri" data-a="ladd">장부에 추가</button>
  ${g && h`<div class="cardx"><h3>경기비 나누기</h3><p class="sub">${md(g.d)} ${g.opp}전 참석 ${gy}명 기준. 경기 탭에서 고른 경기를 따라가요.</p><label>총 비용<input type="number" inputmode="numeric" id="cost" data-f="cost" value="${S.f.cost ?? ''}"></label><div class="row sp"><b>${c && gy ? `1인 ${won(each)}` : ''}</b><button data-a="msg" data-v="split">나눠서 안내 문구</button></div></div>`}
  <h2>장부</h2><p class="sub">팀원도 회비 메뉴에서 납부 현황과 장부를 볼 수 있어요. 내용 칸에 적은 글도 그대로 보여요.</p>${led.length ? h`<div class="chk">${few.map(x => h`<div><span><b>${x.t === 'in' ? '+' : '-'}${won(x.amt)}</b><small>${md(x.d)} ${x.c}${x.m ? ' · ' + x.m : ''}</small></span><button data-a="ldel" data-v="${x.id}">${S.arm === x.id ? '한 번 더' : '삭제'}</button></div>`)}</div>${few.length < led.length && h`<button data-a="lall">지난 내역 ${led.length - few.length}건 더 보기</button>`}` : h`<div class="emp0">아직 적은 내역이 없어요. 현재 잔액은 수입의 이월금으로 먼저 넣어 주세요.</div>`}</div></div>`;
}

/* ---------- 로그인 전, 이름 적기, 승인 전 ---------- */
function vDoor() {
  const up = games().filter(x => x.d >= today() && !x.ex), g = up.find(x => x.id === S.gid) || up[0], w = g && ME.wait[g.id], more = up.filter(x => x !== g);
  const others = more.length > 0 && h`<div class="stk"><h2>다음 일정</h2><div class="chk">${more.slice(0, 6).map(x => h`<div><span><b>${md(x.d)}(${dow(x.d)}) ${x.t} ${x.opp}</b><small>${[x.league, x.place].filter(Boolean).join(' · ')}${ME.wait[x.id] ? ' · 내 답 ' + VT[ME.wait[x.id].v] : ''}</small></span>${ME.role === 'wait' && win(x).st === 'on' && h`<button data-a="pick" data-v="${x.id}">답하기</button>`}</div>`)}</div></div>`;
  const top = g ? ticket(g) : h`<div class="emp0">예정된 경기가 없어요.</div>`;
  if (ME.role === 'out') return h`<div class="door stk">${top}<button class="kakao" data-a="login" ${db ? '' : 'disabled'}>카카오 로그인</button><p class="sub">로그인하면 참석 투표를 하고 라인업과 기록을 볼 수 있어요.${g && ` 이 경기 투표는 ${winSay(win(g))}.`}</p>${others}</div>`;
  const form = (t, b) => h`<div class="cardx"><h3>${t}</h3><label>이름 (성까지)<input id="jname" data-f="jname" maxlength="20" autocomplete="name" value="${S.f.jname ?? ME.name}" placeholder="예: 홍길동"></label><button class="pri" data-a="join">${b}</button></div>`;
  if (ME.role === 'new') return h`<div class="door stk">${form('팀에서 쓰는 이름을 알려 주세요', '확인 요청')}<p class="sub">처음 한 번만 적어요. 운영진이 확인하면 다음부터는 바로 투표 화면이 열려요.</p>${top}</div>`;
  return h`<div class="door stk">${nbar('승인되면 휴대폰으로 알려 드릴까요?')}${top}${g && h`<h2>참석 투표</h2>${win(g).st === 'on' ? h`<p class="sub">${winSay(win(g))}</p><div class="vote">${Object.entries(VT).map(([k, t]) => h`<button data-a="wvote" data-v="${k}" data-p="${g.id}" aria-pressed="${w?.v === k}">${t}</button>`)}</div>` : shut(win(g), w)}`}
  <div class="cardx"><h3>${ME.name} 님, 운영진 확인을 기다리고 있어요</h3><p class="sub">${w ? '지금 고른 답은 저장됐고, 확인되면 참석 명단에 들어가요.' : g && win(g).st !== 'on' ? '확인되면 라인업과 기록도 볼 수 있어요.' : '먼저 답해 두면 확인된 뒤 참석 명단에 들어가요.'}</p>${S.form === 'name' ? h`<label>이름 (성까지)<input id="jname" data-f="jname" maxlength="20" value="${S.f.jname ?? ME.name}"></label><button class="pri" data-a="join">이름 바꾸기</button>` : h`<button data-a="form" data-v="name">이름을 잘못 적었어요</button>`}</div>${others}</div>`;
}

/* ---------- 운영진: 로그인 확인 ---------- */
const linked = p => list('members').find(m => m.ok && m.p === p);
const guess = m => players().find(p => norm(p.name) === norm(m.name) && !linked(p.id))?.id || '';
function vLogins() {
  const a = list('members').filter(m => !m.ok).sort((x, y) => x.at - y.at), on = list('members').filter(m => m.ok).sort((x, y) => pn(x.p).localeCompare(pn(y.p), 'ko')), off = players().filter(p => !linked(p.id));
  const pick = (m, v) => h`<select data-f="mp_${m.id}" id="mp_${m.id}" aria-label="선수 연결"><option value="">선수 고르기</option>${players().map(p => { const o = linked(p.id); return h`<option value="${p.id}" ${p.id === v ? 'selected' : ''} ${o && o.id !== m.id ? 'disabled' : ''}>${p.name}${o && o.id !== m.id ? ' (연결됨)' : ''}</option>`; })}</select>`;
  const ans = m => Object.entries(m.wait || {}).filter(([g]) => D.games[g]).map(([g, x]) => `${md(D.games[g].d)} ${VT[x.v] || ''}`).join(', ');
  return h`${a.length > 0 && h`<section class="stk" style="margin-bottom:18px"><h2>로그인 확인 ${a.length}명</h2>${a.map(m => { const v = S.f['mp_' + m.id] ?? guess(m); return h`<div class="cardx"><p><b>${m.name}</b> <span class="sub">카카오 닉네임 ${m.nick || '없음'}${ans(m) ? ' · 받아 둔 답 ' + ans(m) : ''}</span></p>${pick(m, v)}${!v && h`<p class="warn">선수단에 같은 이름이 없거나 이미 연결됐어요. 본인이 맞는지 확인하고 골라 주세요.</p>`}<div class="row sp"><button data-a="mno" data-v="${m.id}">${S.arm === m.id ? '한 번 더 누르면 지워져요' : '우리 팀이 아니에요'}</button><button class="pri" data-a="mok" data-v="${m.id}" ${v ? '' : 'disabled'}>확인하고 연결</button></div></div>`; })}</section>`}
  <details id="lg" style="margin-bottom:18px" ${S.lg ? 'open' : ''}><summary class="sub">로그인 연결 ${on.length}명 · 아직 ${off.length}명</summary><div class="stk" style="padding-top:10px">${on.length > 0 && h`<div class="chk uo">${on.map(m => h`<div><span><b>${m.p ? pn(m.p) : '선수 연결 전'}</b><small>카카오 닉네임 ${m.nick || '없음'} · ${ROLE[m.role] || '팀원'}</small></span>${isHead() && h`<button data-a="med" data-v="${S.ed === m.id ? '' : m.id}">${S.ed === m.id ? '닫기' : '고치기'}</button>`}${isHead() && S.ed === m.id && h`<div class="cardx" style="flex:1 0 100%"><label>선수${pick(m, S.f['mp_' + m.id] ?? m.p)}</label>${m.id === ME.uid ? h`<p class="sub">내 권한은 여기서 바꿀 수 없어요.</p>` : h`<div><p class="sub">권한</p><div class="poss">${Object.entries(ROLE).map(([k, t]) => h`<button data-a="mrole" data-v="${k}" data-p="${m.id}" aria-pressed="${m.role === k}">${t}</button>`)}</div><p class="sub">총무는 라인업과 권한만 빼고 모두 고칠 수 있어요.</p></div>`}<div class="row sp">${m.id === ME.uid ? h`<span></span>` : h`<button data-a="mno" data-v="${m.id}">${S.arm === m.id ? '한 번 더 누르면 끊겨요' : '연결 끊기'}</button>`}<button class="pri" data-a="mlink" data-v="${m.id}">선수 저장</button></div></div>`}</div>`)}</div>`}${off.length > 0 && h`<p><b>아직 로그인 안 한 사람</b> ${off.map(p => p.name).join(', ')}</p>`}</div></details>`;
}

/* ---------- 문구 ---------- */
function message(k, arg) {
  if (k === 'uform') return ['유니폼 신청 양식', Uniform.template([...usedNo().keys()].sort((a, b) => a - b))];
  if (k === 'ntf') return ['알림 켜기 안내', `[러버덕스] 투표, 경기, 회비 소식을 휴대폰 알림으로 받아 보세요. 한 번만 켜면 되고, 받을 종류는 앱 오른쪽 위 종 모양에서 고를 수 있습니다.\n\n${location.origin}\n\n■ 갤럭시 등 안드로이드\n1. 링크를 열고 맨 위의 '알림 켜기'를 누릅니다\n2. '다른 브라우저로 열기'를 눌러 한 번 더 로그인합니다\n3. 다시 '알림 켜기'를 누르고 '허용'을 고릅니다\n\n■ 아이폰 (iOS 16.4 이상)\n1. 링크를 사파리로 엽니다\n2. 공유 단추를 누르고 '홈 화면에 추가'를 고릅니다\n3. 홈 화면의 러버덕스를 열어 로그인하고 '알림 켜기'를 누릅니다`];
  if (k === 'uven') return ['업체 전달 문구', Uniform.vendor(ready())];
  if (k === 'uxls') return ['엑셀용 표 (복사해서 셀에 붙여 넣기)', Uniform.sheet(ready())];
  if (k === 'rxls') { const { T, title } = recNow(), on = S.seg.rec, C = on === 'pit' ? PC : BC, a = on === 'pit' ? T.pit : T.bat.slice().sort((x, y) => y.PA - x.PA); return [`${title} ${on === 'pit' ? '투수' : '타자'} 기록 (복사해서 셀에 붙여 넣기)`, [['선수', '번호', ...C.map(c => c[1])], ...a.map(r => [r.name, r.no, ...C.map(c => c[2](r))])].map(x => x.join('\t')).join('\n')]; }
  if (k === 'pask' || k === 'pres') {
    const x = polls().find(y => y.id === arg), t = ptally(x), W = pword(x), nm = p => { const m = ans(x, p.id).m; return p.name + (m ? `(${m})` : ''); }, info = [x.d && `일시: ${wd(x.d)}${x.tm ? ' ' + x.tm : ''}`, x.pl && `장소: ${x.pl}`, x.cost > 0 && `${x.k === 'league' ? '1인 리그비' : '1인 예상 비용'}: ${won(x.cost)}`, x.m].filter(Boolean).join('\n');
    if (k === 'pask') { const any = players().some(p => psay(x, ans(x, p.id))); return ['투표 요청', `[러버덕스] ${x.t} 투표 부탁드립니다.${info ? '\n\n' + info : ''}${x.o.length ? `\n\n${x.q || '보기'}${x.mu ? ' (여러 개 가능)' : ''}\n${x.o.map((o, i) => `${i + 1}. ${o.t}`).join('\n')}` : ''}${any && t.left.length ? `\n\n아직 답이 남은 분: ${t.left.map(p => p.name).join(', ')}` : ''}\n\n투표는 ${wd(x.z)} 밤까지 받습니다.\n투표하기: ${location.origin}`]; }
    return ['투표 결과', `[러버덕스] ${x.t} 투표 결과${info ? '\n' + info : ''}${x.att ? '\n\n' + ['yes', 'no', 'maybe'].filter(y => t[y].length).map(y => `■ ${W[y]} ${t[y].length}명\n${t[y].map(nm).join(', ')}`).join('\n\n') : ''}${x.o.length ? `\n\n■ ${x.q || '고른 결과'}\n${t.o.slice().sort((a, b) => b.who.length - a.who.length).map(o => `${o.t} ${o.who.length}명${o.who.length ? ` (${o.who.map(p => p.name).join(', ')})` : ''}`).join('\n')}` : ''}${t.left.length ? `\n\n■ 답 없음 ${t.left.length}명\n${t.left.map(p => p.name).join(', ')}` : ''}`];
  }
  const g = cur(), T = g && `${md(g.d)}(${dow(g.d)}) ${g.t} vs ${g.opp}`, pl = g?.place ? `\n장소: ${g.place}` : '';
  if (k === 'ask') {
    const w = win(g), W = week(g), C = W.map(tally), many = W.length > 1, any = C.some(c => c.yes.length + c.no.length + c.maybe.length), has = (c, f, p) => c[f].some(x => x.id === p.id), who = f => players().filter(p => C.some(c => has(c, f, p))).map(p => p.name + (many && !C.every(c => has(c, f, p)) ? `(${W.filter((x, i) => has(C[i], f, p)).map(x => x.d === g.d && W.every(z => z.d === g.d) ? x.t : `${md(x.d)} ${x.t}`).join(', ')})` : '')), no = who('none'), mb = who('maybe');
    return ['투표 요청', `[러버덕스] ${many ? `${W.length}경기` : T} ${w.st === 'end' ? '참석 확인' : '참석 투표'} 부탁드립니다.${many ? '\n' + W.map((x, i) => `\n${i + 1}. ${md(x.d)}(${dow(x.d)}) ${x.t} vs ${x.opp}${x.place ? `, ${x.place}` : ''}${any ? ` (현재 참석 ${C[i].yes.length}명)` : ''}`).join('') : `${pl}${any ? `\n현재 참석 ${C[0].yes.length}명입니다.` : ''}`}${any && no.length ? `\n\n아직 답이 없는 분: ${no.join(', ')}` : ''}${mb.length ? `\n미정인 분: ${mb.join(', ')}` : ''}${w.st === 'end' ? `\n\n투표는 ${wd(w.z)}에 마감했습니다. 아직 답이 없는 분은 감독에게 바로 알려 주세요.` : `\n\n투표는 ${w.st === 'pre' ? `${wd(w.a)}부터 ` : ''}${wd(w.z)} 밤까지 받습니다.\n${many ? '경기마다 따로 답해 주세요. ' : ''}라인업을 짜야 해서 참석이 어려운 분도 꼭 눌러 주세요.\n투표하기: ${location.origin}`}`];
  }
  if (k === 'who') { const c = tally(g), nm = p => { const m = vote(g.id, p.id)?.m; return p.name + (m ? `(${m})` : ''); }; return ['취합 결과', `[러버덕스] ${T} 참석 현황${pl}\n\n${[['yes', '참석'], ['no', '불참'], ['maybe', '미정'], ['none', '미응답']].filter(([x]) => c[x].length).map(([x, t]) => `■ ${t} ${c[x].length}명\n${c[x].map(nm).join(', ')}`).join('\n\n')}`]; }
  if (k === 'line') { const d = draft(g), b = going(g.id).filter(p => !Object.values(d.pos).includes(p.id)); return ['라인업 공지', `[러버덕스] ${T}${pl}\n\n■ 선발 라인업\n${d.order.map((p, i) => `${i + 1}. ${pn(p)} (${KP[posOf(d, p)]})`).join('\n')}${d.mode === 'dh' ? `\n투수 ${pn(d.pos.P)}` : ''}${b.length ? `\n\n■ 대기\n${b.map(p => p.name).join(', ')}` : ''}${d.memo ? `\n\n■ 작전\n${d.memo}` : ''}`]; }
  if (k === 'owe') { const a = owes(); return ['미입금 안내', `[러버덕스] 미입금 안내드립니다.\n\n${a.map(o => `${o.p.name}: ${o.w.map(x => `${x.t} ${won(x.amt)}`).join(', ')}`).join('\n')}\n\n이미 보내셨다면 말씀해 주세요. 확인하겠습니다.`]; }
  if (k === 'bill') { const d = { id: arg, ...D.dues[arg] }; return [d.title, `[러버덕스] ${d.title} ${won(d.amount)} 안내드립니다.\n아직 확인되지 않은 분: ${billOf(d).n.map(p => p.name).join(', ')}\n\n이미 보내셨다면 말씀해 주세요. 확인하겠습니다.`]; }
  if (k === 'due') { const ym = S.f.ym || today().slice(0, 7), du = D.dues[ym]; return ['미납 안내', `[러버덕스] ${+ym.slice(5)}월 회비 ${won(du.amount)} 안내드립니다.\n아직 확인되지 않은 분: ${players().filter(p => !du.paid?.[p.id] && !resting(p, ym)).map(p => p.name).join(', ')}\n\n이미 보내셨다면 말씀해 주세요. 확인하겠습니다.`]; }
  const y = going(g.id), c = +S.f.cost || 0; return ['경기비 안내', `[러버덕스] ${T} 경기비 안내드립니다.\n총 ${won(c)}, 참석 ${y.length}명, 1인 ${won(y.length ? Math.ceil(c / y.length / 100) * 100 : 0)}\n참석: ${y.map(p => p.name).join(', ')}`];
}

/* ---------- 그리기: 입력 중이거나 누르는 중이면 미룬다 ---------- */
let dirty = false, down = false;
const typing = () => { const a = document.activeElement; return a && app.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
function paint(now) {
  if (!loaded) return;
  if (S.busy || !now && (typing() || down)) { dirty = true; return; }
  dirty = false;
  const inn = !!ROLE[ME.role];
  if (!isStaff()) S.view = 'team';
  if (!okTab(S.view, S.tab)) S.tab = 'game'; $('#bell').hidden = !inn; $('#bell').setAttribute('aria-pressed', S.tab === 'ntf');
  $('#sw').hidden = !isStaff(); $('#v-staff').textContent = isHead() || !isStaff() ? '운영진' : '총무'; document.querySelector('.bar').classList.toggle('none', !inn);
  $('#who').innerHTML = val(ME.uid ? h`<span>${pn(ME.p) !== '(삭제된 선수)' ? pn(ME.p) : ME.name || ME.nick || '카카오 로그인'}${inn && ME.role !== 'team' ? ' · ' + ROLE[ME.role] : ''}</span><button data-a="logout">로그아웃</button>` : ''); $('#v-team').setAttribute('aria-pressed', S.view === 'team'); $('#v-staff').setAttribute('aria-pressed', S.view === 'staff');
  // 내가 답할 것이 남아 있으면 메뉴와 "팀원" 단추에 숫자를 붙인다
  const left = inn ? todo(ME.p) : 0, dot = left > 0 && h`<i class="dot" aria-label="답할 투표 ${left}개">${left}</i>`; $('#v-team').innerHTML = val(h`팀원${S.view === 'staff' && dot}`);
  const tabs = !inn ? [] : tabsOf(S.view).map(([k, t]) => h`<button data-a="tab" data-v="${k}" ${S.tab === k ? new Raw('aria-current="page"') : ''}>${t}${S.view === 'team' && k === 'game' && dot}</button>`);
  const nav = $('#tabs'), nh = val(tabs); nav.classList.toggle('many', tabs.length > 6); if (nav._h !== nh) { nav.innerHTML = nav._h = nh; }
  const a = document.activeElement, key = a && app.contains(a) ? a.id ? '#' + CSS.escape(a.id) : a.dataset.a ? `[data-a="${a.dataset.a}"][data-v="${CSS.escape(a.dataset.v || '')}"]${a.dataset.p ? `[data-p="${CSS.escape(a.dataset.p)}"]` : ''}` : '' : '', ss = a?.selectionStart;
  const sx = [...app.querySelectorAll('.scroll,.strip')].map(e => e.scrollLeft);
  const v = { game: S.view === 'team' ? vTeamGame : vGame, collect: vCollect, line: vLine, rec: vRec, opp: vOpp, man: vMan, money: vMoney, cal: vCal, due: vDues, ntf: vSet, me: () => h`${vMe()}${nmine()}` }[S.tab];
  app.innerHTML = val(inn ? v() : vDoor());
  app.querySelectorAll('.scroll,.strip').forEach((e, i) => e.scrollLeft = sx[i] || 0);
  if (key) { const e = app.querySelector(key); if (e) { e.focus({ preventScroll: true }); try { if (ss != null) e.setSelectionRange(ss, ss); } catch {} } }
  if (inn) try { localStorage.setItem('rd', JSON.stringify({ view: S.view })); } catch {}
}
const go = () => { S.sel = null; S.f = {}; S.form = ''; S.ed = ''; S.arm = ''; if (ME.role === 'team' && Object.keys(LATER).some(c => !subs[c] && !later(c))) connect(); };
const setHash = () => { const x = '#' + S.view + '-' + S.tab; if (location.hash !== x) location.hash = x; };
const fromHash = () => { const m = location.hash.match(/^#(team|staff)-(\w+)$/); if (m && okTab(m[1], m[2]) && (m[1] !== S.view || m[2] !== S.tab)) { S.view = m[1]; S.tab = m[2]; go(); paint(true); } };

/* ---------- 라인업 조작 ---------- */
const setDraft = d => { const g = cur(); return save('drafts/' + g.id, tidy(d)); };
function place(pid, k) {
  const d = draft(cur()), from = posOf(d, pid), old = d.pos[k]; S.sel = null;
  if (k === 'bench') { if (from) delete d.pos[from]; return setDraft(d); }
  if (old === pid) return paint(true);
  if (from) { if (old) d.pos[from] = old; else delete d.pos[from]; } else if (old) d.order = d.order.map(x => x === old ? pid : x);
  d.pos[k] = pid; if (k === 'P') d.sp = pid; setDraft(d);
}

/* ---------- 누르기 ---------- */
const arm = v => { if (S.arm === v) { S.arm = ''; return true; } S.arm = v; paint(true); setTimeout(() => { if (S.arm === v) { S.arm = ''; paint(); } }, 4000); return false; };
const A = {
  async non() {
    if (Push.st() !== 'off') { S.nh = !S.nh; return paint(true); }
    S.nw = 1; paint(true); try { await Push.on(); toast('알림을 켰어요.'); if (S.tab === 'ntf') nload(); } catch (e) { toast(e.message || '알림을 켜지 못했어요.'); } S.nw = 0; paint(true);
  },
  noff() { if (arm('noff')) Push.off().then(() => toast('이 기기의 알림을 껐어요.'), () => toast('이 기기의 알림을 껐어요.')); else toast('한 번 더 누르면 꺼져요.'); },
  async ntest() { S.nw = 1; paint(true); try { await Push.test(); toast('보냈어요. 잠시 뒤 알림이 떠요.'); } catch (e) { toast(e.message); } S.nw = 0; paint(true); },
  nx() { try { localStorage.setItem('rd_ntf', '1'); } catch {} toast(ME.role === 'wait' ? '승인된 뒤 위쪽 종 모양에서 켤 수 있어요.' : '위쪽 종 모양에서 언제든 켤 수 있어요.'); paint(true); }, nout() { Push.out(); },
  // 저절로 보내는 때
  nset(v, k) { save('base/notify', { ...Notify.rules(D.base.notify), [k]: k === 'vote' ? v : +v }).then(x => x && toast(v === '' || v === '0' ? '이 알림은 보내지 않아요.' : '바꿨어요.')); },
  // 내 알림: 받을 종류
  async npref(k) { const v = !S.np[k]; S.np = { ...S.np, [k]: v }; paint(true); try { await Push.call({ do: 'pref', k, v }); toast(`${{ vote: '투표', game: '경기', due: '회비' }[k]} 알림을 ${v ? '받아요' : '받지 않아요'}.`); } catch (e) { S.np = { ...S.np, [k]: !v }; toast(e.message); } if (isStaff()) nload(); else paint(true); },
  // 자동 문구 고치기
  ntpl(k) { const m = ntpl(k); S.form = 'tpl:' + k; S.no = S.nc = null; S.f = { nt: m.t, nb: m.b }; paint(true); }, nclose() { S.form = ''; S.no = null; S.f = {}; paint(true); },
  nreset(k) { S.nc = null; S.f.nt = Notify.TPL[k].t; S.f.nb = Notify.TPL[k].b; paint(true); },
  ncheck(k) { const t = (S.f.nt || '').trim(), b = (S.f.nb || '').trim(), bad = [...Notify.wrong(k, t), ...Notify.wrong(k, b)]; if (!t) return toast('제목을 적어 주세요.'); if (bad.length) return toast(`이 알림에서는 {${bad[0]}} 칸을 쓸 수 없어요.`); return { t, b }; },
  nput(k, m) { const R = nrule(), msg = { ...R.msg }; if (m.t === Notify.TPL[k].t && m.b === Notify.TPL[k].b) delete msg[k]; else msg[k] = m; return save('base/notify', { ...R, msg }); },
  ntsave(k) { const m = A.ncheck(k); if (m) A.nput(k, m).then(x => { if (x) { A.nclose(); toast('문구를 바꿨어요. 다음 알림부터 이렇게 나가요.'); } }); },
  // 마지막으로 커서가 있던 곳(없으면 내용 끝)에 칸을 넣는다. 단추를 누르면 커서가 사라져서 S.nc에 적어 둔다
  ntok(v) { const a = document.activeElement, c = nfocus.includes(a?.id) ? { id: a.id, at: [a.selectionStart, a.selectionEnd] } : S.nc, e = $('#' + (c?.id || 'nb')), at = c?.at || [e.value.length, e.value.length], s = `{${v}}`; if (e.value.length - (at[1] - at[0]) + s.length > e.maxLength) return toast('글이 길어서 더 넣을 수 없어요.'); e.setRangeText(s, at[0], at[1], 'end'); S.f[e.id] = e.value; S.nc = { id: e.id, at: [at[0] + s.length, at[0] + s.length] }; $('#npv').innerHTML = val(npre()); },
  ndk(k) { const R = nrule(), dk = ['m', 'l', 'f', 'e'].filter(x => x === k ? !R.dk.includes(x) : R.dk.includes(x)).join(''); save('base/notify', { ...R, dk }).then(x => x && toast(dk ? `자동으로 알릴 돈: ${[...dk].map(c => Notify.KIND[c]).join(', ')}` : '자동으로 보내지 않아요.')); },
  // 직접 보내는 알림. 다른 화면에서 눌러도 알림 메뉴로 와서 연다
  nopen(src, m) {
    const c = nctx(src); if (!c) return toast('지금은 보낼 수 없는 알림이에요.'); const o = typeof m === 'object' && m || {}, tpl = o.t != null ? o : ntpl(c.key);
    if (S.tab !== 'ntf') { S.tab = 'ntf'; go(); S.nt = S.np = null; setHash(); }
    S.form = 'note'; S.nc = null; S.no = { src, key: c.key, ids: o.ids || c.who.filter(x => src || !resting(x.p, ym0())).map(x => x.p.id), plan: !!o.d, d: o.d || today(), h: o.h || Notify.HOURS.find(x => x > new Date().getHours()) || 9, id: o.id || '' }; S.f = { nt: tpl.t, nb: tpl.b }; if (!o.d && new Date().getHours() >= 21) S.no.d = plus(today(), 1);
    paint(true); $('.nw')?.scrollIntoView({ block: 'start' });
  },
  npick(v) { const o = S.no; o.ids = o.ids.includes(v) ? o.ids.filter(x => x !== v) : [...o.ids, v]; paint(true); }, nall(v) { const a = nwho().map(x => x.p.id), y = v && v !== 'all' && ngoing(v); S.no.ids = !v ? [] : y ? a.filter(x => y.includes(x)) : a; paint(true); },
  nwhen(v) { S.no.plan = !!v; paint(true); }, nd(v) { S.no.d = v || today(); const ok = S.no.d === today() ? Notify.HOURS.filter(x => x > new Date().getHours()) : Notify.HOURS; if (ok.length && !ok.includes(S.no.h)) S.no.h = ok[0]; paint(true); }, nh(v) { S.no.h = +v; },
  nkeep() { const k = S.no.key, m = A.ncheck(k); if (m) A.nput(k, m).then(x => x && toast(`다음부터 ${nfor(S.no?.src || '')} 알림을 열면 이 문구로 시작해요.`)); },
  async nsend() {
    const o = S.no, m = A.ncheck(o.key); if (!m) return; if (!o.plan && !arm('nsend')) return;
    const ids = nwho().map(x => x.p.id).filter(x => o.ids.includes(x)), c = { src: o.src, ids, ...m }; S.nw = 1; paint(true); let ok = 0;
    try { if (o.plan) { await Push.call({ do: 'plan', c, d: o.d, h: o.h, ...(o.id && { id: o.id }) }); toast(`${md(o.d)}(${dow(o.d)}) ${Notify.hsay(o.h)}에 보내요.`); } else { const r = await Push.call({ do: 'send', c }); toast(r.to.length ? `${r.to.length}명에게 보냈어요.` : '받을 수 있는 사람이 없어 보내지 않았어요.'); } ok = 1; } catch (e) { toast(e.message); }
    S.nw = 0; if (ok) { S.form = ''; S.no = null; S.f = {}; } await nload();
  },
  nplan(v) { const x = S.nt.plans.find(y => y.id === v); if (x) A.nopen(x.src, x); }, async nunplan(v) { if (!arm('u' + v)) return; try { await Push.call({ do: 'unplan', id: v }); toast('예약을 취소했어요.'); } catch (e) { toast(e.message); } nload(); },
  nasky() { const m = Notify.gameTpl(S.ask); S.ask = null; A.nopen('', m); }, naskn() { S.ask = null; paint(true); },
  login() { Cloud.login(); }, logout() { onUser(null, ''); Cloud.logout(); },
  join() {
    const n = (S.f.jname ?? ME.name).trim(); if (!n) return toast('이름을 적어 주세요.'); S.form = ''; S.f = {};
    db.set('members/' + ME.uid, { nick: ME.nick, name: n, ok: false, role: 'team', p: '', wait: ME.wait, at: Date.now() }).then(() => toast('운영진에게 확인을 요청했어요.'), () => toast('저장하지 못했어요. 다시 눌러 주세요.'));
  },
  wvote(v, g) { if (!D.games[g] || win(D.games[g]).st !== 'on') { paint(true); return toast('지금은 투표 기간이 아니에요.'); } db.set('members/' + ME.uid, { nick: ME.nick, name: ME.name, ok: false, role: 'team', p: '', wait: { ...Object.fromEntries(Object.entries(ME.wait).filter(([k]) => D.games[k]?.d >= today())), [g]: { v, at: Date.now() } }, at: Date.now() }).catch(() => toast('저장하지 못했어요. 다시 눌러 주세요.')); },
  // 확인하면서 기다리는 동안 받아 둔 답을 참석 명단으로 옮긴다
  async mok(v) {
    const m = D.members[v], p = S.f['mp_' + v] ?? guess(m); if (!p || linked(p)) return toast('연결할 선수를 골라 주세요.');
    const w = Object.entries(m.wait || {}).filter(([g, x]) => D.games[g] && VT[x.v]); delete S.f['mp_' + v];
    if (!await save('members/' + v, { ...m, ok: true, p, role: 'team', wait: {} })) return;
    const r = await Promise.all(w.map(([g, x]) => save('votes/' + g + '__' + p, { g, p, v: x.v, m: '', at: x.at || Date.now(), by: v }))); const told = await Push.call({ do: 'join', id: v }).then(x => x.to.length > 0, () => false); // 본인이 알림을 켜 두었으면 승인된 것을 알린다
    toast(r.every(Boolean) ? `${pn(p)} 님을 연결했어요.${w.length ? ' 받아 둔 답도 넣었어요.' : ''}${told ? ' 승인 알림을 보냈어요.' : ''}` : '연결은 했지만 받아 둔 답을 넣지 못했어요.');
  },
  mno(v) { if (arm(v)) { S.ed = ''; save('members/' + v, null); } }, med(v) { S.f = { upaste: S.f.upaste }; S.ed = v; paint(true); },
  mrole(k, v) { save('members/' + v, { ...D.members[v], role: k }).then(x => x && toast(`권한을 ${ROLE[k]}(으)로 바꿨어요.`)); },
  mlink(v) { const p = S.f['mp_' + v] ?? D.members[v].p, o = p && linked(p); if (o && o.id !== v) return toast('이미 다른 사람과 연결된 선수예요.'); S.f = { upaste: S.f.upaste }; S.ed = ''; save('members/' + v, { ...D.members[v], p }).then(x => x && toast('저장했어요.')); },
  async dbload(f) { try { const all = JSON.parse(await f.text()); if (!Object.keys(all).some(k => k.startsWith('players/'))) throw 0; toast('자료를 넣고 있어요.'); toast(`${await db.load(all)}개를 넣었어요.`); } catch (e) { toast(e?.code === 'permission-denied' ? '감독 권한으로 로그인해야 넣을 수 있어요.' : '자료 파일을 읽지 못했어요.'); } },
  view(v) { S.view = v; S.tab = 'game'; S.vp = null; go(); setHash(); paint(true); }, seg(v, p) { S.seg[p] = v; if (p === 'rec') S.tm = ''; paint(true); }, cset(v, p) { S[p] = v; paint(true); }, low() { S.low = !S.low; paint(true); },
  undo() { const x = undo; if (!x) return; toast('되돌리고 있어요.'); if (typeof x === 'function') return x().then(k => k && toast('원래대로 되돌렸어요.')); const [c, i] = x[0].split('/'); save(x[0], typeof x[1] === 'function' ? x[1](D[c][i]) : x[1]).then(k => k && toast('원래대로 되돌렸어요.')); },
  vcyc(_, p) { const id = cur().id + '__' + p, o = D.votes[id], v = { yes: 'no', no: 'maybe', maybe: o?.m ? 'yes' : '' }[o?.v] ?? 'yes'; save('votes/' + id, v ? { g: cur().id, p, v, m: o?.m || '', at: Date.now(), by: ME.uid } : null).then(k => k && toast(`${pn(p)} ${VT[o?.v] || '미응답'} → ${VT[v] || '미응답'}`, ['votes/' + id, o || null])); },
  // 모임·기타 투표. 답은 한 사람 칸만 바꿔 저장한다
  pput(id, p, a) { return part('polls/' + id, { a: { [p]: { v: a.v || '', c: a.c || [], m: a.m || '', at: Date.now(), by: ME.uid } } }); },
  pans(id, p, f) {
    const x = polls().find(y => y.id === id); if (!p || !x) return; if (S.view === 'team' && pend(x)) { paint(true); return toast('마감한 투표예요.'); }
    const o = ans(x, p), a = f(x, { ...o }); S.pv = id; const mine = S.view === 'team';
    A.pput(id, p, a).then(k => { if (!k) return; const y = polls().find(z => z.id === id), ok = y && full(y, p), n = todo(p); toast(mine ? ok ? `답을 저장했어요: ${psay(y, ans(y, p))}.${n ? ` 투표 ${n}개가 더 남았어요.` : ''}` : a.v ? '보기도 골라 주세요.' : a.c.length ? `${pword(x).yes} 여부도 골라 주세요.` : '아직 고른 것이 없어요.' : `${pn(p)}: ${psay(x, a) || '답 없음'}`, mine ? null : () => A.pput(id, p, o)); });
  },
  pvote(v, p) { const [k, id] = v.split('|'); A.pans(id, p, (x, a) => ({ ...a, v: k, c: k === 'no' ? [] : a.c })); },
  ppick(v, p) { const [i, id] = v.split('|'); A.pans(id, p, (x, a) => ({ ...a, c: x.mu ? a.c.includes(i) ? a.c.filter(y => y !== i) : [...a.c, i] : [i] })); },
  pnone(id, p) { A.pans(id, p, () => ({ v: '', c: [], m: '' })); },
  pmemo(id, p) { const x = polls().find(y => y.id === id), m = (S.f['pm_' + id] ?? '').trim(); if (!x) return; if (pend(x)) return toast('마감한 투표예요.'); S.pv = id; const a = ans(x, p); if (S.f['pm_' + id] == null) return toast('한마디를 적어 주세요.'); delete S.f['pm_' + id]; A.pput(id, p, { ...a, m }).then(k => k && toast('한마디를 저장했어요.')); },
  pwho(v) { S.pp = S.pp === v ? '' : v; paint(true); },
  popen(v) { S.pv = v; S.pp = ''; paint(true); },
  pgo(v) { S.tab = S.view === 'team' ? 'game' : 'collect'; go(); S.seg[S.view === 'team' ? 'team' : 'col'] = S.view === 'team' ? '1' : '3'; S.pv = v; S.pp = ''; setHash(); paint(true); setTimeout(() => $('#pl_' + CSS.escape(v))?.scrollIntoView({ block: 'start' }), 0); },
  pnew() { S.tab = 'collect'; go(); S.seg.col = '3'; setHash(); A.pform(''); scrollTo(0, 0); },
  pform(id) { const x = id ? polls().find(y => y.id === id) : null; S.f = {}; S.form = 'poll:' + id; S.po = x?.o.length ? x.o.map(o => ({ ...o })) : [{ i: uid(), t: '' }, { i: uid(), t: '' }]; paint(true); setTimeout(() => $('.pf')?.scrollIntoView({ block: 'nearest' }), 0); },
  pkind2(k) { const keepT = S.f.p_t != null && !Object.values(PKD).some(x => x.t === S.f.p_t) ? { p_t: S.f.p_t } : {}, f = S.f; S.f = { ...Object.fromEntries(Object.entries(f).filter(([y]) => /^(po_|p_(d|tm|pl|m|z)$)/.test(y))), ...keepT, p_k: k }; paint(true); },
  ptog(n, on) { S.f['p_' + n] = !!on; paint(true); },
  pmore() { if (S.po.length >= 12) return toast('보기는 12개까지 넣을 수 있어요.'); S.po.push({ i: uid(), t: '' }); paint(true); $('#po_' + S.po[S.po.length - 1].i)?.focus(); },
  pless(i, id) { const x = id && polls().find(y => y.id === id); if (x && players().some(p => ans(x, p.id).c.includes(i))) return toast('이미 고른 사람이 있는 보기예요. 이름만 바꿀 수 있어요.'); if (S.po.length <= 2) return toast('보기는 두 개 이상 있어야 해요.'); S.po = S.po.filter(o => o.i !== i); paint(true); },
  pollsave(id) {
    const o = id ? polls().find(x => x.id === id) : null, k = S.f.p_k ?? o?.k ?? 'meal', K = PKD[k], v = (n, z = '') => String(S.f['p_' + n] ?? o?.[n] ?? z).trim(), att = S.f.p_att ?? (o ? !!o.att : !!K.att), pick = S.f.p_pick ?? (o ? o.o.length > 0 : !!K.pick), mu = S.f.p_mu ?? (o ? !!o.mu : !!K.mu);
    const op = pick ? S.po.map(x => ({ i: x.i, t: (S.f['po_' + x.i] ?? x.t).trim() })).filter(x => x.t) : [], t = v('t', K.t), z = v('z', plus(today(), 4)), d = v('d');
    if (!t) return toast('제목을 적어 주세요.'); if (!att && !pick) return toast('참석 여부나 보기 고르기 가운데 하나는 켜 주세요.'); if (pick && op.length < 2) return toast('보기를 두 개 이상 적어 주세요.'); if (new Set(op.map(x => x.t)).size < op.length) return toast('같은 보기가 두 번 들어 있어요.');
    const lost = o && o.o.find(x => !op.some(y => y.i === x.i) && players().some(p => ans(o, p.id).c.includes(x.i))); if (lost) return toast(`"${lost.t}"은(는) 이미 고른 사람이 있어서 뺄 수 없어요.`);
    if (!/^\d{4}-\d\d-\d\d$/.test(z)) return toast('마감일을 골라 주세요.'); if (!o && z < today()) return toast('마감일이 이미 지났어요.'); if (d && z > d) return toast('마감일은 모이는 날짜보다 늦을 수 없어요.');
    const b = { k, t, m: v('m'), att, q: pick ? v('q', K.q) : '', o: op, mu: pick && mu, d, tm: v('tm'), pl: v('pl'), cost: att ? Math.max(0, +v('cost') || 0) : 0, z }, n = id || uid();
    S.form = ''; S.f = {}; S.pv = n; (o ? part('polls/' + n, { ...b, ...(z >= today() && o.z < today() ? { end: false } : {}) }) : save('polls/' + n, { ...b, a: {}, at: Date.now(), by: ME.uid })).then(x => x && toast(o ? '고쳤어요.' : '투표를 올렸어요. 알림이나 요청 문구로 알려 주세요.'));
  },
  pstop(id) { const x = polls().find(y => y.id === id), on = !pend(x), b = on ? { end: true } : { end: false, z: x.z < today() ? today() : x.z }; part('polls/' + id, b).then(k => k && toast(on ? '마감했어요.' : `다시 열었어요. ${wd(b.z)} 밤까지 받아요.`, () => part('polls/' + id, { end: !!x.end, z: x.z }))); },
  pdel(id) { if (arm('x' + id)) { S.pv = ''; save('polls/' + id, null).then(k => k && toast('삭제했어요.')); } },
  // 참석자를 대상으로 총무의 걷을 돈을 만든다. 리그 투표면 리그비, 나머지는 기타
  pbill(id) {
    const x = polls().find(y => y.id === id), go2 = b => { S.tab = 'money'; go(); S.seg.money = '3'; S.bl = b; setHash(); paint(true); scrollTo(0, 0); }; if (D.dues[x.bill]) return go2(x.bill); if (!arm('b' + id)) return;
    const n = 'c' + uid(), who = ptally(x).yes.map(p => p.id); Promise.all([save('dues/' + n, { kind: x.k === 'league' ? '리그비' : '기타', title: x.t.slice(0, 30), d: today(), amount: x.cost || 0, who, paid: {} }), part('polls/' + id, { bill: n })]).then(r => r.every(Boolean) && toast(x.cost ? `${who.length}명에게 ${won(x.cost)}씩 걷도록 만들었어요.` : `${who.length}명을 넣었어요. 1인 금액을 저장해 주세요.`)); go2(n);
  },
  tab(v) { S.tab = v; S.nt = S.np = null; S.vp = null; S.pv = ''; S.pp = ''; if (v === 'rec' && S.seg.rec === 'in') S.seg.rec = 'rank'; S.tm = ''; go(); setHash(); paint(true); scrollTo(0, 0); },
  paste() { A.tab('rec'); S.seg.rec = 'in'; paint(true); },
  ry(v) { S.ry = v; paint(true); }, rl(v) { S.rl = v; paint(true); }, rset(v) { [S.ry, S.rl] = v.split('|'); paint(true); }, oy(v) { S.oy = v; S.bp = ''; paint(true); }, ol(v) { S.ol = v; S.div = ''; S.bp = ''; paint(true); },
  dy(v) { S.dy = v; paint(true); }, mp(v) { S.mp = v; S.mly = ''; paint(true); }, mly(v) { S.mly = v; paint(true); }, pick(v) { S.gid = v; go(); paint(true); }, calgo(v) { A.tab('game'); A.pick(v); scrollTo(0, 0); }, cy(v) { S.cy = v; paint(true); }, cm(v) { S.cm = v; paint(true); }, opp(v) { S.opp = v; S.bp = S.div = S.ol = S.oy = ''; go(); paint(true); }, bp(v) { S.bp = v; paint(true); }, div(v) { S.div = v; S.bp = ''; paint(true); }, sort(v, p) { const [c, d] = S.so[p]; S.so[p] = [v, c === v ? -d : v === 'rk' || v === 'name' ? 1 : -1]; paint(true); },
  tm(v) { S.tm = v; S.seg.tm = 'team'; paint(true); scrollTo(0, 0); }, tmo(v) { A.tab('opp'); A.opp(v); },
  form(v) { S.f = {}; S.form = v; paint(true); },
  vote(x, p) {
    const [v, gid] = x.split('|'), g = D.games[gid] && { id: gid, ...D.games[gid] }; if (!p || !g) return; if (win(g).st !== 'on') { paint(true); return toast('지금은 투표 기간이 아니에요.'); }
    const id = gid + '__' + p, o = D.votes[id]; save('votes/' + id, { g: gid, p, v, m: o?.m || '', at: Date.now(), by: ME.uid }).then(k => { const n = k && week(g).filter(y => win(y).st === 'on' && !vote(y.id, p)).length; k && toast(`${week(g).length > 1 ? g.t + ' ' + g.opp + '전 ' : ''}${VT[v]}으로 저장했어요.${n ? ` ${n}경기 더 답해 주세요.` : ''}`); });
  },
  vmemo(gid, p) { const id = gid + '__' + p, o = D.votes[id]; if (!o) return; const m = (S.f['vm_' + gid] ?? o.m ?? '').trim(); delete S.f['vm_' + gid]; save('votes/' + id, { ...o, m, at: Date.now(), by: ME.uid }).then(k => k && toast('한마디를 저장했어요.')); },
  vopen(v) { if (!arm('v' + v)) return; const g = { ...D.games[v] }, w = win(g); if (w.st === 'end') g.vz = g.d > today() ? plus(g.d, -1) : g.d; g.va = today(); save('games/' + v, g).then(k => k && toast(`투표를 열었어요. ${wd(win(g).z)} 밤까지 받아요.`)); },
  gw(v) { const { ...g } = D.games[v]; save('games/' + v, { ...g, gw: !g.gw }); },
  gsave(v) {
    const o = v ? D.games[v] : { t: '14:00' }, n = { ...o }; for (const k of ['d', 't', 'opp', 'league', 'place', 'us', 'them']) if (S.f['g_' + k] != null) n[k] = S.f['g_' + k].trim();
    if (!n.d || !n.opp) return toast('날짜와 상대 팀은 꼭 필요해요.');
    for (const k of ['us', 'them']) n[k] = n[k] === '' || n[k] == null ? '' : +n[k];
    // 날짜를 바꾸면 투표 기간도 새 날짜에 맞춘다. 직접 고친 칸만 따로 남긴다
    const [a0, z0] = autoWin(n.d), was = v && win(o), own = (k, now, z) => { const x = S.f['g_' + k]; if (x == null) { if (o.d !== n.d) delete n[k]; } else if (x && x !== z && !(o.d !== n.d && x === now)) n[k] = x; else delete n[k]; };
    own('va', was?.a, a0); own('vz', was?.z, z0); lateWin(n); const w = win(n);
    if (n.d >= today() && (w.a > w.z || w.z > n.d)) return toast('투표 시작일, 마감일, 경기 날짜 순서를 확인해 주세요.');
    const id = v || n.d.replace(/-/g, '') + '-' + uid(); S.form = ''; S.f = {}; S.gid = id; const moved = v && o.d >= today() && n.d >= today() && Notify.plays(n) && Notify.changed(o, n); save('games/' + id, n).then(k => { if (k && moved) { S.ask = { kind: 'move', g: n, was: { d: o.d, t: o.t, opp: o.opp, place: o.place } }; paint(true); scrollTo(0, 0); } return k && toast(v ? '저장했어요.' : n.d < today() ? '경기를 추가했어요.' : `경기를 추가했어요. 투표는 ${winSay(w)}.`); });
  },
  gdel(v) { if (!arm(v)) return; const o = D.games[v]; if (o && o.d >= today() && Notify.plays(o)) { S.ask = { kind: 'drop', g: { d: o.d, t: o.t, opp: o.opp, place: o.place } }; scrollTo(0, 0); } S.form = ''; S.gid = null; Object.keys(D.votes).filter(k => D.votes[k].g === v).forEach(k => save('votes/' + k, null)); ['drafts', 'lineups'].forEach(c => D[c][v] && save(c + '/' + v, null)); save('games/' + v, null); },
  auto() { const g = cur(), n = auto(g.id, draft(g)); if (!n) return toast('뛸 수 있는 참석자가 9명보다 적어요.'); S.sel = null; setDraft(n); toast('초안을 짰어요. 자리를 바꿔 보세요.'); },
  clear() { const d = draft(cur()); S.sel = null; setDraft({ ...d, pos: {}, order: [], sp: '' }); },
  chip(v) { S.sel = S.sel === v ? null : v; paint(true); },
  slot(k) { const p = draft(cur()).pos[k]; if (S.sel) return S.sel === p ? A.chip(p) : place(S.sel, k); if (p) { S.sel = p; paint(true); } else toast('먼저 넣을 선수를 눌러 주세요.'); },
  up(v) { A.mv(v, -1); }, dn(v) { A.mv(v, 1); }, mv(v, s) { const d = draft(cur()), i = d.order.indexOf(v); [d.order[i], d.order[i + s]] = [d.order[i + s], d.order[i]]; setDraft(d); },
  lmemo() { const d = draft(cur()); d.memo = S.f.lmemo; delete S.f.lmemo; setDraft(d).then(k => k && toast('메모를 저장했어요.')); },
  pub() { const g = cur(), d = draft(g); if (S.f.lmemo != null) { d.memo = S.f.lmemo; delete S.f.lmemo; setDraft(d); } save('lineups/' + g.id, d).then(k => k && toast('팀원 화면에 공개했어요.')); },
  msg(v, p) { if (v === 'line' && S.f.lmemo != null) A.lmemo(); const [t, x] = message(v, p); $('#dt').textContent = t; $('#dx').value = x; $('#dlg').showModal(); },
  ksave() {
    const y = String(S.f.ky ?? thisY()).trim(), t = S.f.kt || '', o = D.base.kbo || null; if (!t.trim()) return toast('KBO 기록 표를 먼저 붙여 넣어 주세요.'); if (!/^20\d\d$/.test(y)) return toast('연도를 네 자리로 적어 주세요.');
    const r = My.parse(t, window.KBO); if (r.miss.length) return toast(`표에서 ${r.miss.join(', ')} 칸을 찾지 못했어요. 첫 줄의 항목 이름을 확인해 주세요.`); if (r.n < 10) return toast(`타자를 ${r.n}명만 읽었어요. 10명은 있어야 비교할 수 있어요.`);
    delete S.f.kt; save('base/kbo', { year: y, rows: r.rows, at: today() }).then(k => k && toast(`KBO 타자 ${r.n}명을 저장했어요.${r.soft.length ? ` ${r.soft.join(', ')} 칸은 없어서 0으로 봤어요.` : ''}`, ['base/kbo', o]));
  },
  kreset() { const o = D.base.kbo; save('base/kbo', null).then(k => k && toast('앱에 든 기록으로 되돌렸어요.', ['base/kbo', o])); },
  mark() { $('#dt').textContent = '담기 버튼 코드'; $('#dx').value = MARK; $('#dlg').showModal(); },
  copy() { const x = $('#dx'); navigator.clipboard.writeText(x.value).then(() => { $('#dlg').close(); toast('복사했어요.'); }).catch(() => { x.focus(); x.select(); toast('선택해 뒀어요. 길게 눌러 복사해 주세요.'); }); },
  parse() {
    const t = S.f.paste || ''; if (!t.trim()) return toast('박스스코어를 먼저 붙여 넣어 주세요.');
    // 시즌: 고른 해 > 분류에 적힌 해('26년 일요4부') > 올해. 1, 2월은 다음 해 날짜이고(연도가 적힌 전반기 분류는 그 해), 아직 오지 않은 날짜면 한 해 앞으로 본다
    const py = S.f.py || ''; S.sched = parseSchedule(t, py && py !== thisY() ? py + '-07-01' : today());
    S.parsed = parseBoxscores(t).map(g => { const m = g.division.match(/^(\d{2})년/), y = +(py || (m ? '20' + m[1] : thisY())) + (g.mmdd < '03' && !(m && !/후\)/.test(g.division))); g.d = `${y}-${g.mmdd}`; if (g.d > today()) g.d = `${y - 1}-${g.mmdd}`; const hit = py ? [] : [...new Set(sched().filter(x => x.d.slice(5) === g.mmdd && pair(x, g.teams[0].name, g.teams[1].name)).map(x => x.d))]; if (hit.length === 1) g.d = hit[0]; g.id = boxId(g); return g; }); paint(true);
  },
  pclear() { S.f.paste = ''; S.parsed = S.sched = null; paint(true); },
  async psave() {
    const gs = S.parsed, sc = S.sched || []; let ok = 0;
    S.parsed = S.sched = null; S.f.paste = '';
    for (const g of gs) {
      ok += await save('box/' + g.id, boxDoc(g)) ? 1 : 0;
      const us = g.teams.find(t => same(t.name, US)), op = g.teams.find(t => t !== us); if (!us) continue;
      const x = games().find(y => y.d === g.d && same(y.opp, op.name));
      if (x) { const { id, ...o } = x; await save('games/' + id, { ...o, us: us.r, them: op.r }); }
      else if (!inBase(US, g.d) && yr(g.d, g.division) === thisY()) await save('games/' + g.id, { d: g.d, t: g.time, opp: op.name, league: g.league, place: g.place, us: us.r, them: op.r, gw: true });
    }
    if (sc.length) await keepSched(sc, today());
    toast(ok < gs.length ? `${gs.length}경기 중 ${ok}경기만 저장했어요.` : [ok && `박스스코어 ${ok}경기`, sc.length && `일정 ${sc.length}개`].filter(Boolean).join(', ') + ' 저장했어요.');
  },
  async sapply() { const nw = fresh(), au = D.base.auto; if (!nw.length) return; const all = readRows(au.rows), pl = plan(nw, all), n = pl.length, tell = pl.filter(p => p.k !== 'off' && p.g.us === '' && p.g.d >= today()); await keepSched(nw, au.ok, all); if (!await save('base/auto', { ...au, rows: '' })) return; toast(n ? `우리 경기 ${n}건을 반영했어요.` : '일정을 반영했어요.'); if (!tell.length) return;
    const p = tell[0]; S.ask = tell.length === 1 && p.k !== 'add' ? { kind: 'move', g: { ...p.g, place: p.g.place || p.x.place }, was: { d: p.x.d, t: p.x.t, opp: p.x.opp, place: p.x.place } } : { kind: 'plan', add: tell.filter(y => y.k === 'add').length, list: tell.map(y => y.k === 'add' ? `${wd(y.g.d)} ${y.g.t} ${y.g.opp}` : planSay(y)) }; paint(true); scrollTo(0, 0);
  },
  cx(v) { S.cx = S.cx === v ? '' : v; paint(true); }, calimg() { A.tab('cal'); S.seg.cal = 'us'; S.cx = 'img'; paint(true); },
  async shshare() { try { await navigator.share({ files: [S.sh.file] }); } catch (e) { if (e.name !== 'AbortError') toast('공유하지 못했어요. 이미지를 저장해서 올려 주세요.'); } },
  shsave() { const a = document.createElement('a'); a.href = S.sh.url; a.download = S.sh.file.name; document.body.append(a); a.click(); a.remove(); toast('이미지를 저장했어요.'); },
  calout() { Push.out('/#team-cal'); },
  calcopy(v) { const u = v === 'g' ? gcid() : calUrl('https'); navigator.clipboard.writeText(u).then(() => toast(v === 'g' ? '복사했어요. 카카오톡 나에게 보내서 컴퓨터에서 열어 주세요.' : '주소를 복사했어요.')).catch(() => { $('#dt').textContent = '캘린더 주소'; $('#dx').value = u; $('#dlg').showModal(); }); },
  gol() { S.gol = !S.gol; },
  async gorun() {
    if (S.going) return; S.going = true; paint(true);
    try {
      const r = await fetch('/api/schedule', { method: 'POST', headers: { Authorization: 'Bearer ' + await db.token(), 'Content-Type': 'application/json' }, body: JSON.stringify({ do: 'run' }) }), j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.err || '게임원을 읽지 못했어요');
      toast([j.add && `새 기록 ${j.add}경기`, j.fix && `고쳐진 기록 ${j.fix}경기`, j.results.length && `결과 ${j.results.length}건`, j.wait.length && `확인할 일정 ${j.wait.length}건`].filter(Boolean).join(', ') || `새로 바뀐 것이 없어요. 최근 한 달 ${j.box}경기를 확인했어요.`);
    } catch (e) { toast(e.message || '게임원을 읽지 못했어요'); }
    S.going = false; paint(true);
  },
  more() { S.more = !S.more; paint(true); }, fclear() { S.file = null; paint(true); },
  async fload(f) {
    try {
      const j = JSON.parse(await f.text()); if (j.v !== 1 || !Array.isArray(j.sched) || !Array.isArray(j.box)) throw 0;
      const all = j.box.map(fromFile), box = all.filter(Boolean), old = k => JSON.stringify(D.box[k] && boxKeys(D.box[k]));
      S.file = { made: j.made, peers: j.peers || [], sched: readRows(j.sched.map(r => r.map(x => String(x ?? '').replace(/[\t\n]/g, ' ')).join('\t')).join('\n')), box, bad: all.length - box.length, fresh: box.filter(x => old(x.id) !== JSON.stringify(boxKeys(x.doc))) }; paint(true);
    } catch { toast('수집 파일이 아니에요. 앱에_넣을_기록.json을 골라 주세요.'); }
  },
  async fsave() {
    const m = S.file; if (!m || S.busy) return; S.busy = true; const say = t => { toast(t); clearTimeout(tt); };
    const jobs = m.fresh.map(x => ['box/' + x.id, x.doc]); let i = 0, bad = 0; say('넣는 중이에요. 화면을 닫지 마세요.');
    if (m.peers.length) await save('base/peers', { json: JSON.stringify(m.peers), at: m.made });
    await keepSched(m.sched, m.made);
    const run = async () => { while (i < jobs.length) { const [p, d] = jobs[i++]; if (!await save(p, d)) bad++; if (i % 10 === 0) say(`박스스코어 ${i}/${jobs.length}`); } }; await Promise.all([1, 2, 3, 4, 5, 6].map(run));
    S.busy = false; if (!bad) S.file = null; paint(true); toast(bad ? `${bad}경기를 넣지 못했어요. 다시 눌러 주세요.` : `경기 결과 ${m.sched.length}개, 박스스코어 ${jobs.length}경기를 넣었어요.`);
  },
  bdel(v) { if (arm(v)) save('box/' + v, null); },
  smemo(v) { const s = list('scout').find(s => same(s.team, v)), t = S.f.smemo ?? s?.text ?? ''; delete S.f.smemo; save('scout/' + (s?.id || 's' + hash(v)), { team: v, text: t, at: Date.now() }).then(k => k && toast('메모를 저장했어요.')); },
  padd() { const id = 'p' + uid(); S.seg.man = '1'; S.f = {}; S.ed = id; save('players/' + id, { name: '새 선수', no: '', pos: [] }); },
  ped(v) { S.f = {}; S.ed = v; paint(true); },
  ppos(k, p) { const o = D.players[p], a = o.pos || []; save('players/' + p, { ...o, pos: a.includes(k) ? a.filter(x => x !== k) : [...a, k] }); },
  pkind(k, p) {
    const o = D.players[p], st = D.staff[p] || {}, n = { ...o }; const was = kindOf({ id: p, ...o }); if (was === k) return; const row = () => document.querySelector(`.kl [data-a="pkind"][data-p="${CSS.escape(p)}"]`)?.getBoundingClientRect().top, y0 = row();
    if (k === '휴면') n.rest = ym0(); else if (n.rest) { if (n.rest < ym0()) n.log = [n.log, `${n.rest}~${plus(ym0() + '-01', -1).slice(0, 7)}`].filter(Boolean).join(' '); delete n.rest; }
    delete S.f.p_rest; if (!!st.stu !== (k === '학생') || !!st.free !== (k === '면제')) save('staff/' + p, { ...st, stu: k === '학생', free: k === '면제' });
    if (n.rest !== o.rest) save('players/' + p, n);
    const du = D.dues[ym0()]; if (k === '면제' && du?.amount > 0 && !du.paid?.[p]) save('dues/' + ym0(), { ...du, paid: { ...du.paid, [p]: 'x' } });
    const y1 = row(); if (y0 != null && y1 != null) scrollBy(0, y1 - y0);
    const m = +ym0().slice(5), to = k + (k === '면제' ? '로' : '으로'); toast(`${o.name} 님: ${k === '휴면' ? `${m}월부터 휴면이에요.` : was === '휴면' ? `${to} 돌아왔어요.${k === '면제' ? '' : ` ${m}월 회비부터 다시 세요.`}` : `${to} 바꿨어요.`}`);
  },
  // 휴면을 시작한 달 고치기. 지우면 그대로 둔다
  prest(v, p) {
    const o = D.players[p]; if (!/^\d{4}-\d\d$/.test(v) || !o?.rest || o.rest === v) return paint(true); save('players/' + p, { ...o, rest: v }).then(k => k && toast(`${o.name} 님 휴면 시작을 ${v.slice(0, 4)}년 ${+v.slice(5)}월로 고쳤어요.`));
  },
  pst(k, p) { save('staff/' + p, { ...(D.staff[p] || {}), st: k }); },
  psv(v) { const o = D.players[v], n = (S.f.p_name ?? o.name).trim(), no = (S.f.p_no ?? o.no).trim(), t = S.f.p_note, z = o.rest && S.f.p_rest; if (!n) return toast('이름을 적어 주세요.'); S.f = {}; S.ed = ''; if (t != null) save('staff/' + v, { ...(D.staff[v] || {}), note: t.trim() }); save('players/' + v, { ...o, name: n, no, ...(z ? { rest: z } : {}) }).then(k => k && toast('저장했어요.')); },
  poff(v) { if (arm(v)) { S.ed = ''; save('players/' + v, { ...D.players[v], off: true }); } },
  cparse() {
    const t = S.f.upaste || ''; if (!t.trim()) return toast('받은 답을 먼저 붙여 넣어 주세요.');
    if (Votes.isUniform(t)) { S.vp = null; S.seg.col = '2'; return A.uparse(); }
    S.seg.col = '1';
    const r = Votes.parse(t, players()); if (!r.items.length) return toast(r.unknown.length ? `선수단에 없는 이름만 있어요: ${r.unknown.join(', ')}` : '이름과 참석 여부를 찾지 못했어요.');
    S.vp = r; paint(true); $('#vprev')?.scrollIntoView({ block: 'nearest' });
  },
  vcancel() { S.vp = null; paint(true); },
  vsave() {
    const g = cur(), a = S.vp?.items; if (!g || !a) return; S.vp = null; S.f = {};
    Promise.all(a.map(x => { const id = g.id + '__' + x.p, o = D.votes[id]; return save('votes/' + id, { g: g.id, p: x.p, v: x.v, m: x.m || (o?.v === x.v ? o.m : '') || '', at: Date.now(), by: ME.uid }); })).then(r => r.every(Boolean) && toast(`${a.length}명의 답을 저장했어요.`));
  },
  ued(v) { S.f = { upaste: S.f.upaste }; S.ed = v; paint(true); },
  unew() { const id = 'u' + uid(); S.f = { upaste: S.f.upaste }; S.ed = id; save('uniform/' + id, { name: '', no: '', at: Date.now() }); },
  uparse() {
    const t = S.f.upaste || ''; if (!t.trim()) return toast('받은 답장을 먼저 붙여 넣어 주세요.');
    const a = Uniform.parseOrders(t); if (!a.length) return toast('신청 내용을 찾지 못했어요. 이름 칸이 채워져 있는지 봐 주세요.');
    let bad = 0; S.f = {}; S.ed = '';
    const jobs = a.map((n, i) => { const x = n.name && orders(false).find(o => norm(o.name) === norm(n.name)), { id: was, ...old } = x || {}, id = was || 'u' + uid(), o = { name: '', no: '', at: Date.now() + i, ...old, ...Object.fromEntries(Object.entries(n).filter(([, v]) => v)) }; if (n.no1 || n.no2) { o.no1 = n.no1 || ''; o.no2 = n.no2 || ''; o.no = pickNo(o, id); } const s = save('uniform/' + id, o); if (issues({ id, ...o }).length) bad++; return s; });
    Promise.all(jobs).then(r => r.every(Boolean) && toast(`${a.length}명 정리했어요.${bad ? ` ${bad}명은 확인이 필요해요.` : ''}`));
  },
  usv(v) { const o = { ...D.uniform[v] }; for (const f of Uniform.FIELDS) if (S.f['u_' + f.k] != null) o[f.k] = S.f['u_' + f.k].trim(); for (const k of ['kg', 'cm', 'no']) o[k] = (String(o[k] || '').match(/[\d.]+/) || [''])[0]; if (!o.name) return toast('이름을 적어 주세요.'); S.f = { upaste: S.f.upaste }; S.ed = ''; save('uniform/' + v, o).then(k => k && toast('저장했어요.')); },
  udel(v) { if (arm(v)) { S.ed = ''; save('uniform/' + v, null); } },
  usent() { const a = ready(); Promise.all(a.map(({ id, ...o }) => save('uniform/' + id, { ...o, sent: today() }))).then(r => r.every(Boolean) && toast(`${a.length}명을 전달 완료로 옮겼어요.`)); },
  uback(v) { const { sent, ...o } = D.uniform[v]; save('uniform/' + v, o); },
  uadd(v) { const o = D.uniform[v]; save('players/p' + uid(), { name: o.name, no: o.no, pos: [] }).then(k => k && toast(`${o.name} 선수를 선수단에 추가했어요.`)); },
  due(ym) { const a = +S.f.due; if (!(a > 0)) return toast('금액을 적어 주세요.'); delete S.f.due; const o = D.dues[ym]; save('dues/' + ym, { ...o, amount: a, paid: { ...(o?.amount > 0 ? {} : stamp()), ...o?.paid } }).then(k => k && toast('회비 금액을 저장했어요.')); },
  paid(p, ym) { const o = D.dues[ym] || { amount: 0, paid: {} }; if (!(o.amount > 0)) return toast('1인 금액을 먼저 저장해 주세요.'); const c = o.paid?.[p], paid = { ...o.paid }; if (!c) paid[p] = 'y'; else if (c === 'y') paid[p] = 'x'; else delete paid[p]; const n = { ...o, paid }; if (c === 'y' && o.bank) n.bank = Object.fromEntries(Object.entries(o.bank).filter(([, b]) => b.p !== p)); if (c === 'y' && o.set) n.set = o.set.filter(x => x !== p); if (!isYm(ym)) { n.at = { ...o.at }; if (paid[p] === 'y') n.at[p] = today(); else delete n.at[p]; } const say = x => isYm(ym) ? { y: '납부', x: '면제' }[x] || '미납' : PAY[x || 'n']; save('dues/' + ym, n).then(k => k && toast(`${pn(p)} ${say(c)} → ${say(paid[p])}`, ['dues/' + ym, now => { const d = { ...now, paid: { ...now.paid } }; if (c) d.paid[p] = c; else delete d.paid[p]; if (n.at) { d.at = { ...now.at }; if (o.at?.[p]) d.at[p] = o.at[p]; else delete d.at[p]; } if (c === 'y' && o.bank) d.bank = { ...now.bank, ...Object.fromEntries(Object.entries(o.bank).filter(([, b]) => b.p === p)) }; if (c === 'y' && o.set?.includes(p)) d.set = [...new Set([...(now.set || []), p])]; return d; }])); },
  ladd() { const a = +S.f.l_a; if (!(a > 0)) return toast('금액을 적어 주세요.'); const x = { d: S.f.l_d || today(), t: S.f.l_t || 'out', c: S.f.l_c || '리그비', amt: a, m: (S.f.l_m || '').trim() }; ['l_a', 'l_m'].forEach(k => delete S.f[k]); save('ledger/' + uid(), x).then(k => k && toast('장부에 적었어요.')); },
  bl(v) { S.bl = v; delete S.f.camt; if (S.form === 'who') S.form = ''; paint(true); },
  cmake() {
    const t = (S.f.c_t || '').trim(), k = S.f.c_k || '리그비', a = +S.f.c_a > 0 ? +S.f.c_a : 0; if (!t) return toast('이름을 적어 주세요.'); const id = 'c' + uid();
    S.f = {}; S.form = 'who'; S.bl = id; save('dues/' + id, { kind: k, title: t, d: today(), amount: a, who: k === '리그비' ? players().filter(p => !p.rest).map(p => p.id) : [], paid: {} });
  },
  camt(v) { const a = +S.f.camt; if (!(a > 0)) return toast('금액을 적어 주세요.'); delete S.f.camt; save('dues/' + v, { ...D.dues[v], amount: a }).then(k => k && toast('금액을 저장했어요.')); },
  cwho(p, v) { const d = D.dues[v], on = d.who.includes(p); if (on && d.paid?.[p] === 'y') return toast('이미 입금으로 표시한 사람이에요. 입금 표시를 먼저 풀어 주세요.'); const paid = { ...d.paid }; if (on) delete paid[p]; save('dues/' + v, { ...d, who: on ? d.who.filter(x => x !== p) : [...d.who, p], paid }); },
  cdel(v) { if (arm(v)) { S.bl = ''; save('dues/' + v, null); } },
  sheet() { S.form = 'sheet'; S.mf = null; paint(true); scrollTo(0, 0); }, mclose() { S.mf = null; S.form = ''; paint(true); scrollTo(0, 0); }, mwipe() { S.mf.wipe = !S.mf.wipe; paint(true); },
  async mpick(f) { try { const j = JSON.parse(await f.text()); if (j.kind !== 'rubberducks-money' || j.v !== 1) throw 0; S.mf = { j }; paint(true); scrollTo(0, 0); } catch { toast('현황 파일이 아니에요. 받은 파일을 다시 골라 주세요.'); } },
  async msave() {
    if (S.busy || !S.mf) return; const { out, old, prev } = mplan(), jobs = [...[...prev, ...(S.mf.wipe ? old : [])].map(x => ['ledger/' + x.id, null]), ...Object.entries(out).filter(([k]) => k !== 'staff/_bank')]; let i = 0, bad = 0; S.busy = true; toast('저장하는 중이에요. 화면을 닫지 마세요.'); clearTimeout(tt);
    const run = async () => { while (i < jobs.length) { const [k, d] = jobs[i++]; if (!await save(k, d)) bad++; } }; await Promise.all([1, 2, 3, 4, 5, 6].map(run)); if (!bad && !await save('staff/_bank', out['staff/_bank'])) bad++;
    S.busy = false; if (!bad) { S.mf = null; S.form = ''; } paint(true); scrollTo(0, 0); toast(bad ? '일부를 저장하지 못했어요. 다시 눌러 주세요.' : '기존 현황을 넣었어요. 팀원도 회비 메뉴에서 볼 수 있어요.');
  },
  ldel(v) { if (arm(v)) save('ledger/' + v, null); }, lall() { S.f.lall = 1; paint(true); },
  bank() { S.form = 'bank'; paint(true); scrollTo(0, 0); }, bclose() { S.bank = null; S.form = ''; S.f = {}; paint(true); scrollTo(0, 0); }, bhow() { S.bank.how = 1; paint(true); },
  async bread(get) {
    const b = S.bank; b.err = ''; try { const r = await get(); S.f = {}; S.bank = r; scrollTo(0, 0); } catch (e) { b.err = BERR[e.code] ? e.code : 'old'; if (e.code === 'need' || e.code === 'pw') b.lock = 1; delete S.f.bpw; } paint(true);
    if (S.bank.lock && !S.bank.rows) $('#bpw')?.focus();
  },
  bpick(f) { S.bank = { f, how: S.bank?.how }; delete S.f.bpw; return A.bread(() => Bank.file(f, '')); },
  async bopen() { const pw = (S.f.bpw || '').trim(), f = S.bank?.f; if (!pw || !f) return toast('비밀번호를 적어 주세요.'); toast('파일을 여는 중이에요.'); await new Promise(r => setTimeout(r, 40)); return A.bread(() => Bank.file(f, pw)); },
  btext() { const t = S.f.bpaste || ''; if (!t.trim()) return toast('거래내역 표를 먼저 붙여 넣어 주세요.'); return A.bread(async () => Bank.text(t)); },
  bfee(v) { S.bank.fee = +v > 0 ? +v : 0; paint(true); }, bfirst(v) { S.bank.first = !!v; paint(true); }, bed(i) { const r = S.bank.rows[i]; r.ed = !r.ed; paint(true); },
  // 고른 값은 거래에 붙여 두고(ch), 화면을 그릴 때마다 처음부터 다시 나눈다. 한 거래의 달을 바꾸면 같은 사람의 다음 입금도 따라 바뀐다
  bch(i, o) { const r = S.bank.rows[i]; r.ch = { ...r.ch, ...o }; r.ed = true; paint(true); }, bnow(i) { return bplan().pl[i]; }, bb(v, i) { if (v) A.bch(i, { p: A.bnow(i).p, b: v, ym: undefined, n: undefined }); },
  bto(v, i) { if (!v) return; const was = S.bank.rows[i].ch || {}; S.bank.rows[i].ch = { m: was.m, c: was.c }; A.bch(i, ['in', 'out', 'skip'].includes(v) ? { to: v } : { p: v }); },
  bym(v, i) { A.bch(i, { p: A.bnow(i).p, ym: v }); }, bn(v, i) { const o = A.bnow(i); A.bch(i, { p: o.p, ym: o.yms.find(isYm), n: +v }); }, bc(v, i) { A.bch(i, { c: v }); },
  bm(v, i) { const r = S.bank.rows[i]; r.ch = { ...r.ch, m: v.trim() }; }, ball() { bplan().pl.forEach(o => { if (o.to === 'hold' && o.r.amt > 0) o.r.ch = { to: 'in' }; }); paint(true); },
  async bsave() {
    if (S.busy || !S.bank?.rows) return; const { x, pl, out } = bplan(), b = S.bank, end = b.rows[b.rows.length - 1], o = D.staff._bank || {}, skip = { ...x.skip }, alias = { ...x.alias };
    pl.forEach(({ r, to, p }) => { if (to === 'skip') skip[r.key] = 1; if (!r.ch || !r.who || r.amt < 0) return; const f = x.find(r.who); if (to === 'due' && r.ch.p && !(f.length === 1 && f[0] === p) && !/회비|입금|이체|\d/.test(r.who)) alias[r.who] = p; else if (to === 'in' || to === 'skip') delete alias[r.who]; });
    S.busy = true; const jobs = Object.entries(out), say = t => { toast(t); clearTimeout(tt); }; let i = 0, bad = 0; say('저장하는 중이에요. 화면을 닫지 마세요.');
    const run = async () => { while (i < jobs.length) { const [k, d] = jobs[i++]; if (!await save(k, d)) bad++; } }; await Promise.all([1, 2, 3, 4, 5, 6].map(run));
    if (!bad && !await save('staff/_bank', { ...o, skip, alias, ...(o.last > end.d ? {} : { last: end.d, bal: b.bal }), at: today() })) bad++;
    S.busy = false; const n = t => pl.filter(z => z.to === t).length; if (!bad && !n('hold')) { S.bank = null; S.form = ''; } b.rows?.forEach(r => r.ed = false); paint(true); if (!S.bank) scrollTo(0, 0);
    toast(bad ? '일부를 저장하지 못했어요. 다시 눌러 주세요.' : `회비 ${n('due')}건, 장부 ${n('in') + n('out')}건을 넣었어요.${n('hold') ? ` ${n('hold')}건이 남았어요.` : ''}`);
  }
};
// 일정표 저장: 같은 경기는 새 내용으로 바꾸고, 시간이나 날짜가 옮겨진 예정 경기는 옛 줄을 지운다
async function keepSched(sc, at, all = sc) {
  const todo = plan(sc, all);
  if (!await save('base/sched', { at, rows: writeRows(mergeRows(sched(), sc, all)) })) return;
  for (const p of todo) { if (p.k === 'off') continue; const { div, ...g } = p.g, { id, ...o } = p.x || { id: p.g.d.replace(/-/g, '') + '-' + uid(), gw: p.g.us !== '' }; if (p.k === 'move') { delete o.va; delete o.vz; } await save('games/' + id, lateWin({ ...o, ...g, place: p.g.place || o.place || '', league: o.league || p.g.league })); }
}

let dragged = false;
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (dragged) { dragged = false; return; } A[b.dataset.a]?.(b.dataset.v, b.dataset.p); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'bpw') { S.f.bpw = e.target.value; A.bopen(); } });
document.addEventListener('input', e => { const f = e.target.dataset.f; if (f) S.f[f] = e.target.value; if (f === 'nt' || f === 'nb') $('#npv').innerHTML = val(npre()); });
document.addEventListener('change', e => {
  const t = e.target; if (t.dataset.go) { const v = t.value; t.blur(); return A[t.dataset.go](v, t.dataset.p); }
  if (t.id === 'dbfile' && t.files[0]) A.dbload(t.files[0]); if (t.id === 'gofile' && t.files[0]) A.fload(t.files[0]); if (t.id === 'bfile' && t.files[0]) A.bpick(t.files[0]); if (t.id === 'mfile' && t.files[0]) A.mpick(t.files[0]);
  if (t.dataset.f === 'ym') { delete S.f.due; if (t.value) paint(true); } if (t.dataset.f === 'cost') paint(); if (t.dataset.f === 'py' && S.parsed) A.parse();
  if (t.dataset.pd != null && t.value) { const g = S.parsed[+t.dataset.pd]; g.d = t.value; g.id = boxId(g); paint(true); }
  if (t.dataset.a2) { const d = draft(cur()), v = t.value; t.blur(); if (t.dataset.a2 === 'mode') setDraft({ ...d, mode: v }); else if (v && posOf(d, v) !== 'P' && d.pos.P) place(v, 'P'); else setDraft({ ...d, sp: v }); }
});
document.addEventListener('focusout', e => { const x = e.target; if (nfocus.includes(x.id)) S.nc = { id: x.id, at: [x.selectionStart, x.selectionEnd] }; });
document.addEventListener('focusout', () => setTimeout(() => dirty && paint(), 0));
// 끌어서 놓기 (마우스와 손가락 공통)
let dg = null;
document.addEventListener('pointerdown', e => { down = true; dragged = false; const b = e.target.closest('[data-drag]'); if (b && e.button === 0) dg = { p: b.dataset.drag, x: e.clientX, y: e.clientY }; });
document.addEventListener('pointermove', e => {
  if (!dg) return; if (!dg.g) { if (Math.hypot(e.clientX - dg.x, e.clientY - dg.y) < 8) return; dg.g = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'ghost', textContent: pn(dg.p) })); }
  dg.g.style.left = e.clientX + 'px'; dg.g.style.top = e.clientY + 'px'; const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]'); if (t !== dg.t) { dg.t?.classList.remove('over'); t?.classList.add('over'); dg.t = t; }
});
const end = e => { const x = dg; dg = null; if (x?.g) { x.g.remove(); x.t?.classList.remove('over'); dragged = true; setTimeout(() => dragged = false, 80); if (e.type === 'pointerup' && x.t) place(x.p, x.t.dataset.drop); } setTimeout(() => { down = false; if (dirty) paint(); }, 80); };
document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
addEventListener('hashchange', fromHash);
document.addEventListener('toggle', e => { if (e.target.id === 'lg') S.lg = e.target.open; if (e.target.id === 'kb') S.kb = e.target.open; if (e.target.dataset?.keep != null) S.open[e.target.id] = e.target.open; }, true); // 다시 그려도 펼친 채로 둔다

/* ---------- 시작 ---------- */
const note = m => { $('#note').textContent = m || ''; $('#note').hidden = !m; };
const subs = {}, deny = {}; let mine = null, wait = new Set(), slow = 0;
// 역할이 바뀌면 볼 수 있는 자료만 남기고 다시 연결한다
// 팀원은 투표만 하러 여는 일이 많아, 문서가 수백 개인 기록은 기록이나 상대기록을 처음 열 때 읽는다. 전체 일정에는 일정표가 든 base만 있으면 된다 (Firebase 무료 한도는 하루 5만 번 읽기)
const LATER = { box: ['rec', 'opp', 'me'], base: ['rec', 'opp', 'cal', 'me'], scout: ['rec', 'opp'], dues: ['due', 'me'], ledger: ['due'] }, later = c => ME.role === 'team' && !!LATER[c] && !subs[c] && !LATER[c].includes(S.tab);
function connect() {
  const want = CAN[ME.role].filter(c => !later(c));
  Object.keys(subs).forEach(c => { if (!want.includes(c)) { subs[c](); delete subs[c]; D[c] = {}; stale(); } });
  const add = want.filter(c => !subs[c]); wait = new Set([...wait].filter(c => want.includes(c)).concat(add)); clearTimeout(slow);
  if (wait.size) { loaded = false; slow = setTimeout(() => note('자료를 불러오는 데 오래 걸리고 있어요. 연결을 확인해 주세요.'), 10000); }
  const got = c => { if (!subs[c]) return; wait.delete(c); if (!wait.size && !loaded) { clearTimeout(slow); loaded = true; if (/오래 걸리/.test($('#note').textContent)) note(''); } };
  add.forEach(c => { subs[c] = () => {}; const off = db.watch(c, (docs, cached) => { D[c] = docs; delete deny[c]; stale(); if (!cached || Object.keys(docs).length) got(c); paint(); }, () => { got(c); if (c === 'polls' || ME.role === 'team' && ['dues', 'ledger'].includes(c)) { deny[c] = 1; delete subs[c]; } else note('일부 자료를 불러오지 못했어요. 새로 열어 주세요.'); paint(); }); if (subs[c]) subs[c] = off; });
  if (!wait.size) loaded = true;
  paint(true);
}
// 공지 링크로 열면 늘 경기부터 보이도록, 마지막에 보던 메뉴는 기억하지 않는다
function onUser(uid, nick) {
  mine?.(); mine = null; ME.uid = uid; ME.nick = nick;
  const be = (role, m) => { const old = ME.role; Object.assign(ME, { role, p: m?.p || '', name: m?.name || '', wait: m?.wait || {} }); if (old !== role && ROLE[role]) { try { const o = JSON.parse(localStorage.getItem('rd') || '{}'); S.view = !isStaff() ? 'team' : old === 'out' && o.view || 'staff'; S.tab = 'game'; } catch {} fromHash(); } connect(); if (ROLE[role] || role === 'wait') Push.init(() => db.token(), () => paint(true)); };
  if (!uid) return be('out');
  mine = db.watchDoc('members/' + uid, (m, cached) => { if (!m && cached) return; be(!m ? 'new' : !m.ok ? 'wait' : ROLE[m.role] ? m.role : 'team', m); }, () => { note('로그인 정보를 불러오지 못했어요. 새로 열어 주세요.'); be('out'); });
}
Cloud.open((u, n) => { const go = () => db ? onUser(u, n) : setTimeout(go, 0); go(); }, note).then(x => { db = x; if (!x) { loaded = true; paint(true); } });
}
