// 컴퓨터의 수집 코드(gameone_boxscore.py)가 보낸 기록을 받아 저장한다. 사람이 앱에서 파일을 고르는 것과 같은 일을 한다.
//   IMPORT_KEY   아무 긴 글자(16자 이상). 컴퓨터의 앱연결.txt 둘째 줄과 같아야 한다. 비어 있으면 아무것도 받지 않는다
// 다른 팀 경기 결과와 박스스코어는 바로 저장하고, 우리 경기는 앱에서 '반영하기'를 눌러야 경기 목록이 바뀐다.
const { env, equal, writeDocs, readText } = require('./_lib');
const { fromFile, readRows, writeRows, mergeRows, same } = require('./_boxscore');

const US = 'RubberDucks', MAX = 40;
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let b = typeof req.body === 'string' ? req.body : ''; if (!b) for await (const c of req) { b += c; if (b.length > 4e6) throw new Error('너무 큼'); }
  return JSON.parse(b);
}

module.exports = async (req, res) => {
  const say = (code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); };
  const key = env('IMPORT_KEY');
  if (req.method !== 'POST') return say(405, { ok: false });
  if (key.length < 16 || !equal(req.headers.authorization || '', 'Bearer ' + key)) return say(401, { ok: false });
  let j; try { j = await body(req); } catch { return say(400, { ok: false, err: '읽을 수 없는 내용' }); }
  if (j?.v !== 1 || !Array.isArray(j.box) || j.box.length > MAX || !/^\d{4}-\d\d-\d\d$/.test(j.made)) return say(400, { ok: false, err: '모양이 다름' });
  try {
    const docs = {}; let box = 0;
    for (const b of j.box) { const x = fromFile(b); if (x) { docs['box/' + x.id] = x.doc; box++; } }
    if (Array.isArray(j.peers) && j.peers.length) docs['base/peers'] = { json: JSON.stringify(j.peers), at: j.made };
    if (Array.isArray(j.sched) && j.sched.length) {
      const rows = readRows(j.sched.map(r => r.map(x => String(x ?? '').replace(/[\t\n]/g, ' ')).join('\t')).join('\n')), ours = x => same(x.a, US) || same(x.b, US);
      docs['base/sched'] = { at: j.made, rows: writeRows(mergeRows(readRows(await readText('base/sched', 'rows')), rows.filter(x => !ours(x)), rows)) };
      docs['base/auto'] = { at: j.made, ok: j.made, err: '', rows: writeRows(rows.filter(ours)) };
    }
    await writeDocs(docs); say(200, { ok: true, box });
  } catch (e) { say(500, { ok: false, err: e.message }); }
};
