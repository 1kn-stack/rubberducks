// 유니폼 신청: 단톡 양식 만들기, 답장 읽기, 업체 전달 줄 만들기
(function (root) {
  const OX = ['O', 'X'], FEE = 4000;
  // 업체 양식 순서 그대로. n = 신청 양식의 번호
  const FIELDS = [
    { k: 'name', t: '이름', n: 1 }, { k: 'no', t: '배번', n: 2 }, { k: 'kg', t: '몸무게', n: 3 }, { k: 'cm', t: '키', n: 3 },
    { k: 'top', t: '상의 사이즈', n: 4 }, { k: 'bot', t: '하의 사이즈', n: 6 }, { k: 'fit', t: '바지핏', n: 7, o: ['슬림', '일반', '헐렁', '부츠컷'] }, { k: 'style', t: '바지 스타일', n: 8, o: ['일반', '농군'] },
    { k: 'cap', t: '모자 사이즈', n: 11 }, { k: 'back', t: '모자 뒤', n: 12, o: ['찍찍이', '밴드', '똑딱이'] }, { k: 'brim', t: '모자 챙', n: 13, o: ['일반', '일자'] }, { k: 'quilt', t: '바지 누빔', n: 9 },
    { k: 'hook', t: '스파이크 고리', n: 10, o: OX }, { k: 'capno', t: '모자 뒤 배번', n: 14, o: OX }, { k: 'logo', t: '헬멧 로고', n: 15, o: OX }, { k: 'arm', t: '겨드랑이 트임', n: 5, o: OX }
  ];
  const LABEL = [['name', /^(이름|성명)/], ['no', /^(배번|등번호)/], ['body', /^(키|몸무게|체중|신장)/], ['top', /^상의/], ['arm', /^(겨드랑이|겨트)/], ['bot', /^(하의|바지\s*사이즈)/], ['fit', /^(바지\s*)?핏/], ['style', /^(바지\s*)?스타일/], ['quilt', /^(바지\s*)?누빔/], ['hook', /^스파이크/], ['capno', /^(모자\s*)?뒤에?\s*배번/], ['back', /^(모자\s*)?뒤/], ['brim', /^(모자\s*)?챙/], ['cap', /^모자/], ['logo', /^(헬멧|핼멧|헬맷)/]];
  const BYN = { 1: 'name', 2: 'no', 3: 'body', 4: 'top', 5: 'arm', 6: 'bot', 7: 'fit', 8: 'style', 9: 'quilt', 10: 'hook', 11: 'cap', 12: 'back', 13: 'brim', 14: 'capno', 15: 'logo' };

  const template = used => `[러버덕스 유니폼 신청]
환영합니다! 유니폼 제작에 필요한 내용이에요.
이 글을 복사해서 빈칸을 채우고, 고르는 항목은 하나만 남겨서 보내주세요.

■ 기본
1. 이름:
2. 배번: 1지망      / 2지망
(사용 중: ${used.join(', ')})
3. 키 / 몸무게:      cm /      kg

■ 상의
4. 상의 사이즈:
5. 겨드랑이 트임: O / X

■ 바지
6. 하의 사이즈:
7. 핏: 슬림 / 일반 / 헐렁 / 부츠컷
8. 스타일: 일반 / 농군(무릎 아래 길이, 양말이 보임)
9. 누빔: 없음 / 있음 → 위치:
(예: 오른쪽 허벅지, 왼쪽 무릎)
10. 스파이크 고리: O / X

■ 모자
11. 모자 사이즈:
12. 뒤 조절: 찍찍이 / 밴드 / 똑딱이
13. 챙: 일반 / 일자
14. 뒤에 배번 넣기: O / X

■ 헬멧
15. 헬멧 로고: O / X (O는 ${FEE.toLocaleString('ko-KR')}원 추가)

잘 모르는 항목은 비워두고 물어봐 주세요!`;

  // 여러 보기 중 하나만 남았을 때만 답으로 본다. 안 지우고 보냈으면 빈칸으로 둔다.
  function pick(v, o) {
    v = v.replace(/\([^)]*\)?/g, ' ').trim(); if (!v) return '';
    if (o === OX) {
      const a = v.split(/[\/,\s]+/).filter(Boolean).map(x => /^([oOㅇ○⭕0]|네|예|넵|유|있|넣|추가|신청|원|할|yes)/i.test(x) ? 'O' : /^([xXㄴ×❌]|아니|무|없|안|노|no)/i.test(x) ? 'X' : '').filter(Boolean);
      return new Set(a).size === 1 ? a[0] : '';
    }
    v = v.replace(/벨크로/g, '찍찍이').replace(/밴딩/g, '밴드').replace(/스냅/g, '똑딱이');
    const h = o.filter(x => v.includes(x)); return h.length === 1 ? h[0] : '';
  }
  function quilt(v) {
    v = v.replace(/\(\s*예\s*[:：][^)]*\)?/g, '').replace(/[()]/g, ' ').trim(); const m = v.match(/위치\s*[:：]?\s*(.*)$/), at = (m ? m[1] : '').replace(/^[\/→>\-\s]+/, '').trim();
    if (at) return at; const r = v.replace(/→|->|위치\s*[:：]?/g, ' ').replace(/\s+/g, ' ').trim();
    if (/없/.test(r) && /있/.test(r)) return ''; if (/^(없|x|안|무|ㄴ)/i.test(r)) return '없음'; if (/^(있음?|o|유|네|예)$/i.test(r)) return '있음'; return r.replace(/^있음\s*/, '');
  }
  function put(a, k, v, label) {
    v = v.trim(); if (/^(모름|몰라|모르|잘\s*모|미정|\?+$|-+$)/.test(v)) v = '';
    if (k === 'no') { const x = v.match(/1\s*지망\D*?(\d{1,3})(?!\s*지망)/), y = v.match(/2\s*지망\D*?(\d{1,3})/), z = v.replace(/[12]\s*지망/g, ' ').match(/\d{1,3}/g) || []; a.no1 = x ? x[1] : z[0] && !y ? z[0] : ''; a.no2 = y ? y[1] : z[1] || ''; }
    else if (k === 'body') {
      const cm = v.match(/([\d.]+)\s*(cm|센)/i), kg = v.match(/([\d.]+)\s*(kg|킬|키로)/i), n = (v.match(/\d+(\.\d+)?/g) || []).map(Number).sort((p, q) => q - p), one = n.length === 1 && !cm && !kg, tall = /몸무게|체중/.test(label) ? /키|신장/.test(label) ? n[0] >= 130 : false : true;
      const c = cm ? cm[1] : n.length > 1 ? n[0] : one && tall ? n[0] : '', w = kg ? kg[1] : n.length > 1 ? n[1] : one && !tall ? n[0] : '';
      if (c) a.cm = String(c); if (w) a.kg = String(w);
    }
    else if (k === 'quilt') a.quilt = quilt(v);
    else { const f = FIELDS.find(x => x.k === k); a[k] = f.o ? pick(v, f.o) : v.replace(/\s+/g, ' '); }
  }
  function parseOrders(text) {
    const lines = String(text).replace(/\u00a0/g, ' ').replace(/\r/g, '').split('\n').map(l => l.trim().replace(/^\[[^\]]+\]\s*\[(오전|오후)?\s*\d+:\d+\]\s*/, '')), out = []; let cur = null, last = '';
    for (const l of lines) {
      const c = l.split('/').map(x => x.trim());
      if (c.length >= 15 && !/^이름$/.test(c[0])) { // 업체 양식 한 줄: 이름 / 배번 / 몸무게 / 키 / ...
        const a = {}; FIELDS.forEach((f, i) => { const v = c[i] || ''; if (f.k === 'no') { a.no1 = (v.match(/\d+/) || [''])[0]; a.no2 = ''; } else if (f.k === 'kg' || f.k === 'cm') a[f.k] = (v.match(/[\d.]+/) || [''])[0]; else if (f.k === 'quilt') a.quilt = quilt(v); else a[f.k] = f.o ? pick(v, f.o) : v; }); out.push(a); cur = null; continue;
      }
      const m = l.match(/^(?:(\d{1,2})\s*[.)]\s*)?(.*)$/), body = m[2]; if (!body || /^[\[■]/.test(body)) continue;
      if (/^\(\s*(예|사용)/.test(body)) continue;
      let k = (LABEL.find(([, r]) => r.test(body)) || [])[0], v = '';
      const i = body.search(/[:：]/);
      if (k && i >= 0) v = body.slice(i + 1); else if (m[1] && BYN[m[1]]) { k = BYN[m[1]]; v = i >= 0 ? body.slice(i + 1) : body; } else if (last === 'quilt' && cur && (cur.quilt === '있음' || !cur.quilt) && !k) { cur.quilt = quilt(body) || cur.quilt; continue; } else continue;
      if (k === 'name') { cur = {}; out.push(cur); } if (!cur) continue;
      put(cur, k, v, i >= 0 ? body.slice(0, i) : '키 / 몸무게'); last = k;
    }
    return out.filter(a => a.name || a.no1);
  }
  const missing = a => FIELDS.filter(f => !a[f.k]).map(f => f.t).concat(a.quilt === '있음' ? ['누빔 위치'] : []);
  const cell = (a, f) => { const v = String(a[f.k] || '').replace(/\s*[\/\n\t]\s*/g, ', ').trim(); return v && (f.k === 'kg' || f.k === 'cm') ? v + f.k : v; };
  const vendor = list => { const n = list.filter(a => a.logo === 'O').length; return `[러버덕스 유니폼 신청 ${list.length}명]\n\n${FIELDS.map(f => f.t).join(' / ')}\n\n${list.map(a => FIELDS.map(f => cell(a, f)).join(' / ')).join('\n')}${n ? `\n\n헬멧 로고 추가금: ${n}명 x ${FEE.toLocaleString('ko-KR')}원 = ${(n * FEE).toLocaleString('ko-KR')}원` : ''}`; };
  const sheet = list => [FIELDS.map(f => f.t), ...list.map(a => FIELDS.map(f => cell(a, f)))].map(r => r.map(x => x.replace(/^[=+@-]/, "'$&")).join('\t')).join('\n');
  root.Uniform = { FIELDS, FEE, template, parseOrders, missing, vendor, sheet };
  if (typeof module !== 'undefined') module.exports = root.Uniform;
})(typeof window !== 'undefined' ? window : globalThis);
