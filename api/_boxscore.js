// 게임원 박스스코어 페이지를 통째로 복사한 글을 읽어 경기별 기록으로 바꾼다.
// parseBoxscores(text) -> [{mmdd, time, division, place, league, forfeit, teams:[{name,r,h,e,bat,pit,sum,warn}]}]
(function (root) {
  const POS = { 투: 'P', 포: 'C', 一: '1B', 二: '2B', 三: '3B', 유: 'SS', 좌: 'LF', 중: 'CF', 우: 'RF', 지: 'DH' };
  const DATE = /(\d{2})\.(\d{2})\s*\((\d{2}:\d{2})\)/;
  // 타석 결과가 아닌 표기 (주루, 수비, 교체)
  const EVENT = /^(대타|대주자|대수비|주자아웃|주루사|도루|폭투|포일|견제|보크|타구맞음|런다운|.*실책)/;
  const num = s => { const n = parseInt(s, 10); return isNaN(n) ? 0 : n; };

  // 한 타석 표기 → 종류
  function plate(txt) {
    const w = txt.split(',').map(s => s.trim()).find(s => s && !EVENT.test(s));
    if (!w) return null;
    if (/4구|고의/.test(w)) return 'BB';
    if (/^사구/.test(w)) return 'HBP';
    if (/^(삼진|낫아웃)/.test(w)) return 'K';
    if (/희플|희비/.test(w)) return 'SF';
    if (/희번|희타|희땅|희생|희/.test(w)) return 'SH';
    if (/타격방해|타방/.test(w)) return 'CI';
    if (/홈/.test(w)) return 'HR';
    if (/^3루타$|[^\d]3$/.test(w)) return '3B';
    if (/^2루타$|[^\d]2$/.test(w)) return '2B';
    if (/안$|안타$|^1루타$/.test(w)) return '1B';
    return 'OUT';
  }

  const mainMark = txt => txt.split(',').map(x => x.trim()).find(x => x && !EVENT.test(x)) || '';

  function outs(tokens) {
    let o = 0;
    for (const t of tokens) {
      if (t === '⅓' || t === '1/3') o += 1;
      else if (t === '⅔' || t === '2/3') o += 2;
      else if (/^\d+$/.test(t)) o += 3 * +t;
      else { const m = t.match(/^(\d+)([⅓⅔])$/); if (m) o += 3 * +m[1] + (m[2] === '⅓' ? 1 : 2); }
    }
    return o;
  }

  function batRow(line) {
    const m = line.match(/^\s*(\d{1,2})(\D)(.+?)\(([^)]*)\)\s*(.*)$/);
    if (!m) return null;
    const t = m[5].split(/\s+/).filter(Boolean);
    if (t.length < 7) return null;
    const [AB, H, RBI, R, SB] = t.slice(-7, -2).map(num);
    const c = { BB: 0, HBP: 0, K: 0, SF: 0, SH: 0, CI: 0, HR: 0, '3B': 0, '2B': 0, '1B': 0, OUT: 0 };
    const bip = [];
    for (const cell of t.slice(0, -7)) for (const one of cell.split('/')) { const k = plate(one); if (!k) continue; c[k]++; if (!['BB', 'HBP', 'K', 'CI'].includes(k)) bip.push(mainMark(one)); }
    const hit = c.HR + c['3B'] + c['2B'] + c['1B'];
    return {
      order: +m[1], pos: POS[m[2]] || '', name: m[3].trim().replace(/,/g, ' '), no: m[4].trim(),
      PA: AB + c.BB + c.HBP + c.SF + c.SH + c.CI, AB, H, D: c['2B'], T: c['3B'], HR: c.HR, RBI, R, SB,
      BB: c.BB, HBP: c.HBP, K: c.K, bip: bip.join('|'), ok: hit === H && hit + c.K + c.OUT === AB
    };
  }

  function pitRow(line) {
    const m = line.match(/^\s*(\D.*?)\(([^)]*)\)\s*(.*)$/);
    if (!m) return null;
    const t = m[3].split(/\s+/).filter(Boolean);
    if (t.length < 17) return null;
    const [BF, AB, H, HR, , , BB, HBP, K, WP, , R, ER] = t.slice(-16).map(num);
    const head = t.slice(0, -16), dec = /승|패|세|홀/.test(head[0]) ? head[0] : '';
    return { name: m[1].trim().replace(/,/g, ' '), no: m[2].trim(), dec, outs: outs(head.slice(1)), BF, AB, H, HR, BB, HBP, K, WP, R, ER };
  }

  function parseGame(lines) {
    const g = { teams: [], warn: [] };
    const dm = lines[0].match(DATE), part = lines[0].split(' / ').map(s => s.trim());
    g.mmdd = dm[1] + '-' + dm[2]; g.time = dm[3]; g.division = part[0] || ''; g.place = part[2] || '';
    if (/비기너/.test(g.division) || /에코킹/.test(g.place)) { g.league = '에코킹리그'; if (/리그/.test(g.place)) g.place = ''; }
    else if (/SUPER ROOKIE/i.test(g.division)) g.league = '에코리그';
    else g.league = g.division;

    const head = lines.findIndex(l => /^\s*Team\s/.test(l));
    for (const l of lines.slice(head + 1)) {
      if (g.teams.length === 2) break;
      if (!l.trim()) continue;
      const t = l.includes('\t') ? l.split('\t').map(s => s.trim()) : l.trim().split(/\s{2,}|\s(?=\d)/);
      const tail = t.filter(s => s !== '').slice(-4).map(num);
      g.teams.push({ name: t[0].trim(), r: tail[0], h: tail[1], e: tail[2], bat: [], pit: [], sum: null });
    }
    const same = (a, b) => { a = a.replace(/\s/g, '').toLowerCase(); b = b.replace(/\s/g, '').toLowerCase(); return a === b || a.startsWith(b) || b.startsWith(a); };
    let mode = null, team = null, prev = '';
    for (const l of lines.slice(head + 1)) {
      if (/^\s*선수\s/.test(l)) {
        mode = /타점/.test(l) ? 'bat' : /이닝/.test(l) ? 'pit' : null;
        team = g.teams.find(t => same(t.name, prev.trim())) || null;
        continue;
      }
      if (mode && team) {
        if (/^\s*합\s*계/.test(l)) { if (mode === 'bat') { const t = l.replace(/합\s*계/, '').trim().split(/\s+/).map(num); team.sum = { AB: t[0], H: t[1], RBI: t[2], R: t[3], SB: t[4] }; } mode = null; }
        else { const r = mode === 'bat' ? batRow(l) : pitRow(l); if (r) team[mode].push(r); else if (l.trim()) mode = null; }
      }
      if (l.trim()) prev = l;
    }
    const seen = {};
    for (const t of g.teams) {
      const s = {}; t.bat.forEach(b => { b.start = !((s[b.order] = (s[b.order] || 0) + 1) > 1); });
      const add = k => t.bat.reduce((a, b) => a + b[k], 0);
      t.warn = [];
      if (t.sum) for (const [k, n] of [['AB', '타수'], ['H', '안타'], ['RBI', '타점'], ['SB', '도루']]) if (add(k) !== t.sum[k]) t.warn.push(`${n} 합계 ${add(k)} ≠ 기록지 ${t.sum[k]}`);
      if (t.bat.length && add('R') !== t.r) t.warn.push(`개인 득점 합계 ${add('R')} ≠ 스코어 ${t.r}`);
      t.bat.filter(b => !b.ok).forEach(b => t.warn.push(`${b.name} 타석 표기와 타수·안타가 안 맞음`));
    }
    g.forfeit = g.teams.length === 2 && g.teams.some(t => t.bat.length === 0) && g.teams.some(t => t.bat.length > 0);
    return g;
  }

  function parseBoxscores(text) {
    // 복사 방법에 따라 '1 / 우 / 문성주(47)'나 'Team / 1 2 3'이 여러 줄로 나뉘므로 먼저 한 줄로 붙인다.
    const src = String(text).replace(/\u00a0/g, ' ').replace(/\r/g, '')
      .replace(/^[ \t]*(\d{1,2})[ \t]*\n+[ \t]*([^\s\d])[ \t]*\n+[ \t]*(?=\S[^\n]*\([^)\n]*\))/gm, '$1$2')
      .replace(/^[ \t]*(Team|선수)[ \t]*\n+(?=[ \t]*1[ \t]+2[ \t]+3)/gm, '$1');
    const lines = src.split('\n');
    const at = [];
    lines.forEach((l, i) => { if (DATE.test(l) && lines.slice(i + 1, i + 5).some(x => /^\s*Team\s/.test(x))) at.push(i); });
    return at.map((s, i) => parseGame(lines.slice(s, at[i + 1] || lines.length))).filter(g => g.teams.length === 2);
  }
  // 게임원 일정표(일시·분류·구장·게임·결과)를 읽는다. 연도는 적혀 있지 않아 요일이 맞는 해 중 오늘과 가장 가까운 해로 정한다.
  // parseSchedule(text, 'YYYY-MM-DD') -> [{d, t, div, place, league, a, as, b, bs, st}]
  function parseSchedule(text, today) {
    const lines = String(text).replace(/\u00a0/g, ' ').replace(/\r/g, '').replace(/(\d{1,2}월\s*\d{1,2}일)[ \t]*\n\s*(\([일월화수목금토]\)\s*\d{1,2}:\d{2})/g, '$1$2').split('\n'), HEAD = /(\d{1,2})월\s*(\d{1,2})일\s*\(([일월화수목금토])\)\s*(\d{1,2}:\d{2})/;
    const STAT = /(BOX\s*SCORE|게임대기|게임종료|게임취소|우천취소|취소|연기|서스펜디드)/i, WIN = '(?:몰수승|몰수패|몰수|콜드승|콜드패|추첨승|추첨패|기권승|기권패|승|패|무)?';
    // 버튼으로 담은 글은 팀 이름이 한 번씩, 한 줄에 하나씩 온다: 뒤에서부터 [이름 (결과) (점수)]를 두 번 읽는다
    const ONE = new RegExp(`^${WIN.slice(0, -1)}$`), byLine = all => {
      const q = all.slice(), side = () => { let n = '', w = ''; for (let u = 0; u < 2; u++) { const z = q[q.length - 1] || ''; if (!n && /^\d{1,3}$/.test(z)) n = q.pop(); else if (!w && ONE.test(z)) w = q.pop(); } let m = q.pop() || ''; while (m && q[q.length - 1] === m) q.pop(); if (/^(vs|:|-)$/i.test(q[q.length - 1] || '')) q.pop(); return [m, w, n]; };
      const B = side(), A = side(); return A[0] && B[0] && A[0] !== B[0] && q.length >= 1 ? { A, B, info: q } : null;
    };
    // 몰수·기권은 점수가 같으면(0:0) 이긴 쪽을 숫자로 붙인다: 기권1 = 앞 팀 승
    const mark = (p, q, even) => { const k = ((p + q).match(/몰수|기권|콜드/) || [''])[0]; return k && k !== '콜드' && even ? k + (/승$/.test(p) || /패$/.test(q) ? 1 : 2) : k; };
    const PAIR = new RegExp(`^(.+?)\\1(${WIN})(\\d*)(?:vs)?(.+?)\\4(${WIN})(\\d*)$`, 'i'), out = [], bad = [];
    lines.forEach((l, i) => {
      const m = l.match(HEAD); if (!m) return;
      const rest = l.slice(m.index + m[0].length).split('\t').map(x => x.trim()).filter(Boolean), body = [];
      let st = '', j = i + 1;
      for (; j < lines.length && j < i + 14; j++) { if (HEAD.test(lines[j])) break; const x = lines[j].trim(); if (!x) continue; const k = x.match(STAT); if (k) { st = k[0]; const pre = x.slice(0, k.index).trim(); if (pre) body.push(pre); break; } body.push(x); }
      const pad = n => String(n).padStart(2, '0'), y0 = +today.slice(0, 4);
      const ds = [y0 - 1, y0, y0 + 1].map(y => `${y}-${pad(m[1])}-${pad(m[2])}`).filter(d => '일월화수목금토'[new Date(d + 'T00:00').getDay()] === m[3]).sort((p, q) => Math.abs(new Date(p) - new Date(today)) - Math.abs(new Date(q) - new Date(today)));
      // 분류·구장이 다음 줄로 밀린 경우까지 고려해, 팀 이름이 두 번씩 이어지는 부분을 찾는다
      const all = [...rest, ...body]; let g = null, at = 0;
      for (at = 0; at < all.length && !g; at++) g = all.slice(at).join('').replace(/\s*\t\s*/g, '').match(PAIR);
      let info = all.slice(0, at - 1);
      if (!g) { const z = byLine(all); if (z) { info = z.info; g = [0, z.A[0], z.A[1], z.A[2], z.B[0], z.B[1], z.B[2]]; } }
      if (!g || !ds.length) { bad.push(l.trim()); return; }
      const div = info[0] || '', place = info[1] || '', king = /에코킹/.test(place) || /비기너/.test(div);
      out.push({ d: ds[0], t: m[4].padStart(5, '0'), div, place: /리그$/.test(place) ? '' : place, league: king ? '에코킹리그' : /SUPER ROOKIE/i.test(div) || /남양주 에코/.test(place) ? '에코리그' : place, a: g[1].trim(), as: g[3], b: g[4].trim(), bs: g[6], st: mark(g[2], g[5], g[3] === g[6]) || st });
    });
    out.bad = bad; return out;
  }
  /* ---------- 저장 모양: 앱 화면(app.js)과 받는 서버(api/import.js)가 같이 쓴다 ---------- */
  const XB = ['name', 'no', 'PA', 'AB', 'H', 'D', 'T', 'HR', 'RBI', 'R', 'SB', 'BB', 'HBP', 'K', 'order', 'pos', 'start', 'bip'], XP = ['name', 'no', 'dec', 'outs', 'BF', 'AB', 'H', 'HR', 'BB', 'HBP', 'K', 'WP', 'R', 'ER'];
  const nm = new Map(), norm = s => { s = String(s || ''); let v = nm.get(s); if (v == null) nm.set(s, v = s.replace(/\s/g, '').toLowerCase()); return v; };
  const same = (a, b) => { a = norm(a); b = norm(b); return !!a && !!b && (a === b || a.startsWith(b) || b.startsWith(a)); };
  const hash = s => { let x = 5381; for (const c of s) x = (x * 33 ^ c.codePointAt(0)) >>> 0; return x.toString(36); };
  // 읽은 박스스코어(날짜 d를 정한 뒤) → 저장할 문서와 문서 이름. 같은 경기는 언제 어떻게 넣어도 이름이 같다
  const csv = (a, ks) => a.map(r => ks.map(k => k === 'start' ? (r.start ? 1 : 0) : r[k]).join(',')).join('\n');
  const boxDoc = g => ({ d: g.d, t: g.time, league: g.league, div: g.division, place: g.place, forfeit: !!g.forfeit, teams: g.teams.map(t => ({ name: t.name, r: t.r, h: t.h, e: t.e, bat: csv(t.bat, XB), pit: csv(t.pit, XP) })) });
  const boxId = g => `${g.d}-${g.time.replace(':', '')}-${hash(g.teams.map(t => norm(t.name)).sort().join('|'))}`;
  // 수집 파일의 박스스코어 한 경기 { d, league, text }
  const fromFile = b => { const g = parseBoxscores(b.text)[0]; if (!g || !/^\d{4}-\d\d-\d\d$/.test(b.d) || b.d.slice(5) !== g.mmdd) return null; g.d = b.d; if (b.league) g.league = b.league; return { id: boxId(g), doc: boxDoc(g) }; };

  // 칸 순서와 상관없이 두 기록을 견줄 때 쓴다
  const boxKeys = b => [b.d, b.t, b.league, b.div, b.place, !!b.forfeit, b.teams.map(t => [t.name, t.r, t.h, t.e, t.bat, t.pit])];

  // 일정표 줄: 탭으로 나눈 글 한 줄이 한 경기
  const SK = ['d', 't', 'div', 'place', 'league', 'a', 'as', 'b', 'bs', 'st'];
  const readRows = r => (r || '').split('\n').filter(Boolean).map(l => { const c = l.split('\t'), o = {}; SK.forEach((k, i) => o[k] = c[i] || ''); return o; });
  const writeRows = a => a.slice().sort((x, y) => (x.d + x.t).localeCompare(y.d + y.t)).map(x => SK.map(k => String(x[k] ?? '').replace(/[\t\n]/g, ' ')).join('\t')).join('\n');
  const shift = (d, n) => { const x = new Date(d + 'T00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const pair = (x, a, b) => same(x.a, a) && same(x.b, b) || same(x.a, b) && same(x.b, a);
  // 옮겨진 경기인지: 새 일정표(all)가 다루는 기간 앞뒤 2주 안에 있던 예정 경기가 그 날짜에서 사라졌을 때만 그렇게 본다
  const gone = (d, a, b, all) => { let lo = '9', hi = ''; for (const x of all) { if (x.d < lo) lo = x.d; if (x.d > hi) hi = x.d; } return hi !== '' && d >= shift(lo, -14) && d <= shift(hi, 14) && !all.some(x => x.d === d && pair(x, a, b)); };
  // 같은 경기는 새 내용으로 바꾸고, 시간이나 날짜가 옮겨진 예정 경기는 옛 줄을 지운다
  const mergeRows = (old, add, all = add) => { const m = new Map(), key = x => x.d + x.t + [norm(x.a), norm(x.b)].sort().join('|'); [...old.filter(y => !(y.as === '' && y.bs === '' && add.some(x => x.div === y.div && pair(x, y.a, y.b) && (x.d === y.d || gone(y.d, y.a, y.b, all))))), ...add].forEach(x => m.set(key(x), x)); return [...m.values()]; };
  // 일정표에서 우리 경기: 추가 / 날짜 변경(아직 안 치른 같은 상대 경기) / 시간·구장·결과가 달라짐(fill) / 취소 표시(off). all은 일정표 전체, sc는 그중 볼 부분
  // G는 앱의 경기 목록, skip(g)는 경기 목록에 새로 넣지 않을 경기
  function planOurs(sc, all, { us, G, today, skip }) {
    const mine = sc.filter(x => same(x.a, us) || same(x.b, us)).map(x => { const i = same(x.a, us); return { st: x.st, g: { d: x.d, t: x.t, opp: i ? x.b : x.a, league: x.league, div: x.div, place: x.place, us: x.as === '' ? '' : +(i ? x.as : x.bs), them: x.bs === '' ? '' : +(i ? x.bs : x.as) } }; }), out = [], moved = new Set();
    mine.forEach(({ g, st }) => {
      const x = G.find(y => y.d === g.d && same(y.opp, g.opp)), no = g.us === '', off = no && /취소|연기/.test(st);
      if (x) { if (off) out.push({ k: 'off', g, x, st }); else if (x.t !== g.t || g.place && x.place !== g.place && (no || !x.place) || !no && (x.us === '' || x.us == null)) out.push({ k: 'fill', g, x }); return; }
      if (off || no && g.d < today || skip(g)) return;
      const o = no && G.find(y => (y.us === '' || y.us == null) && same(y.opp, g.opp) && !moved.has(y.id) && gone(y.d, us, y.opp, all)); if (o) moved.add(o.id);
      out.push(o ? { k: 'move', g, x: o } : { k: 'add', g });
    });
    return out;
  }
  const mdw = d => `${+d.slice(5, 7)}/${+d.slice(8)}(${'일월화수목금토'[new Date(d + 'T00:00Z').getUTCDay()]})`;
  const planSay = ({ k, g, x, st }) => k === 'off' ? `${mdw(g.d)} ${g.opp}전이 게임원에 '${st}'로 나와요` : k === 'add' ? `추가 ${mdw(g.d)} ${g.t} ${g.opp}` : k === 'move' ? `날짜 변경 ${mdw(x.d)} → ${mdw(g.d)} ${g.t} ${g.opp}` : `${mdw(g.d)} ${g.opp}: ${[x.t !== g.t && `시간 ${x.t || '없음'} → ${g.t}`, g.place && x.place !== g.place && `구장 ${x.place ? x.place + ' → ' : ''}${g.place}`, g.us !== '' && (x.us === '' || x.us == null) && `결과 ${g.us}:${g.them}`].filter(Boolean).join(', ')}`;

  const all = { parseBoxscores, parseSchedule, XB, XP, norm, same, hash, boxDoc, boxId, fromFile, SK, readRows, writeRows, shift, pair, gone, mergeRows, boxKeys, planOurs, planSay };
  root.Gameone = all; if (typeof module !== 'undefined') module.exports = all;
})(typeof window !== 'undefined' ? window : globalThis);
