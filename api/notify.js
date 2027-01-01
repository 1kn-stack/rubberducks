// 휴대폰 알림. 누구에게 무엇을 보낼지는 _notify.js(public/notify.js와 같은 파일), 보내는 방법은 _push.js에 있다.
//   GET  ?k=1                  알림을 켤 때 쓰는 공개 열쇠
//   GET                        Vercel이 아침 8시부터 밤 9시까지 시간마다 부른다(vercel.json → tick/[h].js). 운영진이 정한 시각에만, 하루 한 번만 보낸다
//   POST { do: 'on', sub }     내 기기 켜기(승인을 기다리는 사람도)   { do: 'off', e }  끄기   { do: 'test' }  내 기기로 시험
//   POST { do: 'me' }          내가 받는 종류   { do: 'pref', k, v }  받을 종류(vote, due, game) 바꾸기
//   POST { do: 'who' }         운영진: 켠 사람, 최근 보낸 기록, 예약
//   POST { do: 'send', c }     운영진: 직접 정한 알림 보내기. c: { src 무엇에 대한 알림인지, ids 받는 선수, t 제목, b 내용 }
//   POST { do: 'plan', c, d, h, id }  그 알림을 d일 h시에 보내도록 예약(id가 있으면 고치기)   { do: 'unplan', id }  예약 취소
//   POST { do: 'join', id }    가입을 승인한 바로 뒤 앱이 부탁한다
// 기기 주소(subs), 받을 종류(prefs), 예약(plans), 보낸 기록(sent)은 firestore.rules에 없는 모음이라 앱에서는 읽을 수 없고 이 서버만 읽고 쓴다.
const crypto = require('crypto');
const { env, equal, readDocs, readDoc, writeDocs, claimDoc, dropDocs, whoIs, site } = require('./_lib');
const N = require('./_notify'), Push = require('./_push');

