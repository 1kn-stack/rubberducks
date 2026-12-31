// 통장 거래내역: 카카오뱅크에서 받은 엑셀(비밀번호로 잠긴 파일도)이나 복사한 표를 거래 목록으로 바꾸고, 어디에 적을지 정한다.
// 파일과 비밀번호는 이 기기 안에서만 쓴다. 계좌번호와 예금주가 적힌 윗부분은 읽지 않고 버린다.
(function (root) {
  const fail = c => Object.assign(new Error(c), { code: c }); // need 비밀번호 필요, pw 틀림, old 못 여는 형식, web 오래된 브라우저, col 칸 부족, none 거래 없음
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const le32 = n => new Uint8Array([n, n >>> 8, n >>> 16, n >>> 24]), eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const u16 = s => { const o = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); o[2 * i] = c; o[2 * i + 1] = c >> 8; } return o; };

  /* ---------- 해시: 비밀번호 하나에 5만~10만 번을 돌려서, 기다림이 없는 계산으로 한다 ---------- */
  const pad = (m, B, L) => { const n = Math.ceil((m.length + 1 + L) / B) * B, p = new Uint8Array(n), b = m.length * 8; p.set(m); p[m.length] = 128; new DataView(p.buffer).setUint32(n - 4, b); return new DataView(p.buffer); };
  function sha1(m) {
    const v = pad(m, 64, 8), H = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0], w = new Int32Array(80);
    for (let o = 0; o < v.byteLength; o += 64) {
      for (let i = 0; i < 80; i++) { if (i < 16) w[i] = v.getInt32(o + i * 4); else { const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = x << 1 | x >>> 31; } }
      let [a, b, c, d, e] = H;
      for (let i = 0; i < 80; i++) { const t = (a << 5 | a >>> 27) + e + w[i] + (i < 20 ? (b & c | ~b & d) + 0x5a827999 : i < 40 ? (b ^ c ^ d) + 0x6ed9eba1 : i < 60 ? (b & c | b & d | c & d) + 0x8f1bbcdc : (b ^ c ^ d) + 0xca62c1d6) | 0; e = d; d = c; c = b << 30 | b >>> 2; b = a; a = t; }
      [a, b, c, d, e].forEach((x, i) => H[i] = H[i] + x | 0);
    }
    const r = new DataView(new ArrayBuffer(20)); H.forEach((x, i) => r.setInt32(i * 4, x)); return new Uint8Array(r.buffer);
  }
  // SHA-512의 상수는 소수의 제곱근과 세제곱근에서 나온다
  let K = null; const prep = () => {
    const P = []; for (let n = 2; P.length < 80; n++) if (P.every(p => n % p)) P.push(n);
    const rt = (n, k) => { let x = 1n << (BigInt(n.toString(2).length) / k + 1n); for (;;) { const y = ((k - 1n) * x + n / x ** (k - 1n)) / k; if (y >= x) return x; x = y; } };
    const cut = x => { const f = x & (1n << 64n) - 1n; return [Number(f >> 32n) | 0, Number(f & 0xffffffffn) | 0]; };
    K = { k: Int32Array.from(P.flatMap(p => cut(rt(BigInt(p) << 192n, 3n)))), 512: P.slice(0, 8).flatMap(p => cut(rt(BigInt(p) << 128n, 2n))), 384: P.slice(8, 16).flatMap(p => cut(rt(BigInt(p) << 128n, 2n))) };
  };
  const W = new Int32Array(160);
  function sha2(m, bits) {
    if (!K) prep(); const v = pad(m, 128, 16), H = Int32Array.from(K[bits]), k = K.k;
    for (let o = 0; o < v.byteLength; o += 128) {
      for (let i = 0; i < 32; i++) W[i] = v.getInt32(o + i * 4);
      for (let i = 32; i < 160; i += 2) {
        const h = W[i - 30], l = W[i - 29], p = W[i - 4], q = W[i - 3];
        const ah = (h >>> 1 | l << 31) ^ (h >>> 8 | l << 24) ^ h >>> 7, al = (l >>> 1 | h << 31) ^ (l >>> 8 | h << 24) ^ (l >>> 7 | h << 25);
        const bh = (p >>> 19 | q << 13) ^ (q >>> 29 | p << 3) ^ p >>> 6, bl = (q >>> 19 | p << 13) ^ (p >>> 29 | q << 3) ^ (q >>> 6 | p << 26);
        const s = (al >>> 0) + (bl >>> 0) + (W[i - 13] >>> 0) + (W[i - 31] >>> 0); W[i + 1] = s; W[i] = ah + bh + W[i - 14] + W[i - 32] + Math.floor(s / 4294967296);
      }
      let [ah, al, bh, bl, ch, cl, dh, dl, eh, el, fh, fl, gh, gl, hh, hl] = H;
      for (let i = 0; i < 160; i += 2) {
        const Sh = (eh >>> 14 | el << 18) ^ (eh >>> 18 | el << 14) ^ (el >>> 9 | eh << 23), Sl = (el >>> 14 | eh << 18) ^ (el >>> 18 | eh << 14) ^ (eh >>> 9 | el << 23);
        const s = (hl >>> 0) + (Sl >>> 0) + ((el & fl ^ ~el & gl) >>> 0) + (k[i + 1] >>> 0) + (W[i + 1] >>> 0), tl = s | 0, th = hh + Sh + (eh & fh ^ ~eh & gh) + k[i] + W[i] + Math.floor(s / 4294967296) | 0;
        const Zh = (ah >>> 28 | al << 4) ^ (al >>> 2 | ah << 30) ^ (al >>> 7 | ah << 25), Zl = (al >>> 28 | ah << 4) ^ (ah >>> 2 | al << 30) ^ (ah >>> 7 | al << 25);
        const z = (Zl >>> 0) + ((al & bl ^ al & cl ^ bl & cl) >>> 0), ul = z | 0, uh = Zh + (ah & bh ^ ah & ch ^ bh & ch) + Math.floor(z / 4294967296) | 0;
        hh = gh; hl = gl; gh = fh; gl = fl; fh = eh; fl = el; const e = (dl >>> 0) + (tl >>> 0); el = e | 0; eh = dh + th + Math.floor(e / 4294967296) | 0;
        dh = ch; dl = cl; ch = bh; cl = bl; bh = ah; bl = al; const a = (tl >>> 0) + (ul >>> 0); al = a | 0; ah = th + uh + Math.floor(a / 4294967296) | 0;
      }
      [ah, al, bh, bl, ch, cl, dh, dl, eh, el, fh, fl, gh, gl, hh, hl].forEach((x, i, a) => { if (i % 2) { const s = (H[i] >>> 0) + (x >>> 0); H[i] = s; H[i - 1] = H[i - 1] + a[i - 1] + Math.floor(s / 4294967296); } });
    }
    const r = new DataView(new ArrayBuffer(64)); H.forEach((x, i) => r.setInt32(i * 4, x)); return new Uint8Array(r.buffer, 0, bits / 8);
  }
  const HASH = { SHA1: sha1, SHA512: m => sha2(m, 512), SHA384: m => sha2(m, 384) };

  /* ---------- 잠긴 엑셀 열기 (ECMA-376 표준과 애자일 방식) ---------- */
  // 채움이 없는 자료를 풀도록, 마지막에 채움으로 풀리는 조각을 만들어 붙인다
  async function cbc(key, iv, data) {
    const S = crypto.subtle, k = await S.importKey('raw', key, 'AES-CBC', false, ['encrypt', 'decrypt']), tail = await S.encrypt({ name: 'AES-CBC', iv: data.slice(-16) }, k, new Uint8Array(0));
    return new Uint8Array(await S.decrypt({ name: 'AES-CBC', iv }, k, cat(data, new Uint8Array(tail))));
  }
  const ecb = async (key, data) => { const z = await cbc(key, new Uint8Array(16), data); for (let i = 16; i < z.length; i++) z[i] ^= data[i - 16]; return z; };
  const spin = (H, salt, pw, n) => { let h = H(cat(salt, u16(pw))); const b = new Uint8Array(4 + h.length); for (let i = 0; i < n; i++) { b[0] = i; b[1] = i >>> 8; b[2] = i >>> 16; b[3] = i >>> 24; b.set(h, 4); h = H(b); } return h; };
  const fit = (x, n) => x.length >= n ? x.slice(0, n) : cat(x, new Uint8Array(n - x.length).fill(0x36));

  // 옛 오피스 묶음(CFB)에서 이름으로 내용을 꺼낸다
  function cfb(u) {
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength), g = o => v.getUint32(o, true), ss = 1 << v.getUint16(30, true), ms = 1 << v.getUint16(32, true), END = 0xfffffffa, dif = [], fat = [];
    for (let i = 0; i < 109; i++) dif.push(g(76 + i * 4));
    for (let c = g(68), n = 0; c < END && n < 1000; n++) { const o = (c + 1) * ss; for (let i = 0; i < ss / 4 - 1; i++) dif.push(g(o + i * 4)); c = g(o + ss - 4); }
    dif.filter(x => x < END).forEach(x => { for (let i = 0; i < ss / 4; i++) fat.push(g((x + 1) * ss + i * 4)); });
    const chain = (s, t, f) => { const a = []; for (let n = 0; s < END && n <= t.length; n++) { a.push(f(s)); s = t[s]; } return cat(...a); }, big = s => chain(s, fat, n => u.subarray((n + 1) * ss, (n + 2) * ss));
    const dir = big(g(48)), dv = new DataView(dir.buffer), all = {}; let mini;
    for (let o = 0; o + 128 <= dir.length; o += 128) { const n = dv.getUint16(o + 64, true); if (n) all[new TextDecoder('utf-16le').decode(dir.subarray(o, o + n - 2))] = [dv.getUint32(o + 116, true), dv.getUint32(o + 120, true), dir[o + 66]]; }
    return name => {
      const e = all[name]; if (!e) return null; if (e[1] >= g(56)) return big(e[0]).slice(0, e[1]);
      if (!mini) { const m = big(g(60)), d = new DataView(m.buffer); mini = [big(Object.values(all).find(x => x[2] === 5)[0]), Array.from({ length: m.length / 4 }, (_, i) => d.getUint32(i * 4, true))]; }
      return chain(e[0], mini[1], n => mini[0].subarray(n * ms, (n + 1) * ms)).slice(0, e[1]);
    };
  }
  async function unlock(u, pw) {
    let get; try { get = cfb(u); } catch { throw fail('old'); }
    const inf = get('EncryptionInfo'), pk = get('EncryptedPackage'); if (!inf || !pk) throw fail('old'); if (!pw) throw fail('need');
    const v = new DataView(inf.buffer, inf.byteOffset, inf.byteLength), size = new DataView(pk.buffer, pk.byteOffset).getUint32(0, true), body = pk.slice(8, 8 + Math.floor((pk.length - 8) / 16) * 16), minor = v.getUint16(2, true);
    if (minor === 2) {
      const o = 12 + v.getUint32(8, true), n = v.getUint32(12 + 16, true) / 8 || 16, salt = inf.slice(o + 4, o + 20), h = sha1(cat(spin(sha1, salt, pw, 50000), le32(0)));
      const x = c => { const b = new Uint8Array(64).fill(c); h.forEach((y, i) => b[i] ^= y); return sha1(b); }, key = cat(x(0x36), x(0x5c)).slice(0, n);
      const a = await ecb(key, inf.slice(o + 20, o + 36)), b = await ecb(key, inf.slice(o + 40, o + 72)); if (!eq(sha1(a), b.slice(0, 20))) throw fail('pw');
      return (await ecb(key, body)).slice(0, size);
    }
    if (minor !== 4) throw fail('old');
    const x = new DOMParser().parseFromString(new TextDecoder().decode(inf.slice(8)), 'text/xml'), el = n => x.getElementsByTagNameNS('*', n)[0], kd = el('keyData'), ek = el('encryptedKey'), at = (e, n) => e.getAttribute(n), b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const alg = e => HASH[at(e, 'hashAlgorithm').replace('-', '')], H = alg(ek), H2 = alg(kd); if (!H || !H2 || at(kd, 'cipherChaining') !== 'ChainingModeCBC') throw fail('old');
    const salt = b64(at(ek, 'saltValue')), h = spin(H, salt, pw, +at(ek, 'spinCount')), open = (bk, n) => cbc(fit(H(cat(h, new Uint8Array(bk))), at(ek, 'keyBits') / 8), fit(salt, 16), b64(at(ek, n)));
    const a = await open([0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79], 'encryptedVerifierHashInput'), b = await open([0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e], 'encryptedVerifierHashValue'), t = H(a.slice(0, +at(ek, 'saltSize'))); if (!eq(t, b.slice(0, t.length))) throw fail('pw');
    const key = (await open([0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6], 'encryptedKeyValue')).slice(0, at(kd, 'keyBits') / 8), s2 = b64(at(kd, 'saltValue')), out = [];
    for (let i = 0; i * 4096 < body.length; i++) out.push(await cbc(key, fit(H2(cat(s2, le32(i))), 16), body.slice(i * 4096, (i + 1) * 4096)));
    return cat(...out).slice(0, size);
  }

  /* ---------- 엑셀 안의 표 ---------- */
  function unzip(u) {
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength); let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw fail('old');
    const all = {}; for (let i = 0, o = v.getUint32(e + 16, true); i < v.getUint16(e + 10, true); i++) { const n = v.getUint16(o + 28, true); all[new TextDecoder().decode(u.subarray(o + 46, o + 46 + n))] = [v.getUint16(o + 10, true), v.getUint32(o + 20, true), v.getUint32(o + 42, true)]; o += 46 + n + v.getUint16(o + 30, true) + v.getUint16(o + 32, true); }
    return { names: Object.keys(all), async xml(n) {
      const f = all[n]; if (!f) return null; const s = f[2] + 30 + v.getUint16(f[2] + 26, true) + v.getUint16(f[2] + 28, true), z = u.slice(s, s + f[1]);
      if (f[0] && typeof DecompressionStream === 'undefined') throw fail('web');
      return new DOMParser().parseFromString(f[0] ? await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(z), 'text/xml');
    } };
  }
  async function sheets(u) {
    const z = unzip(u), els = (x, n) => [...x.getElementsByTagNameNS('*', n)], txt = e => els(e, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''), ss = await z.xml('xl/sharedStrings.xml'), S = ss ? els(ss, 'si').map(txt) : [], out = [];
    for (const n of z.names.filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1))) out.push(els(await z.xml(n), 'row').map(r => {
      const a = []; let i = 0; els(r, 'c').forEach(c => { const m = (c.getAttribute('r') || '').match(/^[A-Z]+/); if (m) i = [...m[0]].reduce((x, y) => x * 26 + y.charCodeAt(0) - 64, 0) - 1; const t = c.getAttribute('t'), w = els(c, 'v')[0]?.textContent ?? ''; a[i++] = t === 's' ? S[+w] || '' : t === 'inlineStr' ? txt(c) : w; }); return Array.from(a, x => x ?? '');
    }));
    return out;
  }
  // 복사한 표나 csv. 따옴표 안의 줄바꿈과 쉼표도 읽는다
  function grid(t) {
    t = String(t).replace(/^\ufeff/, ''); const sep = t.includes('\t') ? '\t' : ',', out = [[]]; let c = '', q = false;
    for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += x; i++; } else q = false; } else if (x === '"' && !c) q = true; else if (x === sep) { out[out.length - 1].push(c); c = ''; } else if (x === '\n') { out[out.length - 1].push(c); c = ''; out.push([]); } else if (x !== '\r') c += x; }
    out[out.length - 1].push(c); return out;
  }

  /* ---------- 거래 목록 ---------- */
  const COL = { dt: /^(거래일시|거래일자|거래일|일시|날짜)$/, tm: /^(거래시간|거래시각|시간)$/, type: /^(구분|입출금구분|입출금)$/, amt: /^(거래금액|금액)(\(원\))?$/, bal: /^(거래후잔액|잔액)(\(원\))?$/, kind: /^거래구분$/, who: /^(내용|거래내용|적요|보낸분받는분)$/, memo: /^(메모|거래메모)$/ };
  const KB = ['dt', 'type', 'amt', 'bal', 'kind', 'who', 'memo'], flat = s => String(s ?? '').replace(/\s+/g, ''), tidy = s => String(s ?? '').replace(/\s+/g, ' ').trim(), p2 = n => String(n).padStart(2, '0');
  const num = s => { const x = String(s ?? '').replace(/[^\d.-]/g, ''); return /\d/.test(x) && isFinite(x) ? Math.round(+x) : null; };
  function when(s, t) {
    s = tidy(s); if (/^\d{5}(\.\d+)?$/.test(s)) { const d = new Date(Math.round((s - 25569) * 86400) * 1000); return d.toISOString().slice(0, 19).replace('T', ' '); }
    const m = `${s} ${t || ''}`.match(/^(20\d\d)\D{1,3}(\d{1,2})\D{1,3}(\d{1,2})\D*?(?:(오전|오후)?\s*(\d{1,2}):(\d\d)(?::(\d\d))?)?\s*$/); if (!m || +m[2] > 12 || +m[3] > 31) return '';
    const h = m[4] ? +m[5] % 12 + (m[4] === '오후' ? 12 : 0) : +(m[5] || 0); return `${m[1]}-${p2(m[2])}-${p2(m[3])} ${p2(h)}:${m[6] || '00'}:${m[7] || '00'}`;
  }
  // 같은 거래를 알아보는 이름표. 거래 시각이나 잔액을 되짚을 수 없게 섞는다
  const tag = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  const breaks = a => a.filter((x, i) => i && x.bal !== a[i - 1].bal + x.amt);
  function table(g) {
    let at = g.findIndex(r => r.some(c => COL.dt.test(flat(c))) && r.some(c => COL.amt.test(flat(c)))), col = {};
    if (at >= 0) g[at].forEach((c, i) => { for (const k in COL) if (col[k] == null && COL[k].test(flat(c))) { col[k] = i; break; } });
    else if (g.some(r => r.length >= 6 && when(r[0]) && /^(입금|출금)/.test(tidy(r[1])))) KB.forEach((k, i) => col[k] = i); // 제목 줄 없이 거래만 복사한 경우
    else throw fail('none');
    if (col.bal == null) throw fail('col');
    let bad = 0; const a = [];
    g.slice(at + 1).forEach(r => {
      const x = k => col[k] == null ? '' : r[col[k]], dt = when(x('dt'), x('tm')); if (!dt) return; const n = num(x('amt')), b = num(x('bal')); if (!n || b == null) return bad++;
      const ty = tidy(x('type')), out = /출금|지급/.test(ty) || !/입금/.test(ty) && n < 0; a.push({ dt, d: dt.slice(0, 10), amt: out ? -Math.abs(n) : Math.abs(n), bal: b, kind: tidy(x('kind')), who: tidy(x('who')), memo: tidy(x('memo')) });
    });
    if (!a.length) throw fail('none');
    // 오래된 순서로 둔다. 같은 시각의 거래는 잔액이 이어지는 쪽을 고른다
    const by = l => l.slice().sort((x, y) => x.dt < y.dt ? -1 : x.dt > y.dt ? 1 : 0), o1 = by(a), o2 = by(a.slice().reverse()), rows = breaks(o2).length < breaks(o1).length ? o2 : o1, seen = {};
    rows.forEach(r => { const k = tag(`${r.dt}|${r.amt}|${r.bal}`); seen[k] = (seen[k] || 0) + 1; r.key = seen[k] > 1 ? k + '-' + seen[k] : k; });
    return { rows, bad, gap: breaks(rows).map(x => x.d), open: rows[0].bal - rows[0].amt, bal: rows[rows.length - 1].bal };
  }
  async function file(f, pw) {
    const u = new Uint8Array(await f.arrayBuffer()), is = (...b) => b.every((x, i) => u[i] === x); let x = u;
    if (is(0xd0, 0xcf, 0x11, 0xe0)) { if (!root.crypto?.subtle) throw fail('web'); x = await unlock(u, pw); } else if (!is(0x50, 0x4b)) { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(u); } catch { t = new TextDecoder('euc-kr').decode(u); } return table(grid(t)); }
    let err = fail('none'); for (const g of await sheets(x)) try { return table(g); } catch (e) { if (e.code === 'col') err = e; } throw err;
  }

  /* ---------- 어디에 적을지 정하기 ---------- */
  const CATS = ['리그비', '구장비', '심판비', '용병비', '경기비', '장비', '회식', '간식', '이월금', '기타'];
  const GUESS = [['심판비', /심판/], ['용병비', /용병/], ['구장비', /구장|야구장|대관|운동장|그라운드/], ['리그비', /리그|게임원|참가비|협회/], ['장비', /유니폼|글러브|배트|야구공|야구용품|스포츠|장비/], ['회식', /식당|고기|갈비|삼겹|치킨|호프|횟집|맥주|포차|회식|뒤풀이|송년회|점심/], ['간식', /간식|생수|음료|편의점|마트|^\s*물\s*$/]];
  const isYm = k => /^\d{4}-\d\d$/.test(k), next = (ym, n = 1) => { const m = +ym.slice(0, 4) * 12 + +ym.slice(5) - 1 + n; return `${Math.floor(m / 12)}-${p2(m % 12 + 1)}`; };
  // 정리해 둔 현황(closed: 기준일과 그때 잔액)에 든 거래는 건너뛴다. 기준일 안에서 잔액이 같아지는 거래까지가 그 현황이다
  function cut(rows, c) {
    let n = 0, hit = 0; if (c) rows.forEach((r, i) => { if (r.d <= c.d) { n = i + 1; if (r.bal === c.bal) hit = i + 1; } });
    return { n: hit || n, ok: !n || !!hit, bal: n ? rows[n - 1].bal : 0 };
  }
  // x: { find(글)→선수 id 목록, player(id), dues, ledger, skip, alias, fee(달)→1인 금액, resting(선수, 달), free(선수 id), bills: 금액이 정해진 리그비·벌금, closed }
  // 결과의 to: done 이미 넣음, due 회비·리그비·벌금(yms: 달이나 리그비 문서), in 다른 수입, out 지출, skip 넣지 않기, hold 골라야 함
  function plan(rows, x) {
    const took = {}, paid = (p, ym) => x.dues[ym]?.paid?.[p], link = (p, ym) => took[p + ym] || x.dues[ym]?.set?.includes(p) || Object.values(x.dues[ym]?.bank || {}).some(b => b.p === p), full = (p, ym) => took[p + ym] || paid(p, ym) === 'x' || paid(p, ym) === 'y' && link(p, ym), past = cut(rows, x.closed).n, w = n => n.toLocaleString('ko-KR') + '원';
    return rows.map((r, at) => {
      const c = r.ch || {}, o = { r, to: '', c: '', m: '', note: '', yms: [], rest: 0 }, abs = Math.abs(r.amt), led = x.ledger['b' + r.key], ym = r.d.slice(0, 7);
      const old = Object.keys(x.dues).filter(k => x.dues[k].bank?.[r.key]), b = old.length && x.dues[old[0]].bank[r.key];
      if (at < past || x.skip[r.key] || led && !b) return { ...o, to: 'done' };
      if (b) { b.m.forEach(k => took[b.p + k] = 1); if (old.length >= b.m.length && (!b.rest || led)) return { ...o, to: 'done' }; return { ...o, to: 'due', p: b.p, yms: b.m, rest: b.rest || 0, open: [], note: '지난번에 끝까지 저장되지 않은 거래예요' }; }
      const text = r.memo || r.who || r.kind;
      if (r.amt < 0) { o.m = c.m ?? text; o.c = c.c || (GUESS.find(g => g[1].test(r.who + ' ' + r.memo)) || ['기타'])[0]; if (/세이프박스/.test(r.who + r.kind) && !c.to) return { ...o, to: 'hold', note: '세이프박스로 옮긴 돈이면 넣지 않기를 골라 주세요' }; return { ...o, to: c.to || 'out' }; }
      o.c = c.c || '기타'; o.m = c.m ?? text;
      if (c.to === 'in' || c.to === 'skip') return { ...o, to: c.to };
      if (!c.p && /이자|캐시백/.test(r.who + r.kind)) return { ...o, to: 'in', m: c.m ?? (r.who || '이자') };
      const hit = c.p ? [c.p] : x.alias[r.who] && x.player(x.alias[r.who]) ? [x.alias[r.who]] : [r.who, r.memo].map(x.find).find(a => a.length) || [];
      if (hit.length !== 1) return { ...o, to: 'hold', note: hit.length ? '이름이 여러 명이에요' : '회원 이름을 찾지 못했어요' };
      const p = o.p = hit[0], who = x.player(p), f0 = x.fee(ym), hold = note => ({ ...o, yms: [], rest: 0, to: 'hold', note }); let k = c.ym || ym, left = abs;
      // 아직 안 낸 리그비나 벌금과 금액이 맞으면 그쪽으로 본다. 회비와 함께 낸 돈(회비 + 벌금)도 나눈다
      const open = o.open = x.bills.filter(z => z.who.includes(p) && !z.paid?.[p] && !took[p + z.id]), tot = a => a.reduce((n, z) => n + z.amount, 0); let pre = [];
      if (c.b && c.b !== 'due') { pre = open.filter(z => z.id === c.b); if (tot(pre) > abs) return hold(`${pre[0].title} ${w(pre[0].amount)}보다 적은 금액이에요`); }
      else if (!c.b && !c.ym && !c.n && open.length) {
        const all = open.slice(0, 6).reduce((a, z) => [...a, ...a.map(y => [...y, z])], [[]]).slice(1).sort((a, z) => a.length - z.length || tot(z) - tot(a));
        const mix = f0 && all.find(a => tot(a) < abs && (abs - tot(a)) % f0 === 0 && (abs % f0 || a.some(z => z.amount > f0))); // 회비만으로도 나누어떨어지면, 회비보다 큰 리그비가 있을 때만 함께 낸 돈으로 본다
        pre = all.find(a => tot(a) === abs) || mix || []; if (pre.length && f0 && abs % f0 === 0) o.same = abs / f0;
      }
      pre.forEach(z => { o.yms.push(z.id); left -= z.amount; });
      if (left && !(c.b && c.b !== 'due')) {
        if (!x.fee(k)) return hold('1인 금액을 적으면 회비로 나눌 수 있어요');
        if (!c.ym && (x.resting(who, k) || x.free(p))) return hold(x.free(p) ? '회비가 면제인 회원이에요' : `${+k.slice(5)}월에 휴면인 회원이에요`);
        o.max = Math.floor(left / f0); let n = 0;
        for (let i = 0; i < 36 && n < (c.n || 24); i++, k = next(k)) { if (full(p, k)) continue; const f = x.fee(k); if (!f || left < f) break; o.yms.push(k); left -= f; n++; }
      }
      o.rest = left;
      if (!o.yms.length) return hold(`회비 ${w(f0)}보다 적은 금액이에요`);
      if (left && !c.p) return hold(`회비 ${w(f0)}과 금액이 달라요`);
      const m1 = o.yms.find(isYm), owe = m1 && Object.keys(x.dues).filter(isYm).sort().find(z => z < m1 && x.dues[z].amount > 0 && !paid(p, z) && !took[p + z] && !x.resting(who, z));
      if (owe) o.owe = owe; o.yms.forEach(z => took[p + z] = 1); return { ...o, to: 'due' };
    });
  }
  // 저장할 문서로 바꾼다: { 'dues/2026-12': {...}, 'ledger/b...': {...} }
  function docs(pl, x) {
    const out = {}; pl.forEach(o => {
      const r = o.r, L = (t, c, m, amt) => { out['ledger/b' + r.key] = { d: r.d, t, c, m: String(m || '').slice(0, 60), amt }; };
      if (o.to === 'in' || o.to === 'out') L(o.to, o.c, o.m, Math.abs(r.amt));
      if (o.to !== 'due') return;
      o.yms.forEach(k => { const id = 'dues/' + k, d = out[id] || x.dues[k] || { amount: 0, paid: {} }; out[id] = { ...d, amount: d.amount > 0 ? d.amount : x.fee(k), paid: { ...(d.amount > 0 ? {} : x.stamp), ...d.paid, [o.p]: 'y' }, bank: { ...d.bank, [r.key]: { p: o.p, m: o.yms, rest: o.rest } }, ...(isYm(k) ? {} : { at: { ...d.at, [o.p]: r.d } }) }; });
      if (o.rest) L('in', '기타', `${x.player(o.p).name} 회비 외 입금`, o.rest);
    });
    return out;
  }
  root.Bank = { file, text: t => table(grid(t)), plan, docs, cut, CATS, next, isYm, _: { sha1, sha2, unlock } };
  if (typeof module !== 'undefined') module.exports = root.Bank;
})(typeof window !== 'undefined' ? window : globalThis);
