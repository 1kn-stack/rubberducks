// 휴대폰 알림. 누구에게 무엇을 보낼지는 _notify.js(public/notify.js와 같은 파일), 보내는 방법은 _push.js에 있다.
//   GET  ?k=1                  알림을 켤 때 쓰는 공개 열쇠
//   GET                        Vercel이 아침 8시부터 밤 9시까지 시간마다 부른다(vercel.json → tick/[h].js). 운영진이 정한 시각에만, 하루 한 번만 보낸다
//   POST { do: 'on', sub }     내 기기 켜기(승인을 기다리는 사람도)   { do: 'off', e }  끄기   { do: 'test' }  내 기기로 시험
//   POST { do: 'me' }          내가 받는 종류   { do: 'pref', k, v }  받을 종류(vote, due, game) 바꾸기
//   POST { do: 'who' }         운영진: 켠 사람과 최근 보낸 기록
//   POST { do: 'send', k, id, c }  운영진이 보내기. k: vote 투표 재촉, due 돈 재촉, line 라인업(id 경기), poll 새 투표(id), game 일정 변경·취소(c 내용), join 가입 승인(id 회원), note 직접 쓴 글(c: { to, ids, t 제목, b 내용 })
//     due는 id로 종류를 좁힌다: m 회비, l 리그비, f 벌금, e 기타, 또는 걷을 돈 하나의 문서 이름
// 기기 주소(subs), 받을 종류(prefs), 보낸 기록(sent)은 firestore.rules에 없는 모음이라 앱에서는 읽을 수 없고 이 서버만 읽고 쓴다.
const crypto = require('crypto');
const { env, equal, readDocs, readDoc, writeDocs, claimDoc, dropDocs, whoIs, site } = require('./_lib');
const N = require('./_notify'), Push = require('./_push');

