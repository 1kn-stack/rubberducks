// 잠깐 쓰는 시험: 본 기능을 저장하지 않고 돌려 보고 앱에 있는 기록과 견준다. 선수 이름은 가린다. 시험이 끝나면 지운다.
const S = require('./schedule'), { claimDoc, readText, patchDoc } = require('./_lib'), { hash, readRows, SK } = require('./_boxscore');
module.exports = async (req, res) => {
  const say = (c, o) => { res.statusCode = c; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex'); res.end(typeof o === 'string' ? o : JSON.stringify(o, null, 1)); };
  const q = new URL(req.url, 'https://x').searchParams, days = Math.min(150, +q.get('days') || 31); if (q.get('k') === 'out') return say(200, await readText('jobs/probe-out', 't') || '비어 있음'); if (q.get('k') !== 'dry' || Date.now() > Date.parse('2027-01-03T00:00:00+09:00')) return say(404, '없음');
  try {
    if (!await claimDoc(`jobs/probe-${Math.floor(Date.now() / 6e4)}`, { at: Date.now() })) return say(429, '잠시 뒤에 다시');
    const r = await S.run({ now: Date.now(), host: req.headers['x-forwarded-host'] || req.headers.host, days, dry: true }), names = new Set(), docs = [...r.box.map(b => b.doc)];
    docs.forEach(d => d.teams.forEach(t => [t.bat, t.pit].forEach(s => s.split('\n').forEach(l => names.add(l.split(',')[0]))))); const mask = s => [...names].filter(Boolean).sort((a, b) => b.length - a.length).reduce((x, n) => x.split(n).join('#' + hash(n)), s);
    const was = new Map(r.old.map(x => [x.d + x.t + x.a + x.b, SK.map(k => x[k]).join('|')])), now = readRows(r.docs['base/sched'].rows), ch = now.filter(x => was.get(x.d + x.t + x.a + x.b) !== SK.map(k => x[k]).join('|')).map(x => [was.get(x.d + x.t + x.a + x.b) || '-', SK.map(k => x[k]).join('|')]);
    const o = { sum: r.sum, wait: r.lines, write: Object.keys(r.docs), rowsBefore: r.old.length, rowsAfter: now.length, rowChanges: ch.slice(0, 30), box: r.box.map(b => `${b.k} ${b.id} ${b.doc.teams.map(t => t.name + ' ' + t.r).join(':')}${b.warn.length ? ' ! ' + mask(b.warn.join('; ')) : ''}${b.diff.length ? '\n    ' + mask(b.diff.join('\n    ')) : ''}`), pit1220: r.box.filter(b => b.doc.d === '2026-12-20').map(b => b.doc.teams.map(t => t.name + ' ' + t.pit.split('\n').map(l => l.split(',').map((c, i) => i ? c : '#' + hash(c)).join(',')).join(' / '))) }; await patchDoc('jobs/probe-out', { t: JSON.stringify(o, null, 1) }); say(200, o);
  } catch (e) { await patchDoc('jobs/probe-out', { t: 'err ' + e.message + e.stack }).catch(() => {}); say(200, { err: e.code || e.name, msg: e.message, at: String(e.stack).split('\n').slice(1, 4) }); }
};
