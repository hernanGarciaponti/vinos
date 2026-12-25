/* ---------- copia de seguridad en Excel (.xlsx hecho a mano, sin librerías) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 };
function zip(files) {
  const te = new TextEncoder(), parts = [], cen = []; let off = 0;
  const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
  for (const [name, text] of files) {
    const nb = te.encode(name), data = te.encode(text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
    parts.push(h.buffer, nb, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    cen.push(c.buffer, nb); off += 30 + nb.length + data.length;
  }
  const size = cen.reduce((a, x) => a + (x.byteLength ?? x.length), 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, e.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xe = v => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colL = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26 } return s };
const xdate = t => (t - new Date(t).getTimezoneOffset() * 60000) / 864e5 + 25569;
// Cada columna: [título, ancho, tipo] con tipo: txt | num | eur | fecha | link
function sheetXml(cols, rows) {
  const cell = (v, c, r) => {
    const ref = colL(c) + r, ty = cols[c][2];
    if (v == null || v === '') return '';
    if (ty === 'num' && typeof v === 'number') return `<c r="${ref}" s="5"><v>${v}</v></c>`;
    if (ty === 'eur' && typeof v === 'number') return `<c r="${ref}" s="3"><v>${v}</v></c>`;
    if (ty === 'fecha' && typeof v === 'number') return `<c r="${ref}" s="2"><v>${xdate(v)}</v></c>`;
    if (ty === 'link') return `<c r="${ref}" s="6" t="str"><f>HYPERLINK("${xe(String(v).replace(/"/g, '""'))}","Abrir en Google Maps")</f><v>Abrir en Google Maps</v></c>`;
    return `<c r="${ref}" s="4" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
  };
  const head = `<row r="1">${cols.map((c, i) => `<c r="${colL(i)}1" s="1" t="inlineStr"><is><t>${xe(c[0])}</t></is></c>`).join('')}</row>`;
  const body = rows.map((r, j) => `<row r="${j + 2}">${r.map((v, i) => cell(v, i, j + 2)).join('')}</row>`).join('');
  const last = colL(cols.length - 1) + (rows.length + 1);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`
    + `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    + `<cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c[1]}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData>${head}${body}</sheetData>${rows.length ? `<autoFilter ref="A1:${last}"/>` : ''}</worksheet>`;
}
function xlsx(sheets) {
  const st = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/><numFmt numFmtId="165" formatCode="#,##0.00 &quot;€&quot;"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF1155CC"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF6B1730"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment vertical="top"/></xf><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment vertical="top"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment vertical="top"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment vertical="top"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((x, i) => `<sheet name="${xe(x.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${sheets.map((x, i) => x.rows.length ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xe(x.name)}'!$A$1:$${colL(x.cols.length - 1)}$${x.rows.length + 1}</definedName>` : '').join('')}</definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', st],
    ...sheets.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(x.cols, x.rows)])
  ];
  return zip(files);
}
function backupSheets() {
  const ws = all(), tipo = w => COL[w.c] || '', r = (id, who) => rt(id, who) || {};
  const rated = ws.filter(w => R[w.id]).sort((a, b) => (avg(b.id) ?? 0) - (avg(a.id) ?? 0));
  const pf = PF, src = { ia: 'Sumiller', mano: 'A mano' };
  return [
    { name: 'Notas', cols: [['Vino', 34], ['Bodega', 24], ['Zona', 18], ['Tipo', 9], ['Media', 8, 'num'], ['Nota Hernán', 11, 'num'], ['Añada Hernán', 11], ['Notas de cata Hernán', 44], ['Fecha Hernán', 16, 'fecha'], ['Nota Baron', 11, 'num'], ['Añada Baron', 11], ['Notas de cata Baron', 44], ['Fecha Baron', 16, 'fecha']],
      rows: rated.map(w => { const h = r(w.id, 'hernan'), b = r(w.id, 'baron'); return [w.n, w.b, w.r, tipo(w), avg(w.id) != null ? r2(avg(w.id)) : null, h.s, h.y, h.note, h.t || null, b.s, b.y, b.note, b.t || null] }) },
    { name: 'Dónde lo venden', cols: [['Vino', 30], ['Bodega', 22], ['Sitio', 26], ['Dirección o zona', 34], ['En copa', 9], ['Precio copa', 12, 'eur'], ['Botella', 9], ['Precio botella', 13, 'eur'], ['Apuntado por', 13], ['Fecha', 16, 'fecha'], ['Mapa', 22, 'link']],
      rows: SITES.slice().sort((a, b) => b.t - a.t).map(x => { const w = byId(x.w); return [w?.n || x.w, w?.b || '', x.lugar, x.dir || x.zona, x.copa ? 'Sí' : 'No', x.pc, x.botella ? 'Sí' : 'No', x.pb, P[x.who] || '', x.t || null, siteMap(x)] }) },
    { name: 'Pendientes', cols: [['Tipo', 9], ['Vino o bodega', 34], ['Bodega / zona', 26], ['Quién', 10], ['Nota', 40], ['Apuntado el', 16, 'fecha'], ['Estado', 22]],
      rows: PEN.slice().sort((a, b) => a.k.localeCompare(b.k) || b.t - a.t).map(x => { const w = x.k === 'v' ? byId(x.ref) : null, bo = x.k === 'b' ? bodegas().find(o => o.b === x.ref) : null;
        return [x.k === 'v' ? 'Vino' : 'Bodega', w ? w.n : x.ref, w ? `${w.b} · ${w.r}` : bo?.zone || '', P[x.who], x.nota, x.t || null, x.k === 'v' ? (w && rt(w.id, x.who) ? 'Probado' : 'Por probar') : x.hecho ? 'Visitada el ' + day(x.hecho) : 'Por visitar'] }) },
    { name: 'Copas', cols: [['Fecha', 16, 'fecha'], ['Quién', 10], ['Vino', 34], ['Bodega', 24], ['Zona', 18], ['Copas', 9, 'num'], ['Dónde', 26], ['Dirección', 34]],
      rows: COPAS.map(x => { const w = cpW(x.w); return [x.t, P[x.who], w?.n || x.w, w?.b || '', w?.r || '', x.n, cpSitio(x), x.dir] }) },
    { name: 'Perfiles de sabor', cols: [['Vino', 34], ['Bodega', 24], ['Cuerpo (0-100)', 13, 'num'], ['Tanino (0-100)', 13, 'num'], ['Dulzor (0-100)', 13, 'num'], ['Acidez (0-100)', 13, 'num'], ['Toques', 50], ['Hecho por', 12]],
      rows: Object.entries(pf).map(([id, x]) => { const w = byId(id); return w ? [w.n, w.b, x.cuerpo, x.tanino, x.dulce, x.acidez, (x.notas || []).join(', '), src[x.src] || ''] : null }).filter(Boolean).sort((a, b) => a[0].localeCompare(b[0], 'es')) },
    { name: 'Bodegas', cols: [['Bodega', 30], ['Zona', 20], ['Vinos en la lista', 15, 'num'], ['Probados', 10, 'num'], ['Media Hernán', 13, 'num'], ['Media Baron', 13, 'num']],
      rows: bodegas().sort((a, b) => a.b.localeCompare(b.b, 'es')).map(o => [o.b, o.zone, o.ws.length, o.rated, o.h != null ? r2(o.h) : null, o.bb != null ? r2(o.bb) : null]) },
    { name: 'Catálogo completo', cols: [['Vino', 34], ['Bodega', 24], ['Zona', 18], ['Tipo', 9], ['Añadido por vosotros', 12], ['Precio copa', 12, 'eur'], ['Precio botella', 13, 'eur'], ['Precio orientativo en tienda', 16, 'eur'], ['Estado del precio', 24], ['Nota Hernán', 11, 'num'], ['Nota Baron', 11, 'num']],
      rows: ws.slice().sort((a, b) => a.b.localeCompare(b.b, 'es') || a.n.localeCompare(b.n, 'es')).map(w => [w.n, w.b, w.r, tipo(w), w.u ? 'Sí' : '', PR[w.id]?.copa ?? null, PR[w.id]?.botella ?? null, estPrice(w), { tuyo: 'Vuestro', mal: 'Dudoso', ok: w.f ? 'Comprobado el ' + fmtF(w.f) : '', ori: 'Sin comprobar', cal: 'Sin comprobar' }[prEst(w)], r(w.id, 'hernan').s, r(w.id, 'baron').s]) },
  ];
}
$('#backup')?.addEventListener('click', async () => {
  if (!me || !fs) { toast('Primero inicia sesión'); return }
  const b = $('#backup'); b.disabled = true;
  try {
    const f = new Date(), name = `La Cava - copia ${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}.xlsx`;
    const blob = xlsx(backupSheets()), file = new File([blob], name, { type: blob.type });
    // En iPhone la descarga directa no funciona bien desde la app instalada: se usa Compartir (Guardar en Archivos, WhatsApp, correo…)
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }) } catch (e) { if (e?.name !== 'AbortError') throw e }
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast('Copia descargada');
    }
  } catch (e) { fail(e) } finally { b.disabled = false }
});

