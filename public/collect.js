// 취합: 단톡 답글이나 투표 결과 글에서 누가 참석, 불참, 미정인지 읽는다
(function (root) {
  const CAT = [
    ['skip', '미응답|무응답|미투표|미참여|투표\\s*안|안\\s*한\\s*(?:사람|분)'],
    ['maybe', '(?:참석|참가|참여)\\s*여부\\S*\\s*(?:미정|모르|몰라|아직)|미정|보류|글쎄|모르겠|몰라|아직|확인\\s*(?:후|하고|해\\s*보)'],
    ['no', '(?:참석|참가|참여|출석|가능)[은는이도을를]?\\s*(?:불가|못|안\\s|어려|어렵|힘들)|불참|불가능|불가|못\\s*(?:가|갑|갈|감|나|참|해|할|하|합)|안\\s*(?:가|갑|갈|감|돼|되|될|됩)|어려울|어려워|어렵|힘들'],
    ['yes', '늦참|참석|참가|참여|출석|가능|갑니다|갈게|갈께|가겠|가요|ㅊㅅ']
  ];
  const RC = new RegExp(CAT.map(c => `(${c[1]})`).join('|'), 'g');
  const cats = s => [...s.matchAll(RC)].map(m => ({ i: m.index, v: CAT[m.slice(1).findIndex(x => x != null)][0] }));
  const CHAT = /^\[([^\]]+)\]\s*\[(?:오전|오후)?\s*\d{1,2}:\d{2}\]\s*(.*)$/, ASK = /투표|부탁|눌러|몇\s*명|인원|\?\s*$|확인된/;
  const LATE = /늦|지각|조퇴|일찍|먼저|도착|합류|\d+\s*(?:분|시|회)/, SUR = '김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민나진지엄채원천방공현함변염여추석선설';

  // 성까지 쓴 이름을 먼저 찾고, 이름만 쓴 경우는 팀에 한 명일 때만 인정한다
  function finder(players) {
    const full = new Map(), short = new Map();
    players.forEach(p => { full.set(p.name, p.id); if (p.name.length === 3) { const s = p.name.slice(1); short.set(s, short.has(s) ? null : p.id); } });
    return s => {
      const out = [];
      for (const [n, id] of full) for (let i = s.indexOf(n); i >= 0; i = s.indexOf(n, i + 1)) out.push({ i, len: n.length, id });
      const hit = i => out.some(o => i >= o.i && i < o.i + o.len);
      for (const [n, id] of short) if (id) for (let i = s.indexOf(n); i >= 0; i = s.indexOf(n, i + 1)) if (!hit(i) && !/[가-힣]/.test(s[i - 1] || '')) out.push({ i, len: n.length, id });
      return out.sort((a, b) => a.i - b.i);
    };
  }

  function parse(text, players) {
    const find = finder(players), got = new Map(), unknown = new Set(), changed = new Set(); let sec = '', assumed = 0;
    const put = (id, v, m) => { if (!v || v === 'skip') return; const o = got.get(id); if (o && o.v !== v) changed.add(id); got.set(id, { p: id, v, m: (m || o?.m || '').slice(0, 60) }); };
    const memo = (s, n) => { const a = s.slice(n.i + n.len).match(/^\s*님?\s*\(([^)]*)\)/); return a && LATE.test(a[1]) ? a[1].trim() : ''; };
    for (const raw of String(text).replace(/\u00a0/g, ' ').replace(/\r/g, '').split('\n')) {
      const l = raw.trim(); if (!l) continue;
      const c = l.match(CHAT);
      if (c) { // 단톡 한 줄: 말한 사람의 답. 다른 사람 이름을 대신 적었으면 그 사람 답으로 본다
        sec = ''; const s = c[2], k = cats(s).filter(x => x.v !== 'skip'); if (!k.length || ASK.test(s)) continue;
        const who = find(c[1])[0], names = find(s);
        if (names.length) { order(s, names, k).forEach(([n, v]) => put(n.id, v || k[k.length - 1].v, memo(s, n))); if (!/(^|\s)(저|나)(도|랑|는|와|하고|\s)/.test(s)) continue; }
        if (who) put(who.id, k[k.length - 1].v, LATE.test(s) ? s : ''); else unknown.add(c[1].trim());
        continue;
      }
      const names = find(l), k = cats(l);
      if (!names.length && ASK.test(l)) continue;
      if (!names.length && k.length) { if (l.length <= 14) sec = k[0].v; }
      else if (names.length && k.length) {
        order(l, names, k).forEach(([n, v]) => { v = v || sec; if (!v) { v = 'yes'; assumed++; } put(n.id, v, memo(l, n) || (names.length === 1 && LATE.test(l) ? l.slice(n.i + n.len).replace(/^[\s:,\-/()]+/, '') : '')); });
        if (k[0].i < names[0].i) sec = k[k.length - 1].v;
      }
      else names.forEach(n => { if (!sec) assumed++; put(n.id, sec || 'yes', memo(l, n) || (names.length === 1 && LATE.test(l) ? l.slice(n.i + n.len).replace(/^[\s:,\-/()]+/, '') : '')); });
      // 이름만 늘어놓은 줄에서 선수단에 없는 이름 찾기
      let rest = l.replace(RC, ' ').replace(/\([^)]*\)/g, ' '); names.slice().sort((a, b) => b.len - a.len).forEach(n => { rest = rest.split(l.substr(n.i, n.len)).join(' '); });
      const w = rest.split(/[^가-힣]+/).filter(x => x && !/^(명|님|나|저|총|및)$/.test(x)).map(x => x.length > 3 ? x.replace(/님$/, '') : x);
      if (w.length && sec !== 'skip' && (names.length || sec || k.length) && w.every(x => x.length === 3 && SUR.includes(x[0]) && !/[요다죠]$/.test(x))) w.forEach(x => unknown.add(x));
    }
    return { items: [...got.values()], unknown: [...unknown], changed: [...changed], assumed };
  }
  // "참석: 가, 나"처럼 답이 앞이면 뒤 이름들에, "가 참석, 나 불참"처럼 이름이 앞이면 앞 이름들에 붙인다
  function order(s, names, k) {
    const head = k[0].i < names[0].i;
    return names.map(n => [n, (head ? [...k].reverse().find(x => x.i < n.i) : k.find(x => x.i > n.i))?.v]);
  }
  const isUniform = t => (String(t).match(/상의|하의|몸무게|체중|누빔|겨드랑이|배번|모자/g) || []).length >= 3 || String(t).split('\n').some(l => l.split('/').length >= 15);
  root.Votes = { parse, isUniform, finder };
  if (typeof module !== 'undefined') module.exports = root.Votes;
})(typeof window !== 'undefined' ? window : globalThis);
