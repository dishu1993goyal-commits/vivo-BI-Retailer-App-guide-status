  // ================= 📗 a small .xlsx writer: formulas (with their values), styles, merged cells, colour scales, data bars, drop-down lists, native charts and pictures =================
  // book: { sheets: [{ name, widths: [], rows: [[cell]] | n + row(i), start (first row, 1-based), merges: ["A1:F1"], cf: [{ ref, kind: "scale"|"bar", c1, c2 }], dv: [{ ref, list }],
  //         charts: [{ type: "col"|"bar"|"doughnut"|"line", title, cat: { ref, cache }, series: [{ name, ref, cache, color }], at: [c0, r0, c1, r1], stacked, fmt }], pics: [{ png, at }],
  //         freeze: [row, col], grid: false, tab: "RRGGBB", filter: "A1:Z1" }], calc: true }
  // cell: null | number | string | { v, s, f } (f: formula without "=", v: its value now, s: style number from PFXL.S)
  var PFXL = (function () {
    var S = { def: 0, head: 1, title: 2, money: 3, pct: 4, int: 5, text: 6, totM: 7, totI: 8, sub: 9, kLab: 10, kM: 11, kI: 12, kP: 13, red: 14, org: 15, bold: 16, dt: 17, wrap: 18, sec: 19, input: 20, totP: 21, dec: 22, date: 23, dateIn: 24 };
    var te = new TextEncoder();
    var X = function (v) { return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
    var col = function (i) { var s = ""; i++; while (i) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; };
    var MONEY = '[&gt;=10000000]&quot;₹&quot;##\\,##\\,##\\,##0;[&gt;=100000]&quot;₹&quot;##\\,##\\,##0;&quot;₹&quot;#,##0';
    var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="4"><numFmt numFmtId="164" formatCode="' + MONEY + '"/><numFmt numFmtId="165" formatCode="0.0%"/><numFmt numFmtId="166" formatCode="yyyy-mm-dd hh:mm"/><numFmt numFmtId="167" formatCode="yyyy-mm-dd"/></numFmts>' +
      '<fonts count="9"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF1F2340"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font><font><i/><sz val="9"/><color rgb="FF6B7393"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF1F2340"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFDC3C3D"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFC9561C"/><name val="Calibri"/></font><font><sz val="9"/><color rgb="FF5B6385"/><name val="Calibri"/></font></fonts>' +
      '<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF257DE0"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F4FA"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDECEC"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF1E3"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7F0FD"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD9DEEA"/></left><right style="thin"><color rgb="FFD9DEEA"/></right><top style="thin"><color rgb="FFD9DEEA"/></top><bottom style="thin"><color rgb="FFD9DEEA"/></bottom><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="25">' +
      ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
        '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
        '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
        '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>',
        '<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>',
        '<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>',
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>',
        '<xf numFmtId="164" fontId="3" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>',
        '<xf numFmtId="3" fontId="3" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>',
        '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
        '<xf numFmtId="0" fontId="8" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>',
        '<xf numFmtId="164" fontId="5" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left"/></xf>',
        '<xf numFmtId="3" fontId="5" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left"/></xf>',
        '<xf numFmtId="165" fontId="5" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left"/></xf>',
        '<xf numFmtId="164" fontId="6" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>',
        '<xf numFmtId="164" fontId="7" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>',
        '<xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>',
        '<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>',
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>',
        '<xf numFmtId="0" fontId="3" fillId="6" borderId="0" xfId="0" applyFont="1" applyFill="1"/>',
        '<xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>',
        '<xf numFmtId="165" fontId="3" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>',
        '<xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>',
        '<xf numFmtId="167" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>',
        '<xf numFmtId="167" fontId="3" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>'].join("") +
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/></styleSheet>';
    function cellX(c, ref) {
      if (c == null || c === "") return "";
      if (typeof c !== "object") c = { v: c };
      var st = c.s ? ' s="' + c.s + '"' : "", v = c.v;
      if (c.f) { var isN = typeof v === "number" && isFinite(v); return '<c r="' + ref + '"' + st + (isN || v == null ? "" : ' t="str"') + "><f>" + X(c.f) + "</f>" + (v == null || v === "" ? "" : "<v>" + (isN ? v : X(v)) + "</v>") + "</c>"; }
      if (v == null || v === "") return c.s ? '<c r="' + ref + '"' + st + "/>" : "";
      if (typeof v === "number") return isFinite(v) ? '<c r="' + ref + '"' + st + "><v>" + v + "</v></c>" : "";
      return '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + X(String(v).slice(0, 32000)) + "</t></is></c>";
    }
    function rowX(r, i) { if (!r) return ""; var o = ""; for (var j = 0; j < r.length; j++) o += cellX(r[j], col(j) + i); return o ? '<row r="' + i + '">' + o + "</row>" : ""; }
    var esA = function (s) { return X(s).replace(/"/g, "&quot;"); };
    function chartX(C) {
      var head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart>';
      var title = C.title ? '<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1100" b="1"/></a:pPr><a:r><a:rPr lang="en-US" sz="1100" b="1"/><a:t>' + X(C.title) + "</a:t></a:r></a:p></c:rich></c:tx><c:overlay val=\"0\"/></c:title><c:autoTitleDeleted val=\"0\"/>" : '<c:autoTitleDeleted val="1"/>';
      var cat = function (c) { return "<c:cat><c:strRef><c:f>" + X(c.ref) + '</c:f><c:strCache><c:ptCount val="' + c.cache.length + '"/>' + c.cache.map(function (v, i) { return '<c:pt idx="' + i + '"><c:v>' + X(v) + "</c:v></c:pt>"; }).join("") + "</c:strCache></c:strRef></c:cat>"; };
      var val = function (s) { return "<c:val><c:numRef><c:f>" + X(s.ref) + '</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="' + s.cache.length + '"/>' + s.cache.map(function (v, i) { return isFinite(+v) ? '<c:pt idx="' + i + '"><c:v>' + (+v) + "</c:v></c:pt>" : ""; }).join("") + "</c:numCache></c:numRef></c:val>"; };
      var fill = function (c) { return '<c:spPr><a:solidFill><a:srgbClr val="' + (c || "257DE0") + '"/></a:solidFill></c:spPr>'; };
      var body, legend = C.series.length > 1 || C.type === "doughnut";
      if (C.type === "doughnut") {
        var s0 = C.series[0], PAL = C.colors || ["DC3C3D", "F18A59", "FBB315", "9AA3BD", "257DE0", "6A4CE2"];
        body = '<c:doughnutChart><c:varyColors val="1"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>' + X(s0.name) + "</c:v></c:tx>" + s0.cache.map(function (_, i) { return '<c:dPt><c:idx val="' + i + '"/><c:bubble3D val="0"/>' + fill(PAL[i % PAL.length]) + "</c:dPt>"; }).join("") +
          '<c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/><c:showLeaderLines val="1"/></c:dLbls>' + cat(C.cat) + val(s0) + '</c:ser><c:firstSliceAng val="0"/><c:holeSize val="55"/></c:doughnutChart>';
      } else {
        var line = C.type === "line", ser = C.series.map(function (s, i) { return '<c:ser><c:idx val="' + i + '"/><c:order val="' + i + '"/><c:tx><c:v>' + X(s.name) + "</c:v></c:tx>" + (line ? '<c:spPr><a:ln w="22225"><a:solidFill><a:srgbClr val="' + (s.color || "257DE0") + '"/></a:solidFill></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="5"/></c:marker>' : fill(s.color) + '<c:invertIfNegative val="0"/>') + cat(C.cat) + val(s) + (line ? '<c:smooth val="0"/>' : "") + "</c:ser>"; }).join("");
        body = (line ? '<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>' + ser + '<c:marker val="1"/>' : '<c:barChart><c:barDir val="' + (C.type === "bar" ? "bar" : "col") + '"/><c:grouping val="' + (C.stacked ? "stacked" : "clustered") + '"/><c:varyColors val="0"/>' + ser + '<c:gapWidth val="60"/>' + (C.stacked ? '<c:overlap val="100"/>' : "")) + '<c:axId val="5101"/><c:axId val="5102"/>' + (line ? "</c:lineChart>" : "</c:barChart>") +
          '<c:catAx><c:axId val="5101"/><c:scaling><c:orientation val="' + (C.type === "bar" ? "maxMin" : "minMax") + '"/></c:scaling><c:delete val="0"/><c:axPos val="' + (C.type === "bar" ? "l" : "b") + '"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="800"/></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr><c:crossAx val="5102"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>' +
          '<c:valAx><c:axId val="5102"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="' + (C.type === "bar" ? "t" : "l") + '"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E3E7F0"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="' + esA(C.fmt || "#,##0") + '" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="800"/></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr><c:crossAx val="5101"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>';
      }
      return head + title + "<c:plotArea><c:layout/>" + body + "</c:plotArea>" + (legend ? '<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>' : "") + '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="D9DEEA"/></a:solidFill></a:ln></c:spPr></c:chartSpace>';
    }
    function anchor(at, inner) { return '<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>' + at[0] + "</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>" + at[1] + "</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>" + at[2] + "</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>" + at[3] + "</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>" + inner + "<xdr:clientData/></xdr:twoCellAnchor>"; }
    function write(book, prog) {
      var sheets = book.sheets, files = [], nChart = 0, nPic = 0, nDraw = 0, ct = [];
      var CRC = new Uint32Array(256); for (var i = 0; i < 256; i++) { var v = i; for (var k = 0; k < 8; k++) v = v & 1 ? (v >>> 1) ^ 0xEDB88320 : v >>> 1; CRC[i] = v >>> 0; }
      var crcU = function (c, u) { for (var j = 0; j < u.length; j++) c = CRC[(c ^ u[j]) & 255] ^ (c >>> 8); return c; };
      sheets.forEach(function (S, si) {
        S._rels = [];
        if ((S.charts && S.charts.length) || (S.pics && S.pics.length)) {
          var dn = ++nDraw, dr = [], inner = "";
          (S.charts || []).forEach(function (C, k) { var cn = ++nChart; files.push(["xl/charts/chart" + cn + ".xml", chartX(C)]); ct.push('<Override PartName="/xl/charts/chart' + cn + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>'); dr.push('<Relationship Id="rId' + (dr.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart' + cn + '.xml"/>');
            inner += anchor(C.at, '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="' + (k + 2) + '" name="Chart ' + (k + 1) + '"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId' + dr.length + '"/></a:graphicData></a:graphic></xdr:graphicFrame>'); });
          (S.pics || []).forEach(function (P, k) { var pn = ++nPic; files.push(["xl/media/image" + pn + ".png", P.png]); dr.push('<Relationship Id="rId' + (dr.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image' + pn + '.png"/>');
            inner += anchor(P.at, '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + (200 + k) + '" name="Picture ' + (k + 1) + '"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId' + dr.length + '"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>'); });
          files.push(["xl/drawings/drawing" + dn + ".xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' + inner + "</xdr:wsDr>"]);
          files.push(["xl/drawings/_rels/drawing" + dn + ".xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + dr.join("") + "</Relationships>"]);
          ct.push('<Override PartName="/xl/drawings/drawing' + dn + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>');
          S._rels.push('<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing' + dn + '.xml"/>'); S._draw = 1;
        }
        if (S._rels.length) files.push(["xl/worksheets/_rels/sheet" + (si + 1) + ".xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + S._rels.join("") + "</Relationships>"]);
      });
      var base = [["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + ct.join("") + "</Types>"],
        ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
        ["xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + esA(s.name.slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + '</sheets><calcPr calcId="191029"' + (book.calc ? ' fullCalcOnLoad="1"' : "") + "/></workbook>"],
        ["xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
        ["xl/styles.xml", STYLES]].concat(files);
      var out = [], ents = [], at = 0, tot = sheets.reduce(function (a, s) { return a + (s.n != null ? s.n : (s.rows || []).length); }, 0) || 1, did = 0;
      var file = async function (name, gen) {
        var cs = new CompressionStream("deflate-raw"), w = cs.writable.getWriter(), parts = [], sz = 0, crc = 0xFFFFFFFF, raw = 0, rd = (async function () { var r = cs.readable.getReader(); for (;;) { var z = await r.read(); if (z.done) break; parts.push(z.value); sz += z.value.length; } })();
        for (;;) { var s = gen(); if (s == null) break; var u = typeof s === "string" ? te.encode(s) : s; crc = crcU(crc, u); raw += u.length; await w.write(u); await new Promise(function (r) { setTimeout(r, 0); }); } await w.close(); await rd; crc = (crc ^ 0xFFFFFFFF) >>> 0;
        var nb = te.encode(name), h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 8, true); h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, raw, true); h.setUint16(26, nb.length, true);
        ents.push({ nb: nb, crc: crc, sz: sz, raw: raw, at: at }); out.push(new Uint8Array(h.buffer), nb, new Blob(parts)); at += 30 + nb.length + sz;
      };
      return (async function () {
        for (var i = 0; i < base.length; i++) { var one = base[i][1]; await file(base[i][0], function () { var v = one; one = null; return v; }); }
        for (var k = 0; k < sheets.length; k++) {
          var S = sheets[k], n = S.n != null ? S.n : (S.rows || []).length, r0 = S.start || 1, r = -1, fin = false;
          await file("xl/worksheets/sheet" + (k + 1) + ".xml", function () {
            if (fin) return null;
            if (r < 0) { r = 0; var fz = S.freeze; return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' + (S.tab ? '<sheetPr><tabColor rgb="FF' + S.tab + '"/></sheetPr>' : "") + '<sheetViews><sheetView workbookViewId="0"' + (S.grid === false ? ' showGridLines="0"' : "") + (k === 0 ? ' tabSelected="1"' : "") + ">" + (fz ? '<pane' + (fz[1] ? ' xSplit="' + fz[1] + '"' : "") + (fz[0] ? ' ySplit="' + fz[0] + '"' : "") + ' topLeftCell="' + col(fz[1] || 0) + ((fz[0] || 0) + 1) + '" activePane="' + (fz[0] && fz[1] ? "bottomRight" : fz[0] ? "bottomLeft" : "topRight") + '" state="frozen"/>' : "") + "</sheetView></sheetViews>" + (S.widths ? "<cols>" + S.widths.map(function (w, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("") + "</cols>" : "") + "<sheetData>"; }
            if (r >= n) {
              fin = true;
              return "</sheetData>" + (S.filter ? '<autoFilter ref="' + S.filter + '"/>' : "") + (S.merges && S.merges.length ? '<mergeCells count="' + S.merges.length + '">' + S.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join("") + "</mergeCells>" : "") +
                (S.cf || []).map(function (c, j) { return '<conditionalFormatting sqref="' + c.ref + '">' + (c.kind === "bar" ? '<cfRule type="dataBar" priority="' + (j + 1) + '"><dataBar><cfvo type="min"/><cfvo type="max"/><color rgb="FF' + (c.c1 || "DC3C3D") + '"/></dataBar></cfRule>' : '<cfRule type="colorScale" priority="' + (j + 1) + '"><colorScale><cfvo type="min"/><cfvo type="max"/><color rgb="FF' + (c.c1 || "FFF4EC") + '"/><color rgb="FF' + (c.c2 || "C9561C") + '"/></colorScale></cfRule>') + "</conditionalFormatting>"; }).join("") +
                (S.dv && S.dv.length ? '<dataValidations count="' + S.dv.length + '">' + S.dv.map(function (d) { return '<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="' + d.ref + '"><formula1>' + X(d.list) + "</formula1></dataValidation>"; }).join("") + "</dataValidations>" : "") +
                '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' + (S._draw ? '<drawing r:id="rId1"/>' : "") + "</worksheet>";
            }
            var b = "", e = Math.min(n, r + 3000); for (; r < e; r++) { b += rowX(S.rows ? S.rows[r] : S.row(r), r + r0); did++; } if (prog) prog(did / tot); return b;
          });
        }
        var cd = [], csz = 0; ents.forEach(function (e) { var d = new DataView(new ArrayBuffer(46)); d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x0800, true); d.setUint16(10, 8, true); d.setUint32(16, e.crc, true); d.setUint32(20, e.sz, true); d.setUint32(24, e.raw, true); d.setUint16(28, e.nb.length, true); d.setUint32(42, e.at, true); cd.push(new Uint8Array(d.buffer), e.nb); csz += 46 + e.nb.length; });
        var z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, ents.length, true); z.setUint16(10, ents.length, true); z.setUint32(12, csz, true); z.setUint32(16, at, true);
        return new Blob(out.concat(cd, [new Uint8Array(z.buffer)]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      })();
    }
    return { S: S, col: col, write: write, ref: function (c, r, abs) { return abs ? "$" + col(c) + "$" + r : col(c) + r; } };
  })();
