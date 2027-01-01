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
  const owes = (dues, P, T) => { const a = list(dues).filter(d => d.amount > 0).sort((x, y) => x.id.localeCompare(y.id)); return P.map(p => { const w = a.filter(d => isYm(d.id) ? duesOf(p, d, T) === 'n' : d.who.includes(p.id) && !d.paid?.[p.id]).map(d => ({ k: isYm(d.id) ? '회비' : ['벌금', '기타'].includes(d.kind) ? d.kind : '리그비', t: isYm(d.id) ? `${d.id.slice(0, 4) === T.slice(0, 4) ? '' : d.id.slice(2, 4) + '년 '}${+d.id.slice(5)}월 회비` : d.title, amt: d.amount, id: d.id })); return { p, w, amt: w.reduce((n, x) => n + x.amt, 0) }; }).filter(x => x.w.length); };

  // 돈 알림을 종류나 항목 하나로 좁힌다. id: m 회비, l 리그비, f 벌금, e 기타, 또는 걷을 돈 하나의 문서 이름. 비우면 모두
  const KIND = { m: '회비', l: '리그비', f: '벌금', e: '기타' };
  const onlyDue = (a, id) => !id ? a : a.map(x => { const w = x.w.filter(y => KIND[id] ? y.k === KIND[id] : y.id === id); return { ...x, w, amt: w.reduce((n, y) => n + y.amt, 0) }; }).filter(x => x.w.length);
  // 종류마다 한 줄: '1월 회비 20,000원', 여러 개면 '벌금 2건 20,000원'
  const dueLines = w => Object.values(KIND).map(k => { const a = w.filter(y => y.k === k); return a.length && `${a.length > 1 ? `${k} ${a.length}건` : a[0].t} ${won(a.reduce((n, y) => n + y.amt, 0))}`; }).filter(Boolean);

  const people = D => list(D.players).filter(p => !p.off);
  // 지금 받고 있는 경기와 투표. z는 마감일
  const openGames = (games, T) => list(games).filter(g => !g.ex && (g.us == null || g.us === '') && win(g, T).st === 'on').map(g => ({ g, z: win(g, T).z }));
  const openPolls = (polls, T) => list(polls).filter(x => !x.end && x.z >= T);
  const until = (z, T) => z === T ? '오늘 밤 마감' : z === plus(T, 1) ? '내일 밤 마감' : `${md(z)} 밤 마감`;
  const active = (D, T) => people(D).filter(p => !resting(p, T.slice(0, 7)));
  // 답이 남은 사람: [{ p, w: [{ t, z }] }]. 휴면 회원은 빼고 센다. pick은 그 가운데 알릴 것을 고른다
  //   near: 마감이 다가온 것('1' 마감 전날, '2' 마감 당일, '12' 둘 다), fresh: 오늘 열린 경기 투표
  const near = (T, when) => x => when.includes('1') && x.z === plus(T, 1) || when.includes('2') && x.z === T, fresh = T => x => x.a === T;
  function unanswered(D, T, pick = () => true) {
    const G = openGames(D.games, T).map(x => ({ id: x.g.id, a: win(x.g, T).a, z: x.z, d: x.g.d, t: `${md(x.g.d)} ${x.g.opp}전` })).filter(pick), L = openPolls(D.polls, T).map(x => ({ x, a: '', z: x.z, d: '', t: x.t || '모임 투표' })).filter(pick);
    return active(D, T).map(p => ({ p, w: [...G.filter(x => !D.votes[x.id + '__' + p.id]), ...L.filter(x => !full(x.x, p.id))].map(({ t, z, d }) => ({ t, z, d })).sort((a, b) => a.z.localeCompare(b.z) || a.d.localeCompare(b.d)) })).filter(x => x.w.length);
  }
  // 라인업에서 맡은 타순과 자리
  const KP = { P: '투수', C: '포수', '1B': '1루수', '2B': '2루수', '3B': '3루수', SS: '유격수', LF: '좌익수', CF: '중견수', RF: '우익수', DH: '지명타자', EH: '10번 타자' };
  const spot = (l, p) => { const i = (l.order || []).indexOf(p), k = Object.keys(l.pos || {}).find(x => l.pos[x] === p); return [i >= 0 && `${i + 1}번 타자`, k && !(i >= 0 && k === 'EH') && KP[k]].filter(Boolean).join(' · '); };
  const plays = g => !g.ex && (g.us == null || g.us === ''), coming = (D, g) => people(D).filter(p => D.votes[g.id + '__' + p.id]?.v === 'yes');
  // 내일 경기에 참석하는 사람: [{ p, w: [{ g, l }] }]. l은 공개한 라인업
  const eve = (D, T) => { const G = list(D.games).filter(g => plays(g) && g.d === plus(T, 1)).sort((a, b) => String(a.t).localeCompare(String(b.t))); return people(D).map(p => ({ p, w: G.filter(g => D.votes[g.id + '__' + p.id]?.v === 'yes').map(g => ({ g, l: D.lineups[g.id] })) })).filter(x => x.w.length); };
  // 라인업을 알릴 사람: 참석자와 라인업에 든 사람
  const lined = (D, g, l) => { const yes = new Set(coming(D, g).map(p => p.id)); return people(D).filter(p => yes.has(p.id) || spot(l, p.id)).map(p => ({ p, g, l })); };
  const left = (x, D, T) => active(D, T).filter(p => !full(x, p.id)).map(p => ({ p, x }));

  // 휴대폰에 뜨는 글
  const more = w => w[0].t + (w.length > 1 ? ` 외 ${w.length - 1}개` : ''), info = a => a.filter(Boolean).join(' · ');
  const MSG = {
    open: (x, T) => ({ title: '참석 투표가 열렸어요', body: `${more(x.w)} · ${until(x.w[0].z, T)}`, url: '/#team-game', tag: 'vote' }),
    vote: (x, T) => ({ title: '투표 답이 남았어요', body: `${more(x.w)} · ${until(x.w[0].z, T)}`, url: '/#team-game', tag: 'vote' }),
    due: x => { const ks = [...new Set(x.w.map(y => y.k))]; return { title: ks.length > 1 || ks[0] === '기타' ? '아직 입금 전인 돈이 있어요' : `${ks[0]}${ks[0] === '벌금' ? '이' : '가'} 아직 입금 전이에요`, body: [...dueLines(x.w), '이미 보냈다면 총무에게 알려 주세요.'].join('\n'), url: '/#team-due', tag: ks.length > 1 ? 'due' : 'due-' + ks[0] }; },
    eve: x => ({ title: '내일 경기가 있어요', body: x.w.map(({ g, l }) => info([`${g.t || ''} ${g.opp}전`.trim(), g.place, l && (spot(l, x.p.id) || '대기 선수')])).join('\n'), url: '/#team-game', tag: 'eve' }),
    line: x => ({ title: `${md(x.g.d)} ${x.g.opp}전 라인업`, body: spot(x.l, x.p.id) ? `${spot(x.l, x.p.id)}로 나가요.` : '이번에는 대기 선수예요.', url: '/#team-game', tag: 'line' }),
    poll: (x, T) => ({ title: `새 투표: ${x.x.t}`, body: info([x.x.d && md(x.x.d) + (x.x.tm ? ' ' + x.x.tm : ''), x.x.pl, until(x.x.z, T)]), url: '/#team-game', tag: 'poll-' + x.x.id }),
    // c: { kind: 'move' 또는 'drop', g: 지금(취소면 없앤) 경기, was: 바꾸기 전 }
    game: c => { const { g, was } = c, t = `${md((was || g).d)} ${g.opp}전`; return c.kind === 'drop' ? { title: `${t} 경기가 취소됐어요`, body: info([`${md(g.d)} ${g.t || ''}`.trim(), g.place]), url: '/#team-cal', tag: 'game' } : { title: `${t} 일정이 바뀌었어요`, body: [was.d !== g.d && `날짜 ${md(was.d)} → ${md(g.d)}`, was.t !== g.t && `시간 ${was.t || '미정'} → ${g.t || '미정'}`, was.place !== g.place && `구장 ${was.place || '미정'} → ${g.place || '미정'}`].filter(Boolean).join(', '), url: '/#team-cal', tag: 'game' }; },
    // 운영진이 직접 쓴 글. 안 낸 사람에게 보낼 때는 저마다 자기가 낼 돈을 아래에 붙인다
    note: (x, c) => ({ title: c.t || '러버덕스 공지', body: [c.b, ...(x.w ? dueLines(x.w) : [])].filter(Boolean).join('\n'), url: x.w ? '/#team-due' : '/#team-game', tag: 'note' }),
    join: () => ({ title: '가입이 승인됐어요', body: '이제 투표, 라인업, 기록을 볼 수 있어요.', url: '/#team-game', tag: 'join' })
  };
  // 직접 쓴 글을 받을 사람: [{ p, w? }]. to는 all 모두, none 투표 답 없는 사람, g:경기 참석자, d:종류 안 낸 사람, pick 직접 고른 사람(ids)
  function group(D, T, to, ids) {
    const [k, v] = String(to || '').split(':');
    return k === 'all' ? active(D, T).map(p => ({ p })) : k === 'none' ? unanswered(D, T).map(({ p }) => ({ p })) : k === 'g' ? coming(D, { id: v }).map(p => ({ p })) : k === 'd' ? onlyDue(owes(D.dues, people(D), T), v) : k === 'pick' ? people(D).filter(p => (ids || []).includes(p.id)).map(p => ({ p })) : [];
  }
  const changed = (a, b) => ['d', 't', 'place'].some(k => (a[k] || '') !== (b[k] || ''));

  // 본인이 받을지 고르는 세 종류. 승인 알림은 고르지 않고 늘 보낸다
  const PREF = { open: 'vote', vote: 'vote', poll: 'vote', due: 'due', eve: 'game', line: 'game', game: 'game' };
  // 자동 알림 설정은 base/notify. vote: 보낼 날('12'는 마감 전날과 당일, 빈 글자면 안 보냄), due: 매달 며칠(0이면 안 보냄), vh와 dh: 보낼 시각(8~21시)
  // oh: 투표가 열린 날 시각, eh: 경기 전날 시각. 이 둘은 0이면 안 보냄
  const HOURS = Array.from({ length: 14 }, (_, i) => i + 8), hour = (h, d) => HOURS.includes(+h) ? +h : d, zero = (h, d) => h === 0 ? 0 : hour(h, d), WHEN = { 12: '마감 전날과 당일', 1: '마감 전날만', 2: '마감 당일만', '': '안 보냄' };
  const rules = s => ({ oh: zero(s?.oh, 9), vote: s?.vote === false ? '' : typeof s?.vote === 'string' && s.vote in WHEN ? s.vote : '12', vh: hour(s?.vh, 19), eh: zero(s?.eh, 19), due: s?.due ?? 25, dh: hour(s?.dh, 19) });
  const hsay = h => `${h < 12 ? '오전' : h === 12 ? '낮' : '오후'} ${h > 12 ? h - 12 : h}시대`;
  const N = { kst, plus, md, autoWin, win, resting, ans, full, duesOf, owes, people, active, plays, openGames, openPolls, unanswered, near, fresh, eve, lined, left, spot, changed, KIND, onlyDue, group, MSG, PREF, rules, HOURS, WHEN, hsay };
  if (typeof module !== 'undefined' && module.exports) module.exports = N; else root.Notify = N;
})(typeof window !== 'undefined' ? window : globalThis);
