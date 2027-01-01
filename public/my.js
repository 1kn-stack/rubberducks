// 마이 페이지 계산. 사회인 리그와 KBO는 숫자 크기가 달라서, 각자 자기 리그 안에서 어디쯤인지로 바꿔 비교한다.
(root => {
  // k: 이름, n: 화면에 쓰는 말, s: 강점을 말할 때 쓰는 말, a÷b: 값(기록 r에서), low: 낮을수록 좋음, w: 닮은 선수를 찾을 때 쓰는 항목, m: 그때 섞는 리그 평균의 양
  // 타자. 타율, 삼진, 도루는 같은 조 타자들의 경기를 반으로 나눠 견줘도 비슷하고(0.7~0.8) 득점, 볼넷·사구, 홈런은 덜해서(0.4~0.6), 꾸준한 항목을 크게 본다
  const ob = r => r.H + r.BB + r.HBP;
  const AX = [
    { k: 'avg', n: '타율', s: '타율', a: r => r.H, b: r => r.AB, w: 1 },
    { k: 'obp', n: '출루율', s: '출루', a: ob, b: r => r.PA },
    { k: 'slg', n: '장타율', s: '장타', a: r => r.H + r.D + 2 * r.T + 3 * r.HR, b: r => r.AB },
    { k: 'd23', n: '2·3루타', s: '2·3루타', a: r => r.D + r.T, b: r => r.AB, w: .7 },
    { k: 'hr', n: '홈런', s: '홈런', a: r => r.HR, b: r => r.PA, w: .4, mid: 1 },
    { k: 'rbi', n: '타점', s: '타점', a: r => r.RBI, b: r => r.PA, w: .5 },
    { k: 'run', n: '득점', s: '득점', a: r => r.R - r.HR, b: r => ob(r) - r.HR, w: .4 },
    { k: 'sb', n: '도루', s: '도루', a: r => r.SB, b: r => ob(r) - r.HR, w: 1 },
    { k: 'bb', n: '볼넷·사구', s: '볼 고르기', a: r => r.BB + r.HBP, b: r => r.PA, w: .6 },
    { k: 'kk', n: '삼진', s: '삼진 피하기', a: r => r.K, b: r => r.PA, low: 1, w: 1 }
  ];
  // 투수. 사회인 경기는 7이닝, KBO는 9이닝 방어율을 쓰지만 견줄 때는 같은 식으로 계산한다
  // w는 얼마나 크게 반영할지. 같은 조 투수들의 경기를 반으로 나눠 견줘 보니 삼진, 볼넷, 이닝은 꾸준하고(0.7~0.9) 점수와 안타는 덜하며(0.2~0.5) 홈런과 위기는 거의 그때그때 달라서, 꾸준한 항목을 크게 본다
  const ab = r => r.AB || r.BF - r.BB - r.HBP;
  const PX = [
    { k: 'era', n: '방어율', s: '점수 막기', a: r => r.ER * 21, b: r => r.outs, low: 1, w: .5, m: 15 },
    { k: 'lob', n: '위기 관리', s: '위기 넘기기', a: r => ob(r) - r.R, b: ob, w: .2, m: 9 },
    { k: 'whip', n: 'WHIP', s: '출루 막기', a: r => (r.H + r.BB) * 3, b: r => r.outs, low: 1 },
    { k: 'oba', n: '피안타율', s: '안타 막기', a: r => r.H, b: ab, low: 1, w: .5, m: 20 },
    { k: 'hr', n: '피홈런', s: '홈런 막기', a: r => r.HR, b: r => r.BF, low: 1, w: .2, m: 20, mid: 1 },
    { k: 'pk', n: '삼진', s: '삼진 잡기', a: r => r.K, b: r => r.BF, w: 1, m: 20 },
    { k: 'pb', n: '볼넷', s: '볼넷 줄이기', a: r => r.BB, b: r => r.BF, low: 1, w: 1, m: 20 },
    { k: 'hb', n: '사구', s: '사구 줄이기', a: r => r.HBP, b: r => r.BF, low: 1, w: .4, m: 20 },
    { k: 'ip', n: '경기당 이닝', s: '긴 이닝', a: r => r.outs, b: r => r.G * 3, w: 1, m: 3 }
  ];
  const sum = (a, f) => a.reduce((x, y) => x + f(y), 0), rate = (x, r) => { const b = x.b(r); return b ? x.a(r) / b : NaN; };
  // 낮을수록 좋은 항목은 부호를 뒤집어, 언제나 클수록 좋은 값으로 견준다
  const sgn = x => x.low ? -1 : 1, dist = a => { const m = sum(a, v => v) / a.length; return { m, s: Math.sqrt(sum(a, v => (v - m) ** 2) / a.length) || 1 }; };
  const ops = r => (r.H + r.BB + r.HBP) / r.PA + (r.AB ? (r.H + r.D + 2 * r.T + 3 * r.HR) / r.AB : 0);
  // 값이 나보다 좋은 사람 수 + 1. 같은 값은 같은 순위
  const place = (a, v) => 1 + a.filter(x => x > v + 1e-9).length;
  // 상위 몇 %. 1등이어도 0%가 되지 않게 올림한다
  // mid: 절반이 넘게 0개인 피홈런처럼 같은 값이 많은 항목은 같은 값의 한가운데로 센다
  // 상위 몇 %를 셀 수 없는 사람(출루가 없어 도루 비율이 없는 경우)은 맨 뒤로 본다
  const top = (a, v, mid) => { a = a.filter(Number.isFinite); const tie = mid ? a.filter(x => Math.abs(x - v) < 1e-9).length / 2 : 0; return Math.min(100, Math.max(1, Math.round((place(a, Number.isFinite(v) ? v : -Infinity) + tie) / a.length * 100))); };

  // ok: 비교에 넣는 최소 기록(타자 15타석, 투수 3이닝)
  const BAT = { AX, mix: 15, min: 15, ok: r => r.PA >= 15, all: ['ops', 'OPS', '공격', ops] }, PIT = { AX: PX, min: 9, ok: r => r.outs >= 9, all: ['era', '방어율', '투구', r => rate(PX[0], r), 1] };
  function standing(me, team, pool, C = BAT) {
    const T = team.filter(C.ok), P = pool.filter(C.ok);
    const row = (k, n, s, f, low, mid) => { const g = r => low ? -f(r) : f(r), v = g(me), t = T.map(g).filter(Number.isFinite), p = P.map(g).filter(Number.isFinite); return { k, n, s, low, v: f(me), avg: 0, rank: place(t, v), of: t.length, top: top(p, v, mid), pn: p.length }; };
    const rows = C.AX.map(x => ({ ...row(x.k, x.n, x.s, r => rate(x, r), x.low, x.mid), avg: sum(P, x.a) / sum(P, x.b) }));
    return { rows, all: row(...C.all), T: T.length, P: P.length };
  }
  // 타점과 득점 칸이 없는 예전 표(운영진이 넣은 것)도 읽는다. 없는 항목은 비교에서 빠진다
  const read = K => K.rows.split('\n').map(l => { const c = l.split(','), id = c.pop(), [G, AB, H, D, T, HR, SB, BB, HBP, K2, RBI, R] = c.slice(2).map(x => x === '' ? NaN : +x); return { name: c[0], pos: c[1], id, G, AB, H, D, T, HR, SB, BB, HBP, K: K2, RBI, R, PA: AB + BB + HBP }; });
  const readP = K => K.rows.split('\n').map(l => { const [name, G, W, L, SV, HD, BF, outs, H, HR, BB, HBP, K, ER, R, id] = l.split(',').map((x, i) => i === 0 || i > 14 ? x : +x); return { name, id, G, W, L, SV, HD, BF, outs, H, HR, BB, HBP, K, ER, R, era: ER * 27 / outs, whip: (H + BB) * 3 / outs, pos: outs / G >= 12 ? 'S' : outs / G < 6 ? 'R' : '' }; });
  // 닮은 선수: 항목별 표준점수(z) 사이 거리(w만큼 무게를 둠)가 가장 가까운 KBO 타자(투수는 투수끼리)
  function similar(me, pool, K, grp, C = BAT) {
    const Q = (C === PIT ? readP : read)(K), W = C.AX.filter(x => x.w && Q.every(q => Number.isFinite(x.a(q)))), P = pool.filter(C.ok), lg = W.map(x => sum(P, x.a) / sum(P, x.b)), cap = z => Math.max(-2.5, Math.min(2.5, z));
    const mix = (x, i, r) => { const b = x.b(r), m = x.m || C.mix; return (x.a(r) + lg[i] * m) / (b + m); }, A = W.map((x, i) => dist(P.map(r => mix(x, i, r)))), B = W.map(x => dist(Q.map(r => rate(x, r))));
    const mine = W.map((x, i) => cap(sgn(x) * (mix(x, i, me) - A[i].m) / A[i].s)), zs = Q.map(q => ({ q, z: W.map((x, i) => cap(sgn(x) * (rate(x, q) - B[i].m) / B[i].s)) }));
    const near = zs.map(({ q, z }) => ({ q, z, d: Math.sqrt(sum(z.map((v, i) => W[i].w * (v - mine[i]) ** 2), v => v)) })).sort((a, b) => a.d - b.d);
    // ax는 그림과 표에 나오는 상위 %. 닮은 점과 다른 점(like)도 같은 숫자로 골라 그림과 말이 어긋나지 않게 한다
    const say = o => { if (!o) return o; const ax = W.map((x, i) => { const g = r => sgn(x) * rate(x, r); return { k: x.k, s: x.s, mv: rate(x, me), hv: rate(x, o.q), me: top(P.map(g), g(me), x.mid), he: top(Q.map(g), g(o.q), x.mid), z: Math.abs(o.z[i] - mine[i]) }; });
      return { ...o.q, ...(C === BAT && { avg: o.q.H / o.q.AB, obp: (o.q.H + o.q.BB + o.q.HBP) / o.q.PA }), d: o.d, z: o.z, ax, like: ax.map(x => ({ s: x.s, gap: Math.abs(x.me - x.he), z: x.z })).sort((a, b) => a.gap - b.gap || a.z - b.z) }; };
    return { best: say(near[0]), more: near.slice(1, 3).map(say), same: grp && say(near.find(o => o.q.pos === grp)), of: p => say(near.find(o => o.q.pos === p)), mine, n: Q.length };
  }
  // 직접 모은 KBO 기록 표를 읽는다. 첫 줄이 항목 이름이고, 탭이나 쉼표로 나뉜 표면 된다. 표를 여러 개 이어 붙이면 이름(과 팀)으로 합친다
  const COL = { name: /^(선수명?|이름|name)$/i, tm: /^(팀명?|team)$/i, pos: /^(포지션|자리|수비위치|pos)$/i, G: /^(경기|G)$/i, AB: /^(타수|AB)$/i, H: /^(안타|H)$/i, D: /^(2루타|2B)$/i, T: /^(3루타|3B)$/i, HR: /^(홈런|HR)$/i, SB: /^(도루|SB)$/i, BB: /^(볼넷|4구|BB)$/i, HBP: /^(사구|몸에맞는공|HBP|HP)$/i, K: /^(삼진|SO|K)$/i, RBI: /^(타점|RBI)$/i, R: /^(득점|R)$/i };
  const KEYS = ['G', 'AB', 'H', 'D', 'T', 'HR', 'SB', 'BB', 'HBP', 'K', 'RBI', 'R'], KN = { RBI: '타점', R: '득점', AB: '타수', H: '안타', D: '2루타', T: '3루타', HR: '홈런', BB: '볼넷', K: '삼진', SB: '도루', HBP: '사구' };
  const spot = s => /포수|^C$/i.test(s) ? 'C' : /외야|[좌중우]익수|중견수|^([LCR]F|OF)$/i.test(s) ? 'O' : /내야|루수|유격수|지명|^(IF|DH|SS|[123]B)$/i.test(s) ? 'I' : '';
  function parse(text, K) {
    const old = Object.fromEntries((K ? read(K) : []).map(q => [q.name, q])), m = new Map(), seen = new Set(); let head = null;
    for (const line of text.split(/\r?\n/)) {
      const c = line.split(line.includes('\t') ? '\t' : ',').map(x => x.trim()); if (c.length < 3) continue;
      const h = c.map(x => Object.keys(COL).find(k => COL[k].test(x)) || ''); if (h.includes('name')) { head = h; h.forEach(k => k && seen.add(k)); continue; }
      if (!head) continue; const o = {}; head.forEach((k, i) => { if (k && c[i] != null && o[k] == null) o[k] = c[i]; }); if (!/^[가-힣A-Za-z .]{2,}$/.test(o.name || '')) continue;
      const id = o.name + '|' + (o.tm || ''), x = m.get(id) || {}; for (const k in o) x[k] = ['name', 'tm', 'pos'].includes(k) ? o[k] : +String(o[k]).replace(/,/g, '') || 0; m.set(id, x);
    }
    const miss = ['AB', 'H', 'D', 'T', 'HR', 'BB', 'K'].filter(k => !seen.has(k)).map(k => KN[k]), soft = ['SB', 'HBP', 'RBI', 'R'].filter(k => !seen.has(k)).map(k => KN[k]);
    const all = [...m.values()].filter(x => x.AB > 0 && x.H <= x.AB && x.BB != null && x.K != null), pa = x => x.AB + (x.BB || 0) + (x.HBP || 0), cut = Math.min(300, Math.max(0, ...all.map(pa)) / 2), a = all.filter(x => pa(x) >= cut);
    return { miss, soft, n: a.length, rows: a.map(x => [x.name, x.pos ? spot(x.pos) : old[x.name]?.pos || '', ...KEYS.map(k => x[k] || (seen.has(k) || !['RBI', 'R'].includes(k) ? 0 : '')), old[x.name]?.id || ''].join(',')).join('\n') };
  }
  root.My = { parse, MIN: BAT.min, AX, BAT, PIT, standing, similar, ops, read, readP };
})(typeof window !== 'undefined' ? window : globalThis);