const MAX = 6, idOf = e => crypto.createHash('sha256').update(e).digest('hex').slice(0, 32), H = 3600, TTL = { open: 12 * H, vote: 5 * H, due: 48 * H, eve: 14 * H, line: 24 * H, poll: 24 * H, game: 48 * H, note: 48 * H, join: 72 * H, test: 600 }, KINDS = ['vote', 'due', 'game'];
const cut = (s, n = 40) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n), sigOf = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 12);
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let b = typeof req.body === 'string' ? req.body : ''; if (!b) for await (const c of req) { b += c; if (b.length > 1e4) throw new Error('너무 큼'); }
  return JSON.parse(b);
}
const prefOf = f => Object.fromEntries(KINDS.map(k => [k, f?.[k] !== false]));
// 선수마다 켜 둔 기기. 지금 연결된 회원인지는 보낼 때마다 다시 본다(연결을 끊은 사람에게 가지 않게)
async function devices() {
  const [subs, members, prefs] = await Promise.all(['subs', 'members', 'prefs'].map(c => readDocs(c))), by = {};
  for (const [id, s] of Object.entries(subs)) { const m = members[s.uid], f = prefs[s.uid]; if (m?.ok === true && m.p) (by[m.p] ||= []).push({ id, ...s, ...prefOf(f) }); }
  return by;
}
// 본인이 끈 종류는 보내지 않는다
const only = (by, k) => !N.PREF[k] ? by : Object.fromEntries(Object.entries(by).map(([p, a]) => [p, a.filter(s => s[N.PREF[k]])]).filter(([, a]) => a.length));
// msgs: [{ p: 선수 id, msg }]. 한 사람이 기기를 여러 대 켰으면 모두 보내고, 한 대라도 가면 보낸 것으로 센다
async function deliver(msgs, by, url, ttl) {
  const dead = [], got = await Promise.all(msgs.map(async ({ p, msg }) => { const r = await Promise.all((by[p] || []).map(async s => { const x = await Push.send(s, msg, url, ttl); if (x === 'gone') dead.push('subs/' + s.id); return x; })); return [p, r.includes('ok'), r.length]; }));
  if (dead.length) await dropDocs(dead).catch(() => {});
  return { to: got.filter(x => x[1]).map(x => x[0]), off: got.filter(x => !x[1]).map(x => x[0]) };
}
const votesOf = async ids => Object.assign({}, ...await Promise.all(ids.map(g => readDocs('votes', 'g', g))));
// 받을 사람과 저마다의 글을 만든다. when은 투표 마감 알림을 보낼 날, x는 { id, c }. 보낼 것이 없으면 빈 목록, 말이 안 되는 요청이면 null
async function gather(k, T, when, x = {}) {
  const players = await readDocs('players'), out = (a, f = N.MSG[k]) => a.map(y => ({ p: y.p.id, msg: f(y, T) }));
  if (k === 'due') return out(N.onlyDue(N.owes(await readDocs('dues'), N.people({ players }), T), x.id));
  if (k === 'line') { const [g, l] = await Promise.all([readDoc('games/' + x.id), readDoc('lineups/' + x.id)]); if (!g || !l || !N.plays(g) || g.d < T) return null; return out(N.lined({ players, votes: await votesOf([x.id]) }, { ...g, id: x.id }, l)); }
  if (k === 'poll') { const d = await readDoc('polls/' + x.id); if (!d || d.end || d.z < T) return null; return out(N.left({ ...d, id: x.id }, { players }, T)); }
  if (k === 'game') {
    // 취소한 경기는 이미 지워져 있어서 앱이 보낸 내용으로 글을 만든다
    const day = s => /^\d{4}-\d\d-\d\d$/.test(s), g = o => o && day(o.d) ? { d: o.d, t: cut(o.t, 5), opp: cut(o.opp), place: cut(o.place) } : null, c = { kind: x.c?.kind, g: g(x.c?.g), was: g(x.c?.was) };
    if (!c.g?.opp || !(c.kind === 'drop' || c.kind === 'move' && c.was && N.changed(c.g, c.was)) || (c.was || c.g).d < T && c.g.d < T) return null;
    const msg = N.MSG.game(c); return N.active({ players }, T).map(p => ({ p: p.id, msg }));
  }
  if (k === 'note') {
    const c = { to: cut(x.c?.to, 70), t: cut(x.c?.t, 30), b: String(x.c?.b ?? '').replace(/\r/g, '').split('\n').map(s => cut(s, 200)).filter(Boolean).slice(0, 5).join('\n').slice(0, 200), ids: Array.isArray(x.c?.ids) ? x.c.ids.slice(0, 60).map(String) : [] }, [h, v] = c.to.split(':'), D = { players }; if (!c.b) return null;
    if (h === 'g') { if (!/^[\w-]{1,60}$/.test(v)) return null; D.votes = await votesOf([v]); }
    if (h === 'd') D.dues = await readDocs('dues');
    if (h === 'none') { [D.games, D.polls] = await Promise.all([readDocs('games'), readDocs('polls')]); D.votes = await votesOf(N.openGames(D.games, T).map(y => y.g.id)); }
    return out(N.group(D, T, c.to, c.ids), y => N.MSG.note(y, c));
  }
  const games = await readDocs('games');
  if (k === 'eve') { const ids = Object.keys(games).filter(id => N.plays(games[id]) && games[id].d === N.plus(T, 1)); if (!ids.length) return []; const [votes, ls] = await Promise.all([votesOf(ids), Promise.all(ids.map(id => readDoc('lineups/' + id)))]); return out(N.eve({ players, games, votes, lineups: Object.fromEntries(ids.map((id, i) => [id, ls[i]])) }, T)); }
  const [polls, votes] = await Promise.all([k === 'open' ? {} : readDocs('polls'), votesOf(N.openGames(games, T).map(y => y.g.id))]);
  return out(N.unanswered({ players, games, polls, votes }, T, k === 'open' ? N.fresh(T) : when ? N.near(T, when) : undefined));
}

