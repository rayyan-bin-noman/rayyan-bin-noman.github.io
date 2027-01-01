/* Reads and writes Excel files (.xlsx) with what the browser has; no library. */
(function (root) {
  'use strict';
  const T = new TextEncoder(), D = new TextDecoder(), esc = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; }), crc = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  function zip(files) {                                                       // stored, not squeezed: small files
    const out = [], dir = []; let at = 0; const le = (...p) => { const b = new Uint8Array(p.reduce((n, x) => n + x[1], 0)), v = new DataView(b.buffer); let i = 0; for (const [n, s] of p) { s === 2 ? v.setUint16(i, n, true) : v.setUint32(i, n, true); i += s; } return b; };
    for (const [name, text] of Object.entries(files)) { const n = T.encode(name), d = T.encode(text), c = crc(d), mid = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5a21, 2], [c, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]]; const h = le([0x04034b50, 4], ...mid); out.push(h, n, d); dir.push(le([0x02014b50, 4], [20, 2], ...mid, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), n); at += h.length + n.length + d.length; }
    const size = dir.reduce((a, b) => a + b.length, 0), k = dir.length / 2; return new Blob([...out, ...dir, le([0x06054b50, 4], [0, 2], [0, 2], [k, 2], [k, 2], [size, 4], [at, 4], [0, 2])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  async function unzip(buf) {
    const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.length); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
    const out = {}; let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i--;) {
      const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), name = D.decode(b.subarray(p + 46, p + 46 + nl)), at = v.getUint32(p + 42, true), from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = b.subarray(from, from + size);
      out[name] = async () => D.decode(how === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw);
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return out;
  }
  const col = n => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
  // rows: lists of cells. {d: 'YYYY-MM-DD'} is a real date. The first row is the heading.
  function write(rows, o) {
    const serial = s => Math.round(Date.parse(s + 'T00:00:00Z') / 864e5) + 25569;
    const cells = rows.map((r, i) => `<row r="${i + 1}"${i ? ' ht="27" customHeight="1"' : ' ht="30" customHeight="1"'}>${r.map((c, j) => { const at = col(j) + (i + 1); return c && c.d ? `<c r="${at}" s="3"><v>${serial(c.d)}</v></c>` : typeof c === 'number' ? `<c r="${at}" s="2"><v>${c}</v></c>` : `<c r="${at}" s="${i ? 2 : 1}" t="inlineStr"><is><t xml:space="preserve">${esc(c)}</t></is></c>`; }).join('')}</row>`).join('');
    const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', ns = 'http://schemas.openxmlformats.org/', m = ns + 'spreadsheetml/2006/main', rel = ns + 'officeDocument/2006/relationships', line = ['left', 'right', 'top', 'bottom'].map(s => `<${s} style="thin"><color rgb="FFBFCFC6"/></${s}>`).join('');
    return zip({
      '[Content_Types].xml': x + `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': x + `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': x + `<workbook xmlns="${m}" xmlns:r="${rel}"><sheets><sheet name="${esc((o.sheet || 'Sheet1').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': x + `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': x + `<styleSheet xmlns="${m}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="14"/><name val="Jameel Noori Nastaleeq"/></font><font><sz val="15"/><color rgb="FFFFFFFF"/><name val="Jameel Noori Nastaleeq"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B6B3A"/></patternFill></fill></fills><borders count="2"><border/><border>${line}</border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf><xf numFmtId="164" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs></styleSheet>`,
      'xl/worksheets/sheet1.xml': x + `<worksheet xmlns="${m}"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${(o.widths || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${cells}</sheetData><pageSetup paperSize="9" orientation="${o.wide ? 'landscape' : 'portrait'}" fitToHeight="0"/></worksheet>`,
    });
  }
  async function read(buf) {                                                     // the first sheet that has something, as rows of text; dates come as YYYY-MM-DD
    const z = await unzip(buf), xml = async f => z[f] ? new DOMParser().parseFromString(await z[f](), 'application/xml') : null, tag = (e, t) => e ? [...e.getElementsByTagNameNS('*', t)] : [];
    const text = e => tag(e, 't').filter(t => !t.closest || t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''), shared = tag(await xml('xl/sharedStrings.xml'), 'si').map(text), st = await xml('xl/styles.xml'), fmt = Object.fromEntries(tag(st, 'numFmt').map(n => [n.getAttribute('numFmtId'), n.getAttribute('formatCode')]));
    const xf = tag(tag(st, 'cellXfs')[0], 'xf').map(x => { const n = +x.getAttribute('numFmtId'), f = (fmt[n] || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''); return { date: n >= 14 && n <= 17 || n === 22 || /[dy]/i.test(f), time: n >= 18 && n <= 21 || n >= 45 && n <= 47 || /h/i.test(f) && !/[dy]/i.test(f) }; }), day1904 = tag(await xml('xl/workbook.xml'), 'workbookPr').some(x => /^(1|true)$/.test(x.getAttribute('date1904')));
    for (const f of Object.keys(z).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10))) {
      const rows = tag(await xml(f), 'row').map(r => { const out = []; let next = 0; for (const c of tag(r, 'c')) { const ref = /^([A-Z]+)/.exec(c.getAttribute('r') || ''), j = ref ? [...ref[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : next; next = j + 1; const t = c.getAttribute('t'), v = tag(c, 'v')[0], raw = v ? v.textContent : '', s = xf[+c.getAttribute('s')] || {}; let x = t === 's' ? shared[+raw] || '' : t === 'inlineStr' ? text(c) : raw;
        if (!t || t === 'n') { const n = parseFloat(raw); if (isFinite(n)) { if (s.date && n > 1) x = new Date((Math.floor(n) - 25569 + (day1904 ? 1462 : 0)) * 864e5).toISOString().slice(0, 10); else if (s.time || (s.date && n < 1)) { const m = Math.round((n % 1) * 1440); x = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); } } }
        out[j] = x; } return Array.from(out, x => String(x ?? '').trim()); }).filter(r => r.some(Boolean));
      if (rows.length) return rows;
    }
    return [];
  }
  root.PlannerXlsx = { read, write };
})(globalThis);
