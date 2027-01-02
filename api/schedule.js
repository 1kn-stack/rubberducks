// 게임원 일정과 박스스코어를 매주 월요일과 수요일 아침에 읽어 앱에 넣는다. 읽는 방법은 _gameone.js에 있다.
//   GET                 Vercel이 월·수 아침 6시대(한국)에 부른다(vercel.json). 따로 넣을 환경 변수는 없다
//   POST { do: 'run' }  운영진이 앱에서 '지금 확인'을 눌렀을 때
// 바로 들어가는 것: 다른 팀 일정과 결과, 우리 경기 결과, 최근 한 달 박스스코어(새 기록과 게임원에서 고친 기록)
// 확인 뒤 들어가는 것: 아직 안 치른 우리 경기의 추가, 날짜·시간·구장 변경. base/auto에 두고 운영진이 앱에서 '반영하기'를 눌러야 한다(투표 기간이 함께 바뀌어서다)
const crypto = require('crypto');
const { env, equal, readDocs, readDoc, writeDocs, patchDoc, claimDoc, whoIs } = require('./_lib');
const { SK, readRows, writeRows, mergeRows, norm, same, pair, shift, planOurs, planSay } = require('./_boxscore');
const Go = require('./_gameone'), N = require('./_notify');

const US = Go.US, KEEP = 40, line = x => SK.map(k => ['a', 'b'].includes(k) ? norm(x[k]) : String(x[k] ?? '').replace(/[\t\n]/g, ' ')).join('\t'), ours = x => same(x.a, US) || same(x.b, US), json = (s, z) => { try { return JSON.parse(s) || z; } catch { return z; } };
const score = b => `${b.teams[0].name} ${b.teams[0].r}:${b.teams[1].r} ${b.teams[1].name}`;
const say2 = e => /Abort|Timeout/.test(e.name) ? '게임원 응답이 너무 늦어요' : e.code ? '게임원에 연결하지 못했어요 (' + e.code + ')' : e.message;

// 한 바퀴 읽고, 무엇을 저장할지 정한다. dry면 저장하지 않는다
async function run({ now, host, days, dry, get, pause }) {
  const today = N.kst(now), docs = {}, seen = {}, need = async ds => Object.assign({}, ...await Promise.all(ds.map(d => seen[d] ||= readDocs('box', 'd', d))));
  const [sc, au, pe, gs] = await Promise.all([readDoc('base/sched'), readDoc('base/auto'), readDoc('base/peers'), readDocs('games')]), old = readRows(sc?.rows);
  // 일정표에는 결과가 있는데 박스스코어가 비어 있는 가장 오래된 날(다섯 달 안). 기록이 늦게 올라오거나 빠진 경기를 채울 때 쓴다
  const past = old.filter(x => x.as !== '' && !/^(몰수|기권)/.test(x.st) && x.d >= shift(today, -Go.FILL) && x.d < shift(today, -(days || Go.DAYS))), kept = Object.values(await need([...new Set(past.map(x => x.d))]));
  const gap = past.filter(x => !kept.some(b => b.d === x.d && pair(x, b.teams[0].name, b.teams[1].name))).map(x => x.d).sort()[0] || '', r = await Go.collect({ today, host, days, gap, get, pause, need });
  const had = new Set(old.map(line)), G = Object.entries(gs).map(([id, g]) => ({ id, ...g })).filter(g => !g.ex);
  // 플레이오프는 정규 순위에 섞이지 않게 부문 이름에 표시하고, 앞으로 치를 경기만 일정에 넣는다(치른 경기는 박스스코어로 센다)
  const play = r.play.map(x => ({ ...x, div: x.div + ' 플레이오프' })).filter(x => x.as === '' && x.d >= today || old.some(y => y.d === x.d && y.div === x.div && pair(y, x.a, x.b))), all = [...r.rows, ...play];
  const wait = planOurs(all.filter(x => x.as === '' && x.d >= today && !had.has(line(x))), all, { us: US, G, today, skip: () => false }), keyOf = (d, opp) => d + '|' + norm(opp), hold = new Set(wait.map(p => keyOf(p.g.d, p.g.opp))), held = x => x.as === '' && ours(x) && hold.has(keyOf(x.d, same(x.a, US) ? x.b : x.a));
  // 팀 이름의 대소문자만 다른 줄은 그대로 둔다
  const add = all.filter(x => !held(x) && !had.has(line(x))), rows = writeRows(mergeRows(old, add, all)), fresh = add.length;
  if (rows !== writeRows(old)) docs['base/sched'] = { at: today, rows }; else if (sc) docs['base/sched'] = { ...sc, at: today };
  // 우리 경기 결과: 앱의 경기 목록에 있는데 점수가 비었거나 게임원과 다르면 맞춘다
  const results = [];
  for (const x of [...r.rows, ...r.play]) {
    if (!ours(x) || x.as === '' || x.bs === '' || x.d < shift(today, -(days || Go.DAYS)) || x.d > today) continue; const i = same(x.a, US), us = +(i ? x.as : x.bs), them = +(i ? x.bs : x.as), opp = i ? x.b : x.a, g = G.find(y => y.d === x.d && same(y.opp, opp) && (y.t === x.t || G.filter(z => z.d === x.d && same(z.opp, opp)).length < 2));
    if (!g || g.us !== '' && g.us != null && +g.us === us && +g.them === them) continue; const { id, ...o } = g; docs['games/' + id] = { ...o, us, them, place: o.place || x.place || '' }; results.push(`${opp}전 ${us}:${them}`);
  }
  // 같은 조 명단: 새 시즌이나 새 부문이면 더하고, 새로 들어온 팀도 더한다
  const peers = json(pe?.json, []), before = JSON.stringify(peers);
  for (const p of r.peers) { const q = peers.find(x => x.season === p.season && x.league === p.league && x.div.split(', ').includes(p.div)); if (!q) peers.push({ ...p, teams: [...p.teams].sort((a, b) => a.localeCompare(b, 'ko')) }); else p.teams.forEach(t => q.teams.some(z => same(z, t)) || q.teams.push(t)); }
  if (JSON.stringify(peers) !== before) docs['base/peers'] = { json: JSON.stringify(peers), at: today };
  const put = r.box.filter(b => b.k !== 'same'); put.forEach(b => docs['box/' + b.id] = b.doc);
  const mine = b => b.doc.teams.some(t => same(t.name, US)), log = [...put.map(b => ({ at: today, k: b.k, d: b.doc.d, t: score(b.doc), us: mine(b), diff: b.diff.slice(0, 12), more: Math.max(0, b.diff.length - 12) })), ...json(au?.log, [])].slice(0, KEEP), lines = wait.map(planSay);
  const sum = { rows: r.rows.length, fresh, box: r.box.length, add: put.filter(b => b.k === 'new').length, fix: put.filter(b => b.k === 'fix').length, left: r.left, skip: r.skip, results, ms: r.log.ms, pages: r.log.pages, bad: r.log.bad };
  // 화면 모양이 바뀌면 한 경기도 못 읽게 된다. 일정은 저장하되 실패로 알린다
  const err = !r.box.length && r.skip.length > 1 && r.skip.every(x => /표를 찾지/.test(x.why)) ? '박스스코어를 한 경기도 읽지 못했어요. 게임원 화면이 바뀐 것 같아요' : '';
  docs['base/auto'] = { at: today, ok: today, err, rows: wait.length ? writeRows(all.filter(ours)) : '', wait: lines.join('\n'), log: JSON.stringify(log), sum: JSON.stringify(sum) };
  if (!dry) await writeDocs(docs);
  const was = (au?.wait || '').split('\n'); return { sum, lines, news: lines.filter(x => !was.includes(x)), fixed: put.filter(b => b.k === 'fix' && mine(b)), err, put, docs, box: r.box, old };
}

