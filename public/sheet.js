// 한 장 일정표: 다가오는 일정을 단톡방에 올릴 이미지 한 장으로 그린다. 저장이나 계산은 하지 않고 받은 대로 그리기만 한다.
// draw({ title, sub, today, rows: [{ d, t, name, info, vote, poll }] }) → PNG Blob
(function (root) {
  const W = 1080, M = 64, INK = '#111', SUB = '#5d5f5a', GRAY = '#d2d2ce', LINE = '#d5d6d1', KO = '"Pretendard Variable",Pretendard,"Noto Sans KR",sans-serif', NUM = 'Graduate,' + KO;
  const md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`, dow = d => '일월화수목금토'[new Date(d + 'T00:00').getDay()];
  let logo;
  // 크기가 적히지 않은 그림은 브라우저에 따라 안 그려져서 크기를 적어 준다
  const getLogo = () => logo ||= fetch('/rubberducks.svg').then(r => r.text()).then(t => new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(new Blob([t.replace('<svg ', '<svg width="1239" height="192" ')], { type: 'image/svg+xml' })); i.onload = () => ok(i); i.onerror = no; i.src = u; })).catch(() => { logo = null; return null; });
  // 글꼴은 쓰는 글자만 나눠 받으므로 그릴 글자를 알려 주고 기다린다. 못 받으면 휴대폰 글꼴로 그린다
  const getFonts = text => Promise.race([Promise.all([500, 700, 800].map(w => document.fonts.load(`${w} 40px "Pretendard Variable"`, text)).concat(document.fonts.load('400 40px Graduate', '0123456789/:'))).catch(() => {}), new Promise(f => setTimeout(f, 4000))]);

  async function draw({ title, sub, today, rows }) {
    const [img] = await Promise.all([getLogo(), getFonts([title, sub, '다음 경기 월 투표는 가 있는 주 ~수요일에 앱에서 기준 일요일', ...rows.flatMap(r => [r.name, r.info, r.vote])].join(' '))]);
    const cv = document.createElement('canvas'), x = cv.getContext('2d'), font = (w, s, f = KO) => x.font = `${w} ${s}px ${f}`;
    const put = (s, px, py, { w = 500, s: size = 28, c = INK, max, a = 'left', f } = {}) => { let z = size; font(w, z, f); while (max && z > size * .7 && x.measureText(s).width > max) font(w, --z, f); let t = s; if (max) while (t.length > 1 && x.measureText(t).width > max) t = t.slice(0, -2) + '…'; x.fillStyle = c; x.textAlign = a; x.textBaseline = 'alphabetic'; x.fillText(t, px, py); return x.measureText(t).width; };
    const first = rows.find(r => !r.poll), rest = rows.filter(r => r !== first), cols = rest.length > 10 ? 2 : 1, CW = (W - M * 2 - (cols - 1) * 40) / cols, RH = 104, ms = [...new Set(rest.map(r => r.d.slice(0, 7)))], many = new Set(rows.map(r => r.d.slice(0, 4))).size > 1;
    const rowsH = ms.reduce((a, m) => a + 84 + Math.ceil(rest.filter(r => r.d.startsWith(m)).length / cols) * RH, 0), H = 146 + 26 + 170 + (first ? 256 : 0) + rowsH + (ms.length ? 24 : 0) + 126;
    cv.width = W; cv.height = H; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    // 위: 유니폼 회색 바탕과 로고, 검-백-검 테이핑
    x.fillStyle = GRAY; x.fillRect(0, 0, W, 146); if (img) x.drawImage(img, M, 39, 439, 68); else put('RUBBER DUCKS', M, 92, { w: 800, s: 52 });
    put(`${md(today)} 기준`, W - M, 86, { s: 28, w: 700, a: 'right' }); x.fillStyle = '#000'; x.fillRect(0, 146, W, 12); x.fillRect(0, 164, W, 8);
    let y = 172; put(title, M, y + 78, { w: 800, s: 58, max: W - M * 2 }); put(sub, M, y + 128, { s: 30, c: SUB, max: W - M * 2 }); y += 170;
    if (first) {
      // 다음 경기: 앱의 경기 표와 같은 모양
      const h = 216, L = 292; x.save(); x.beginPath(); x.roundRect ? x.roundRect(M, y, W - M * 2, h, 14) : x.rect(M, y, W - M * 2, h); x.clip(); x.fillStyle = '#000'; x.fillRect(M, y, W - M * 2, h); x.fillStyle = GRAY; x.fillRect(M, y, L, h); x.fillStyle = '#fff'; x.fillRect(M + L + 6, y, 6, h); x.restore();
      font(400, 84, NUM); x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 16; x.strokeText(md(first.d), M + L / 2, y + 118); x.strokeStyle = x.fillStyle = '#000'; x.lineWidth = 3; x.strokeText(md(first.d), M + L / 2, y + 118); x.fillText(md(first.d), M + L / 2, y + 118);
      put(`${dow(first.d)}요일 ${first.t}`.trim(), M + L / 2, y + 174, { w: 800, s: 32, a: 'center' });
      const X = M + L + 46, mx = W - M - X - 30; put('다음 경기', X, y + 52, { w: 700, s: 26, c: '#c9cac5' }); put(first.name, X, y + 110, { w: 800, s: 52, c: '#fff', max: mx }); put(first.info, X, y + 152, { s: 28, c: '#c9cac5', max: mx }); if (first.vote) put(first.vote, X, y + 192, { w: 700, s: 28, c: '#fff', max: mx }); y += h + 40;
    }
    for (const m of ms) {
      put(`${many ? m.slice(0, 4) + '년 ' : ''}${+m.slice(5)}월`, M, y + 50, { w: 800, s: 36 }); x.fillStyle = '#000'; x.fillRect(M, y + 68, W - M * 2, 4); y += 72; const a = rest.filter(r => r.d.startsWith(m));
      a.forEach((r, i) => {
        const X = M + (i % cols) * (CW + 40), Y = y + Math.floor(i / cols) * RH, tx = X + 142, v = cols === 1 && r.vote ? 290 : 0;
        put(md(r.d), X, Y + 53, { w: 400, s: 42, f: NUM }); put(`${dow(r.d)} ${r.t}`.trim(), X, Y + 86, { w: 700, s: 25, c: SUB });
        put(r.name, tx, Y + 51, { w: 800, s: 36, max: CW - 142 - v }); put(r.info, tx, Y + 86, { s: 25, c: SUB, max: CW - 142 - v }); if (v) put(r.vote, X + CW, Y + 51, { s: 25, c: SUB, a: 'right', max: v - 20 });
        x.fillStyle = LINE; x.fillRect(X, Y + RH - 1, CW, 1);
      });
      y += Math.ceil(a.length / cols) * RH + 12;
    }
    y = H - 126; x.fillStyle = '#f0f0ee'; x.fillRect(0, y, W, 126); put('투표는 경기가 있는 주 월요일부터 수요일까지 앱에서 받아요', M, y + 54, { w: 700, s: 28, max: W - M * 2 }); put(location.host, M, y + 94, { s: 26, c: SUB });
    return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('그림을 만들지 못했어요')), 'image/png'));
  }
  root.Sheet = { draw };
})(window);
