// 휴대폰 캘린더가 구독하는 일정 주소. https://…/rubberducks.ics (vercel.json의 rewrites)
// 캘린더 앱이 가끔 이 주소를 다시 읽으므로, 앱에서 경기 날짜나 시간을 바꾸면 캘린더도 따라간다.
// 로그인 없이도 볼 수 있는 경기 정보만 담는다(firestore.rules에서 games는 누구나 읽는다). 모임 투표나 팀원 이름은 넣지 않는다.
const { readDocs, site } = require('./_lib'), N = require('./_notify');

const HOURS = 2; // 게임원 시간표가 두 시간 간격이라 끝나는 시간은 두 시간 뒤로 넣는다
const esc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// 한 줄은 75바이트까지. 한글 중간에서 끊기지 않게 나눈다
function fold(l) { const out = []; let b = '', n = 0; for (const c of l) { const k = Buffer.byteLength(c); if (n + k > (out.length ? 74 : 75)) { out.push(b); b = ''; n = 0; } b += c; n += k; } out.push(b); return out.join('\r\n '); }
const two = n => String(n).padStart(2, '0'), day = d => d.replace(/-/g, '');
const later = (d, t, h) => { const x = new Date(`${d}T${t}:00Z`); x.setUTCHours(x.getUTCHours() + h); return `${x.getUTCFullYear()}${two(x.getUTCMonth() + 1)}${two(x.getUTCDate())}T${two(x.getUTCHours())}${two(x.getUTCMinutes())}00`; };

// 경기 목록 → 캘린더 글. 지난 한 해와 앞으로의 경기만 담는다
function ics(games, now, url) {
  const T = N.kst(now), from = N.plus(T, -365), stamp = new Date(now).toISOString().replace(/[-:]|\.\d+/g, '');
  const ev = Object.entries(games).filter(([, g]) => !g.ex && g.opp && /^\d{4}-\d\d-\d\d$/.test(g.d || '') && g.d >= from).sort(([, a], [, b]) => (a.d + (a.t || '')).localeCompare(b.d + (b.t || ''))).flatMap(([id, g]) => {
    const ok = /^\d\d:\d\d$/.test(g.t || ''), done = g.us != null && g.us !== '', w = N.win(g, T), memo = [g.league, done ? `결과 ${g.us}:${g.them} ${+g.us > +g.them ? '승' : +g.us < +g.them ? '패' : '무'}` : g.d >= T && `참석 투표 ${N.md(w.a)}${w.a === w.z ? '' : ` ~ ${N.md(w.z)}`}`, url + '/'].filter(Boolean).join('\n');
    return ['BEGIN:VEVENT', `UID:${id.replace(/[^\w-]/g, '')}@team-rubberducks`, `DTSTAMP:${stamp}`, ...(ok ? [`DTSTART;TZID=Asia/Seoul:${day(g.d)}T${g.t.replace(':', '')}00`, `DTEND;TZID=Asia/Seoul:${later(g.d, g.t, HOURS)}`] : [`DTSTART;VALUE=DATE:${day(g.d)}`, `DTEND;VALUE=DATE:${day(N.plus(g.d, 1))}`]), `SUMMARY:${esc(`러버덕스 vs ${g.opp}${done ? ` (${g.us}:${g.them})` : ''}`)}`, ...(g.place ? [`LOCATION:${esc(g.place)}`] : []), `DESCRIPTION:${esc(memo)}`, `URL:${url}/`, 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RubberDucks//Schedule//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:러버덕스', 'X-WR-TIMEZONE:Asia/Seoul', 'X-WR-CALDESC:러버덕스 경기 일정', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H',
    'BEGIN:VTIMEZONE', 'TZID:Asia/Seoul', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0900', 'TZOFFSETTO:+0900', 'TZNAME:KST', 'END:STANDARD', 'END:VTIMEZONE', ...ev, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}

module.exports = async (req, res) => {
  const end = (code, type, b, cache) => { res.statusCode = code; res.setHeader('Content-Type', type); res.setHeader('Cache-Control', cache); res.end(req.method === 'HEAD' ? '' : b); };
  if (!['GET', 'HEAD'].includes(req.method)) return end(405, 'text/plain; charset=utf-8', '', 'no-store');
  try {
    const b = ics(await readDocs('games'), module.exports.now(), site(req)); res.setHeader('Content-Disposition', 'inline; filename="rubberducks.ics"');
    // 여러 사람의 캘린더가 한꺼번에 읽어도 저장소는 10분에 한 번만 읽는다
    end(200, 'text/calendar; charset=utf-8', b, 'public, max-age=300, s-maxage=600');
  } catch (e) { console.error('cal', e.message); end(503, 'text/plain; charset=utf-8', '잠시 뒤에 다시 읽어 주세요', 'no-store'); }
};
Object.assign(module.exports, { ics, now: () => Date.now() });
