// 누구에게 무엇을 알릴지 고른다. 화면(app.js)과 서버(api/notify.js)가 같은 계산을 쓴다. 날짜 T는 한국 날짜 글자(2027-01-12)
(function (root) {
  const DAY = 864e5, kst = (ms = Date.now()) => new Date(ms + 9 * 36e5).toISOString().slice(0, 10);
  const plus = (s, n) => new Date(Date.parse(s + 'T00:00Z') + n * DAY).toISOString().slice(0, 10), wday = s => new Date(s + 'T00:00Z').getUTCDay();
  const md = s => `${+s.slice(5, 7)}/${+s.slice(8, 10)}(${'일월화수목금토'[wday(s)]})`, won = n => Math.round(n).toLocaleString('ko-KR') + '원', isYm = s => /^\d{4}-\d\d$/.test(s);
  const list = o => Object.entries(o || {}).map(([id, d]) => ({ ...d, id }));

  // 투표 기간: 경기가 있는 주의 월요일 0시부터 수요일 밤까지. 월~수요일 경기는 그 전주로 당긴다. va, vz는 그 경기만 따로 정한 시작일과 마감일
  const autoWin = d => { const w = (wday(d) + 6) % 7, a = plus(d, -w - (w < 3 ? 7 : 0)); return [a, plus(a, 2)]; };
  const win = (g, T) => { const [x, y] = autoWin(g.d), a = g.va || x, z = g.vz || y; return { a, z, st: g.d < T ? 'past' : T < a ? 'pre' : T > z ? 'end' : 'on' }; };
  const resting = (p, ym) => !!p.rest && p.rest <= ym || (p.log || '').split(' ').some(x => { const [a, z] = x.split('~'); return !!a && a <= ym && ym <= z; });
  // 모임·기타 투표에서 한 사람의 답. 지운 보기를 고른 것은 세지 않는다
  const ans = (x, p) => { const a = (x.a || {})[p] || {}; return { v: x.att ? a.v || '' : '', c: (a.c || []).filter(i => (x.o || []).some(o => o.i === i)), m: a.m || '' }; };
  const full = (x, p) => { const a = ans(x, p); return (!x.att || !!a.v) && (!(x.o || []).length || a.v === 'no' || a.c.length > 0); };

  // 밀린 돈: 금액이 정해진 회비, 리그비, 벌금 가운데 아직 안 들어온 것
  const duesOf = (p, du, T) => du.paid?.[p.id] || (resting(p, du.id) ? 'z' : du.id > T.slice(0, 7) ? '' : 'n');
  const owes = (dues, P, T) => { const a = list(dues).filter(d => d.amount > 0).sort((x, y) => x.id.localeCompare(y.id)); return P.map(p => { const w = a.filter(d => isYm(d.id) ? duesOf(p, d, T) === 'n' : d.who.includes(p.id) && !d.paid?.[p.id]).map(d => ({ k: isYm(d.id) ? '회비' : ['벌금', '기타'].includes(d.kind) ? d.kind : '리그비', t: isYm(d.id) ? `${d.id.slice(0, 4) === T.slice(0, 4) ? '' : d.id.slice(2, 4) + '년 '}${+d.id.slice(5)}월 회비` : d.title, amt: d.amount })); return { p, w, amt: w.reduce((n, x) => n + x.amt, 0) }; }).filter(x => x.w.length); };

  const people = D => list(D.players).filter(p => !p.off);
  // 지금 받고 있는 경기와 투표. z는 마감일
  const openGames = (games, T) => list(games).filter(g => !g.ex && (g.us == null || g.us === '') && win(g, T).st === 'on').map(g => ({ g, z: win(g, T).z }));
  const openPolls = (polls, T) => list(polls).filter(x => !x.end && x.z >= T);
  // 답이 남은 사람: [{ p, w: [{ t, z }] }]. soon이면 오늘이나 내일 마감하는 것만. 휴면 회원은 빼고 센다
  function unanswered(D, T, soon) {
    const ok = z => !soon || z <= plus(T, 1), G = openGames(D.games, T).filter(x => ok(x.z)), L = openPolls(D.polls, T).filter(x => ok(x.z));
    return people(D).filter(p => !resting(p, T.slice(0, 7))).map(p => ({ p, w: [...G.filter(x => !D.votes[x.g.id + '__' + p.id]).map(x => ({ t: `${md(x.g.d)} ${x.g.opp}전`, z: x.z, d: x.g.d })), ...L.filter(x => !full(x, p.id)).map(x => ({ t: x.t || '모임 투표', z: x.z, d: '' }))].sort((a, b) => a.z.localeCompare(b.z) || a.d.localeCompare(b.d)) })).filter(x => x.w.length);
  }
  const until = (z, T) => z === T ? '오늘 밤 마감' : z === plus(T, 1) ? '내일 밤 마감' : `${md(z)} 밤 마감`;
  const more = w => w[0].t + (w.length > 1 ? ` 외 ${w.length - 1}개` : '');
  // 휴대폰에 뜨는 글
  const voteMsg = (x, T) => ({ title: '투표 답이 남았어요', body: `${more(x.w)} · ${until(x.w[0].z, T)}`, url: '/#team-game', tag: 'vote' });
  const dueMsg = x => ({ title: '아직 입금 전인 돈이 있어요', body: `${more(x.w)} · ${won(x.amt)}. 이미 보냈다면 총무에게 알려 주세요.`, url: '/#team-due', tag: 'due' });

  // 자동 알림 설정은 base/notify. 정한 적이 없으면 투표는 켜고 회비는 25일. due가 0이면 회비는 보내지 않는다
  const rules = s => ({ vote: s?.vote !== false, due: s?.due ?? 25 });
  const N = { kst, plus, autoWin, win, resting, ans, full, duesOf, owes, people, openGames, openPolls, unanswered, voteMsg, dueMsg, rules };
  if (typeof module !== 'undefined' && module.exports) module.exports = N; else root.Notify = N;
})(typeof window !== 'undefined' ? window : globalThis);
