// 휴대폰 알림. 누구에게 무엇을 보낼지는 _notify.js(public/notify.js와 같은 파일), 보내는 방법은 _push.js에 있다.
//   GET  ?k=1                  알림을 켤 때 쓰는 공개 열쇠
//   GET                        Vercel이 아침 8시부터 밤 9시까지 시간마다 부른다(vercel.json → tick/[h].js). 운영진이 정한 시각에만, 하루 한 번만 보낸다
//   POST { do: 'on', sub }     내 기기 켜기      { do: 'off', e }  끄기      { do: 'test' }  내 기기로 시험
//   POST { do: 'me' }          내가 받는 종류와 팀 설정   { do: 'pref', k: 'vote' 또는 'due', v: true/false }  받을 종류 바꾸기
//   POST { do: 'who' }         운영진: 켠 사람과 최근 보낸 기록   { do: 'send', k: 'vote' 또는 'due' }  지금 보내기
// 기기 주소(subs), 받을 종류(prefs), 보낸 기록(sent)은 firestore.rules에 없는 모음이라 앱에서는 읽을 수 없고 이 서버만 읽고 쓴다.
const crypto = require('crypto');
const { env, equal, readDocs, readDoc, writeDocs, claimDoc, dropDocs, whoIs, site } = require('./_lib');
const N = require('./_notify'), Push = require('./_push');

