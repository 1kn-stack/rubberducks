// 잠깐 쓰는 시험: 이 서버에서 게임원이 열리는지, 화면이 어떤 모양인지만 본다. 아무것도 저장하지 않고 이름은 모두 가린다. 시험이 끝나면 지운다.
const S = require('./schedule'), { site, claimDoc } = require('./_lib'), { parseSchedule } = require('./_boxscore');
const PATHS = {
  sched: '/league/schedule/content/all?lig_idx=733&club_idx=36022',
  sched2: '/league/schedule/content/all?lig_idx=725&club_idx=36022',
  box: '/league/schedule/content/boxscore?game_idx=1726853&lig_idx=733'
};
const hide = s => s.replace(/[가-힣]/g, '가');
module.exports = async (req, res) => {
  const say = (c, o) => { res.statusCode = c; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex'); res.end(typeof o === 'string' ? o : JSON.stringify(o, null, 1)); };
  const q = new URL(req.url, 'https://x').searchParams, k = q.get('k'), extra = ['season', 'year', 'group_code', 'part_code', 'page', 'game_idx', 'club_idx', 'lig_idx'].filter(x => /^\d{1,8}$/.test(q.get(x) || '')).map(x => `&${x}=${q.get(x)}`).join(''), path = PATHS[k] && (() => { const u = new URL(PATHS[k] + extra, 'https://x'), o = Object.fromEntries(u.searchParams); return u.pathname + '?' + new URLSearchParams(o); })(); if (!path || Date.now() > Date.parse('2027-01-03T00:00:00+09:00')) return say(404, '없음');
  try {
    if (!await claimDoc(`jobs/probe-${k}-${Math.floor(Date.now() / 2e4)}`, { at: Date.now() })) return say(429, '잠시 뒤에 다시');
    const o = 'https://gameone.kr', get = u => S.open(o + u, { 'User-Agent': `RubberDucksSchedule/1.0 (+${site(req)})` }), t0 = Date.now();
    const r0 = await get('/robots.txt'), ok = S.allowed(r0.status === 200 ? r0.text : '', path); if (!ok) return say(200, { robots: r0.status, ok });
    await new Promise(f => setTimeout(f, 1500));
    const r = await get(path), h = r.text.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/\s+/g, ' ');
    const head = { robots: r0.status, ok, status: r.status, ms: Date.now() - t0, bytes: r.text.length, games: k === 'box' ? undefined : parseSchedule(S.lines(r.text).join('\n'), '2027-01-02').length };
    const links = [...new Set((r.text.match(/["'(][^"'()]*(?:game_idx|boxscore|page=)[^"'()]*["')]|(?:onclick|href)="[^"]*\d{6,}[^"]*"/gi) || []).map(hide))].slice(0, 12), forms = (h.match(/<select[\s\S]*?<\/select>|<input[^>]*>|<form[^>]*>/gi) || []).join('\n').slice(0, 5000);
    const a = +(q.get('a') || 0), body = h.slice(Math.max(0, h.search(q.get('from') === 't' ? /<table/i : /<body/i)));
    say(200, JSON.stringify(head) + '\n\n' + links.join('\n') + '\n\n' + forms + '\n\n' + hide(body).slice(a, a + 12000));
  } catch (e) { say(200, { err: e.code || e.name, msg: e.message }); }
};