// 감독에게 아침 8시에 알린다(이 작업은 6시대에 돌아서 바로 보내면 너무 이르다). 예약 알림으로 넣어 두면 notify.js가 보낸다
async function tell(now, t, b) {
  const T = N.kst(now), ids = [...new Set(Object.values(await readDocs('members')).filter(m => m.ok === true && m.role === 'head' && m.p).map(m => m.p))]; if (!ids.length) return;
  await writeDocs({ ['plans/go-' + T + '-' + crypto.randomBytes(3).toString('hex')]: { src: '', t: t.slice(0, N.TMAX), b: b.slice(0, N.BMAX), ids, d: T, h: 8, by: 'gameone', at: now } });
}

module.exports = async (req, res) => {
  const say = (code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); };
  const now = module.exports.now(), today = N.kst(now), k = new Date(now + 9 * 36e5), hour = k.getUTCHours(), auto = req.method === 'GET', host = req.headers['x-forwarded-host'] || req.headers.host || '', opt = module.exports.test || {};
  try {
    if (auto) {
      // CRON_SECRET이 없어도 된다. 누가 이 주소를 눌러도 월·수 아침 6~7시대에, 하루 한 번만 움직인다
      const key = env('CRON_SECRET'); if (key && !equal(req.headers.authorization || '', 'Bearer ' + key)) return say(401, { ok: false });
      if (![1, 3].includes(k.getUTCDay()) || ![6, 7].includes(hour) || !await claimDoc('jobs/go-' + today, { at: now })) return say(200, { ok: true, wait: true });
    } else {
      if (req.method !== 'POST') return say(405, { ok: false }); const me = await whoIs(req); if (!me?.ok || !['head', 'money'].includes(me.role)) return say(403, { ok: false, err: '운영진만 할 수 있어요' });
      if (!await claimDoc(`jobs/go-${today}-${Math.floor(now / 3e5)}`, { at: now, by: me.uid })) return say(429, { ok: false, err: '방금 확인했어요. 5분 뒤에 다시 눌러 주세요' });
    }
  } catch (e) { console.error('schedule', e.message); return say(500, { ok: false, err: e.message }); }
  try {
    const r = await run({ now, host, ...opt });
    if (auto && r.news.length) await tell(now, '게임원 일정이 바뀌었어요', r.news.slice(0, 4).join('\n') + '\n앱에서 확인하고 반영해 주세요.').catch(e => console.error('알림', e.message));
    if (auto && r.fixed.length) await tell(now, '게임원에서 우리 기록이 고쳐졌어요', r.fixed.map(b => `${score(b.doc)}: ${b.diff.slice(0, 3).join(' / ')}`).join('\n')).catch(e => console.error('알림', e.message));
    if (auto && r.err) await tell(now, '게임원 기록을 읽지 못했어요', r.err).catch(() => {});
    say(200, { ok: !r.err, err: r.err, ...r.sum, wait: r.lines });
  } catch (e) {
    const err = say2(e); console.error('schedule', err); try { await patchDoc('base/auto', { at: today, err }); if (auto) await tell(now, '게임원 기록을 읽지 못했어요', err + '\n수요일이나 다음 월요일에 다시 해 봐요. 급하면 앱에서 지금 확인을 눌러 주세요.'); } catch {}
    say(auto ? 200 : 502, { ok: false, err });
  }
};
Object.assign(module.exports, { run, now: () => Date.now() });