const MAX = 6, idOf = e => crypto.createHash('sha256').update(e).digest('hex').slice(0, 32), TTL = { vote: 5 * 3600, due: 2 * 86400, test: 600 };
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let b = typeof req.body === 'string' ? req.body : ''; if (!b) for await (const c of req) { b += c; if (b.length > 1e4) throw new Error('너무 큼'); }
  return JSON.parse(b);
}
// 선수마다 켜 둔 기기. 지금 연결된 회원인지는 보낼 때마다 다시 본다(연결을 끊은 사람에게 가지 않게)
async function devices() {
  const [subs, members, prefs] = await Promise.all(['subs', 'members', 'prefs'].map(c => readDocs(c))), by = {};
  for (const [id, s] of Object.entries(subs)) { const m = members[s.uid], f = prefs[s.uid]; if (m?.ok === true && m.p) (by[m.p] ||= []).push({ id, ...s, vote: f?.vote !== false, due: f?.due !== false }); }
  return by;
}
// 본인이 끈 종류는 보내지 않는다
const only = (by, k) => Object.fromEntries(Object.entries(by).map(([p, a]) => [p, a.filter(s => s[k])]).filter(([, a]) => a.length));
// msgs: [{ p: 선수 id, msg }]. 한 사람이 기기를 여러 대 켰으면 모두 보내고, 한 대라도 가면 보낸 것으로 센다
async function deliver(msgs, by, url, ttl) {
  const dead = [], got = await Promise.all(msgs.map(async ({ p, msg }) => { const r = await Promise.all((by[p] || []).map(async s => { const x = await Push.send(s, msg, url, ttl); if (x === 'gone') dead.push('subs/' + s.id); return x; })); return [p, r.includes('ok'), r.length]; }));
  if (dead.length) await dropDocs(dead).catch(() => {});
  return { to: got.filter(x => x[1]).map(x => x[0]), off: got.filter(x => !x[1]).map(x => x[0]) };
}
// 투표에 답이 남은 사람이나 돈이 밀린 사람의 글을 만든다
async function gather(k, T, when) {
  const players = await readDocs('players');
  if (k === 'due') return N.owes(await readDocs('dues'), N.people({ players }), T).map(x => ({ p: x.p.id, msg: N.dueMsg(x) }));
  const [games, polls] = await Promise.all([readDocs('games'), readDocs('polls')]), votes = Object.assign({}, ...await Promise.all(N.openGames(games, T).map(x => readDocs('votes', 'g', x.g.id))));
  return N.unanswered({ players, games, polls, votes }, T, when).map(x => ({ p: x.p.id, msg: N.voteMsg(x, T) }));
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
      const set = N.rules(await readDoc('base/notify')), due = h => hour === h || hour === h + 1, jobs = [set.vote && due(set.vh) && 'vote', set.due && +T.slice(8) === set.due && due(set.dh) && 'due'].filter(Boolean), done = {}; let by;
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
      const s = { e: String(j.sub?.e || ''), k: String(j.sub?.k || ''), a: String(j.sub?.a || '') }; if (!me.p) return say(403, { ok: false, err: '선수단과 먼저 연결해야 해요' }); if (!Push.check(s)) return say(400, { ok: false, err: '이 브라우저의 알림 주소를 알아볼 수 없어요' });
      const old = Object.entries(await readDocs('subs', 'uid', me.uid)).filter(([id]) => id !== idOf(s.e)).sort((a, b) => b[1].at - a[1].at).slice(MAX - 1);
      await writeDocs({ ['subs/' + idOf(s.e)]: { ...s, uid: me.uid, at: now } }); await dropDocs(old.map(([id]) => 'subs/' + id)); return say(200, { ok: true });
    }
    if (j.do === 'off') { const id = idOf(String(j.e || '')), d = await readDoc('subs/' + id); if (d?.uid === me.uid) await dropDocs(['subs/' + id]); return say(200, { ok: true }); }
    if (j.do === 'test') {
      const mine = Object.entries(await readDocs('subs', 'uid', me.uid)).map(([id, s]) => ({ id, ...s })); if (!mine.length) return say(404, { ok: false, err: '켜 둔 기기가 없어요' });
      const r = await deliver([{ p: 'me', msg: { title: '러버덕스 알림이 켜졌어요', body: '투표 마감과 회비를 이렇게 알려 드릴게요.', url: '/#team-me', tag: 'test' } }], { me: mine }, url, TTL.test); return say(r.to.length ? 200 : 502, { ok: !!r.to.length, err: r.to.length ? '' : '알림 서버가 받지 않았어요' });
    }
    if (j.do === 'me') { const [f, set, d] = await Promise.all([readDoc('prefs/' + me.uid), readDoc('base/notify'), readDocs('subs', 'uid', me.uid)]); return say(200, { ok: true, vote: f?.vote !== false, due: f?.due !== false, n: Object.keys(d).length, rules: N.rules(set) }); }
    if (j.do === 'pref' && ['vote', 'due'].includes(j.k) && typeof j.v === 'boolean') { const f = await readDoc('prefs/' + me.uid); await writeDocs({ ['prefs/' + me.uid]: { vote: f?.vote !== false, due: f?.due !== false, [j.k]: j.v } }); return say(200, { ok: true }); }
    if (!staff) return say(403, { ok: false, err: '운영진만 할 수 있어요' });
    if (j.do === 'who') { const [by, sent] = await Promise.all([devices(), readDocs('sent')]); return say(200, { ok: true, on: Object.keys(by), vote: Object.keys(only(by, 'vote')), due: Object.keys(only(by, 'due')), sent: Object.values(sent).sort((a, b) => b.at - a.at).slice(0, 8) }); }
    if (j.do === 'send' && ['vote', 'due'].includes(j.k)) {
      // 두 번 누르거나 감독과 총무가 함께 눌러도 10분 안에는 한 번만 나간다
      const before = Object.values(await readDocs('sent', 'k', j.k)).find(x => now - x.at < 6e5); if (before) return say(429, { ok: false, err: '10분 안에 이미 보냈어요' });
      const msgs = await gather(j.k, T); if (!msgs.length) return say(200, { ok: true, to: [], off: [] });
      const id = `sent/${T}-${j.k}-${Math.floor(now / 6e5)}`; if (!await claimDoc(id, { k: j.k, at: now, by: me.uid, to: [], off: [] })) return say(429, { ok: false, err: '10분 안에 이미 보냈어요' });
      const r = await deliver(msgs, only(await devices(), j.k), url, TTL[j.k]); await writeDocs({ [id]: { k: j.k, at: now, by: me.uid, ...r } }); return say(200, { ok: true, ...r });
    }
    return say(400, { ok: false, err: '모르는 요청' });
  } catch (e) { console.error('notify', e.message); say(500, { ok: false, err: e.message }); }
};
module.exports.now = () => Date.now();