const MAX = 6, idOf = e => crypto.createHash('sha256').update(e).digest('hex').slice(0, 32), H = 3600, TTL = { open: 12 * H, vote: 5 * H, due: 48 * H, eve: 14 * H, note: 48 * H, join: 72 * H, test: 600 }, KINDS = ['vote', 'due', 'game'];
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
const only = (by, pref) => !pref ? by : Object.fromEntries(Object.entries(by).map(([p, a]) => [p, a.filter(s => s[pref])]).filter(([, a]) => a.length));
// msgs: [{ p: 선수 id, msg }]. 한 사람이 기기를 여러 대 켰으면 모두 보내고, 한 대라도 가면 보낸 것으로 센다
async function deliver(msgs, by, url, ttl) {
  const dead = [], got = await Promise.all(msgs.map(async ({ p, msg }) => { const r = await Promise.all((by[p] || []).map(async s => { const x = await Push.send(s, msg, url, ttl); if (x === 'gone') dead.push('subs/' + s.id); return x; })); return [p, r.includes('ok'), r.length]; }));
  if (dead.length) await dropDocs(dead).catch(() => {});
  return { to: got.filter(x => x[1]).map(x => x[0]), off: got.filter(x => !x[1]).map(x => x[0]) };
}
const votesOf = async ids => Object.assign({}, ...await Promise.all(ids.map(g => readDocs('votes', 'g', g))));
// 자동 알림: 받을 사람과 저마다의 글. 문구는 운영진이 고친 것(R.msg)이 있으면 그것을 쓴다
async function gather(k, T, R) {
  const players = await readDocs('players'), out = a => a.map(y => ({ p: y.p.id, msg: N.auto(k, y, T, R) }));
  if (k === 'due') return out(N.onlyDue(N.owes(await readDocs('dues'), N.people({ players }), T), R.dk));
  const games = await readDocs('games');
  if (k === 'eve') { const ids = Object.keys(games).filter(id => N.plays(games[id]) && games[id].d === N.plus(T, 1)); if (!ids.length) return []; const [votes, ls] = await Promise.all([votesOf(ids), Promise.all(ids.map(id => readDoc('lineups/' + id)))]); return out(N.eve({ players, games, votes, lineups: Object.fromEntries(ids.map((id, i) => [id, ls[i]])) }, T)); }
  const [polls, votes] = await Promise.all([k === 'open' ? {} : readDocs('polls'), votesOf(N.openGames(games, T).map(y => y.g.id))]);
  return out(N.unanswered({ players, games, polls, votes }, T, k === 'open' ? N.fresh(T) : N.near(T, R.vote)));
}
// 직접 보내는 알림의 내용을 다듬는다. 말이 안 되면 null
function neat(c) {
  const src = String(c?.src || ''), t = cut(c?.t, N.TMAX), b = String(c?.b ?? '').replace(/\r/g, '').split('\n').map(s => cut(s, N.BMAX)).join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, N.BMAX), ids = [...new Set(Array.isArray(c?.ids) ? c.ids.map(String) : [])].filter(x => /^[\w-]{1,60}$/.test(x)).slice(0, 60);
  return /^(vote|(due|line|poll):[\w-]{1,60})?$/.test(src) && (t || b) && ids.length ? { src, t, b, ids } : null;
}
// 보내는 때의 자료로 글을 채운다. 고른 사람 가운데 그새 답했거나 돈을 낸 사람은 빠진다. 더는 보낼 수 없는 내용이면 null
async function compose(c, T) {
  const [k, id] = c.src.split(':'), D = { players: await readDocs('players') };
  if (k === 'vote') { [D.games, D.polls] = await Promise.all([readDocs('games'), readDocs('polls')]); D.votes = await votesOf(N.openGames(D.games, T).map(y => y.g.id)); }
  if (k === 'due') D.dues = await readDocs('dues');
  if (k === 'line') { const [g, l, v] = await Promise.all([readDoc('games/' + id), readDoc('lineups/' + id), votesOf([id])]); Object.assign(D, { games: { [id]: g }, lineups: { [id]: l }, votes: v }); }
  if (k === 'poll') D.polls = { [id]: await readDoc('polls/' + id) };
  const x = N.context(D, T, c.src), pick = new Set(c.ids); return x && x.who.filter(y => pick.has(y.p.id)).map(y => ({ p: y.p.id, msg: N.build(c, y.v, x.url, x.tag === 'note' ? 'note-' + sigOf([c.t, c.b]) : x.tag) }));
}
const label = (c, m) => cut(m ? `${m.msg.title}${c.src ? '' : ': ' + m.msg.body}` : c.t || c.b, 90);
// 예약한 알림 가운데 때가 된 것을 보낸다. 오늘 것만 보고, 시간이 밀렸어도 그날 안에는 보낸다
async function runPlans(T, hour, now, url) {
  const plans = Object.entries(await readDocs('plans')).filter(([, p]) => p.d === T && p.h <= hour), done = {};
  for (const [id, p] of plans) {
    const rec = { k: 'note', src: p.src, at: now, by: p.by, plan: true }; if (!await claimDoc('sent/plan-' + id, { ...rec, t: label(p), to: [], off: [] })) { await dropDocs(['plans/' + id]); continue; }
    const msgs = await compose(p, T) || [], r = await deliver(msgs, only(await devices(), N.prefOf(p.src)), url, TTL.note);
    await writeDocs({ ['sent/plan-' + id]: { ...rec, t: label(p, msgs[0]), ...r } }); await dropDocs(['plans/' + id]); done[id] = r.to.length;
  }
  return done;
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
      const set = N.rules(await readDoc('base/notify')), due = h => hour === h || hour === h + 1, jobs = [set.oh && due(set.oh) && 'open', set.vote && due(set.vh) && 'vote', set.eh && due(set.eh) && 'eve', set.due && +T.slice(8) === set.due && set.dk && due(set.dh) && 'due'].filter(Boolean), done = {}; let by;
      let plans = {}; try { plans = await runPlans(T, hour, now, url); } catch (e) { console.error('예약 알림', e.message); } if (!jobs.length) return say(200, { ok: true, wait: !Object.keys(plans).length });
      for (const k of jobs) {
        const msgs = await gather(k, T, set); if (!msgs.length) continue;
        if (!await claimDoc(`sent/${T}-${k}`, { k, at: now, auto: true, to: [], off: [] })) continue;
        const r = await deliver(msgs, only(by ||= await devices(), N.PREF[k]), url, TTL[k]); await writeDocs({ [`sent/${T}-${k}`]: { k, at: now, auto: true, ...r } }); done[k] = r.to.length;
      }
      return say(200, { ok: true, done: { ...done, ...plans } });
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
    if (j.do === 'who') { const [by, sent, plans] = await Promise.all([devices(), readDocs('sent'), readDocs('plans')]); return say(200, { ok: true, on: Object.keys(by), ...Object.fromEntries(KINDS.map(k => [k, Object.keys(only(by, k))])), sent: Object.values(sent).sort((a, b) => b.at - a.at).slice(0, 30), plans: Object.entries(plans).map(([id, p]) => ({ id, ...p })).sort((a, b) => a.d.localeCompare(b.d) || a.h - b.h) }); }
    const id = String(j.id || ''); if (id && !/^[\w-]{1,60}$/.test(id)) return say(400, { ok: false, err: '모르는 요청' });
    if (j.do === 'join') {
      const m = id && await readDoc('members/' + id); if (m?.ok !== true) return say(400, { ok: false, err: '아직 승인하지 않은 회원이에요' });
      const mine = Object.entries(await readDocs('subs', 'uid', id)).map(([x, s]) => ({ id: x, ...s })), rec = { k: 'join', at: now, auto: true }; if (!mine.length || !await claimDoc(`sent/join-${id}`, { ...rec, to: [], off: [] })) return say(200, { ok: true, to: [], off: [] });
      const [set, p] = await Promise.all([readDoc('base/notify'), m.p ? readDoc('players/' + m.p) : null]), who = m.p || 'x', r = await deliver([{ p: who, msg: N.auto('join', { p: { name: p?.name || m.name || '' } }, T, N.rules(set)) }], { [who]: mine }, url, TTL.join); await writeDocs({ [`sent/join-${id}`]: { ...rec, ...r } }); return say(200, { ok: true, ...r });
    }
    if (j.do === 'unplan' && id) { await dropDocs(['plans/' + id]); return say(200, { ok: true }); }
    if (j.do === 'plan' || j.do === 'send') {
      const c = neat(j.c); if (!c) return say(400, { ok: false, err: '받는 사람과 글을 확인해 주세요' });
      if (j.do === 'plan') {
        const h = +j.h, d = String(j.d || ''); if (!/^\d{4}-\d\d-\d\d$/.test(d) || !N.HOURS.includes(h) || d > N.plus(T, 370)) return say(400, { ok: false, err: '보낼 날과 시각을 확인해 주세요' }); if (d < T || d === T && h <= hour) return say(400, { ok: false, err: '이미 지난 시각이에요' });
        if (id && !await readDoc('plans/' + id)) return say(409, { ok: false, err: '이미 보냈거나 취소한 예약이에요' }); if (!id && Object.keys(await readDocs('plans')).length >= 30) return say(400, { ok: false, err: '예약은 30개까지 할 수 있어요' });
        await writeDocs({ ['plans/' + (id || crypto.randomBytes(8).toString('hex'))]: { ...c, d, h, by: me.uid, at: now } }); return say(200, { ok: true });
      }
      const msgs = await compose(c, T); if (!msgs) return say(400, { ok: false, err: '지금은 보낼 수 없는 내용이에요' }); if (!msgs.length) return say(200, { ok: true, to: [], off: [] });
      // 두 번 누르거나 감독과 총무가 함께 눌러도 똑같은 알림은 10분 안에 한 번만 나간다
      const sig = sigOf([c.src, c.t, c.b, [...c.ids].sort(), c.src.startsWith('line') ? msgs : '']), rec = { k: 'note', src: c.src, sig, t: label(c, msgs[0]), at: now, by: me.uid }, again = () => say(429, { ok: false, err: '똑같은 알림을 10분 안에 이미 보냈어요' });
      if (Object.values(await readDocs('sent', 'sig', sig)).some(x => now - x.at < 6e5)) return again(); const key = `sent/${T}-${sig}-${Math.floor(now / 6e5)}`; if (!await claimDoc(key, { ...rec, to: [], off: [] })) return again();
      const r = await deliver(msgs, only(await devices(), N.prefOf(c.src)), url, TTL.note); await writeDocs({ [key]: { ...rec, ...r } }); return say(200, { ok: true, ...r });
    }
    return say(400, { ok: false, err: '모르는 요청' });
  } catch (e) { console.error('notify', e.message); say(500, { ok: false, err: e.message }); }
};
module.exports.now = () => Date.now();