module.exports = async (req, res) => {
  const say = (code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); };
  const now = module.exports.now(), T = N.kst(now), hour = new Date(now + 9 * 36e5).getUTCHours(), url = site(req);
  try {
    if (req.method === 'GET' && /[?&]k=1(&|$)/.test(req.url)) return say(200, { key: Push.keys().pub });
    if (req.method === 'GET') {
      // CRON_SECRET이 없어도 된다. 누가 이 주소를 눌러도 정해진 시각에만, 하루 한 번만 움직여서 정해진 알림이 나갈 뿐이다
      const key = env('CRON_SECRET'); if (key && !equal(req.headers.authorization || '', 'Bearer ' + key)) return say(401, { ok: false });
      // 부르는 시각이 조금 밀릴 수 있어 정한 시각과 그다음 시간까지 받는다
      const set = N.rules(await readDoc('base/notify')), due = h => hour === h || hour === h + 1, jobs = [set.oh && due(set.oh) && 'open', set.vote && due(set.vh) && 'vote', set.eh && due(set.eh) && 'eve', set.due && +T.slice(8) === set.due && due(set.dh) && 'due'].filter(Boolean), done = {}; let by;
      if (!jobs.length) return say(200, { ok: true, wait: true });
      for (const k of jobs) {
        const msgs = await gather(k, T, set.vote); if (!msgs.length) continue;
        if (!await claimDoc(`sent/${T}-${k}`, { k, at: now, auto: true, to: [], off: [] })) continue;
        const r = await deliver(msgs, only(by ||= await devices(), k), url, TTL[k]); await writeDocs({ [`sent/${T}-${k}`]: { k, at: now, auto: true, ...r } }); done[k] = r.to.length;
      }
      return say(200, { ok: true, done });
    }
    if (req.method !== 'POST') return say(405, { ok: false });
    const me = await whoIs(req); if (!me) return say(401, { ok: false, err: '로그인을 확인하지 못했어요' });
    let j; try { j = await body(req); } catch { return say(400, { ok: false, err: '읽을 수 없는 내용' }); }
    const staff = ['head', 'money'].includes(me.role);

    if (j.do === 'on') {
      const s = { e: String(j.sub?.e || ''), k: String(j.sub?.k || ''), a: String(j.sub?.a || '') }; if (me.ok && !me.p) return say(403, { ok: false, err: '선수단과 먼저 연결해야 해요' }); if (!Push.check(s)) return say(400, { ok: false, err: '이 브라우저의 알림 주소를 알아볼 수 없어요' });
      const old = Object.entries(await readDocs('subs', 'uid', me.uid)).filter(([id]) => id !== idOf(s.e)).sort((a, b) => b[1].at - a[1].at).slice(MAX - 1);
      await writeDocs({ ['subs/' + idOf(s.e)]: { ...s, uid: me.uid, at: now } }); await dropDocs(old.map(([id]) => 'subs/' + id)); return say(200, { ok: true });
    }
    if (j.do === 'off') { const id = idOf(String(j.e || '')), d = await readDoc('subs/' + id); if (d?.uid === me.uid) await dropDocs(['subs/' + id]); return say(200, { ok: true }); }
    if (j.do === 'test') {
      const mine = Object.entries(await readDocs('subs', 'uid', me.uid)).map(([id, s]) => ({ id, ...s })); if (!mine.length) return say(404, { ok: false, err: '켜 둔 기기가 없어요' });
      const r = await deliver([{ p: 'me', msg: { title: '러버덕스 알림이 켜졌어요', body: '이렇게 알려 드릴게요.', url: '/#team-ntf', tag: 'test' } }], { me: mine }, url, TTL.test); return say(r.to.length ? 200 : 502, { ok: !!r.to.length, err: r.to.length ? '' : '알림 서버가 받지 않았어요' });
    }
    if (!me.ok) return say(403, { ok: false, err: '운영진 확인을 기다리고 있어요' });
    if (j.do === 'me') { const [f, set, d] = await Promise.all([readDoc('prefs/' + me.uid), readDoc('base/notify'), readDocs('subs', 'uid', me.uid)]); return say(200, { ok: true, ...prefOf(f), n: Object.keys(d).length, rules: N.rules(set) }); }
    if (j.do === 'pref' && KINDS.includes(j.k) && typeof j.v === 'boolean') { const f = await readDoc('prefs/' + me.uid); await writeDocs({ ['prefs/' + me.uid]: { ...prefOf(f), [j.k]: j.v } }); return say(200, { ok: true }); }
    if (!staff) return say(403, { ok: false, err: '운영진만 할 수 있어요' });
    if (j.do === 'who') { const [by, sent] = await Promise.all([devices(), readDocs('sent')]); return say(200, { ok: true, on: Object.keys(by), ...Object.fromEntries(KINDS.map(k => [k, Object.keys(only(by, k))])), sent: Object.values(sent).sort((a, b) => b.at - a.at).slice(0, 30) }); }
    const id = String(j.id || ''); if (j.do === 'send' && id && !/^[\w-]{1,60}$/.test(id)) return say(400, { ok: false, err: '모르는 요청' });
    if (j.do === 'send' && j.k === 'join') {
      const m = id && await readDoc('members/' + id); if (m?.ok !== true) return say(400, { ok: false, err: '아직 승인하지 않은 회원이에요' });
      const mine = Object.entries(await readDocs('subs', 'uid', id)).map(([x, s]) => ({ id: x, ...s })); if (!mine.length || !await claimDoc(`sent/join-${id}`, { k: 'join', at: now, auto: true, to: [], off: [] })) return say(200, { ok: true, to: [], off: [] });
      const r = await deliver([{ p: m.p || 'x', msg: N.MSG.join() }], { [m.p || 'x']: mine }, url, TTL.join); await writeDocs({ [`sent/join-${id}`]: { k: 'join', at: now, auto: true, ...r } }); return say(200, { ok: true, ...r });
    }
    if (j.do === 'send' && ['vote', 'due', 'line', 'poll', 'game', 'note'].includes(j.k) && (id || ['vote', 'due', 'note'].includes(j.k))) {
      const msgs = await gather(j.k, T, '', { id, c: j.c }); if (!msgs) return say(400, { ok: false, err: '지금은 보낼 수 없는 내용이에요' }); if (!msgs.length) return say(200, { ok: true, to: [], off: [] });
      // 두 번 누르거나 감독과 총무가 함께 눌러도 같은 알림은 10분 안에 한 번만 나간다. 라인업이나 일정을 다시 고쳤으면 내용이 달라져서 바로 보낼 수 있다
      const sig = ['vote', 'due'].includes(j.k) ? id : sigOf([id, msgs]), again = () => say(429, { ok: false, err: '같은 알림을 10분 안에 이미 보냈어요' });
      if (Object.values(await readDocs('sent', 'k', j.k)).some(x => (x.sig || '') === sig && now - x.at < 6e5)) return again();
      const key = `sent/${T}-${j.k}-${sig || 'x'}-${Math.floor(now / 6e5)}`, rec = { k: j.k, id, sig, t: cut(j.k === 'vote' ? '' : j.k === 'due' ? (id ? msgs[0].msg.title : '') : j.k === 'note' ? `${msgs[0].msg.title}: ${cut(j.c?.b, 60)}` : msgs[0].msg.title, 100), at: now, by: me.uid }; if (!await claimDoc(key, { ...rec, to: [], off: [] })) return again();
      const r = await deliver(msgs, only(await devices(), j.k), url, TTL[j.k]); await writeDocs({ [key]: { ...rec, ...r } }); return say(200, { ok: true, ...r });
    }
    return say(400, { ok: false, err: '모르는 요청' });
  } catch (e) { console.error('notify', e.message); say(500, { ok: false, err: e.message }); }
};
module.exports.now = () => Date.now();
