/* Kladblok: het PDF blijft in de browser. Geen netwerk, geen opslag, geen account. */
(function () {
  var pdfjsLib = window.pdfjsLib;
  var PDFLib = window.PDFLib;
  var BIJLAGE_JSON = "kladblok.json";
  var BIJLAGE_BRON = "kladblok-bron.pdf";
  var REGEL = 1.25;
  var PAD = 4;

  var startEl = document.getElementById("start");
  var werkEl = document.getElementById("werk");
  var dropEl = document.getElementById("drop");
  var bestandEl = document.getElementById("bestand");
  var meldingEl = document.getElementById("melding");
  var naamEl = document.getElementById("bestandsnaam");
  var openToken = 0;
  var tekenBezig = false;
  var tekenNogEen = false;
  var zoomFactor = 1;
  var bronBytes = null;
  var origineleNaam = "";
  var huidigDoc = null;
  var paginas = [];
  var vakken = [];
  var velden = [];
  var gekozen = null;
  var gewijzigd = false;
  var kanOpslaan = true;
  var vervangenTekens = false;

  if (!pdfjsLib || !PDFLib) {
    zetMelding("De pagina mist een onderdeel. Open hem vanuit de map kladblok.");
    return;
  }

  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "vendor/pdfjs/pdf.worker.min.js",
    document.baseURI
  ).href;

  document.getElementById("kies").addEventListener("click", function () {
    bestandEl.click();
  });
  document.getElementById("ander").addEventListener("click", function () {
    if (gewijzigd && !window.confirm("Je wijziging is nog niet opgeslagen. Toch een ander PDF openen?")) {
      return;
    }
    bestandEl.click();
  });
  bestandEl.addEventListener("change", function () {
    var file = bestandEl.files && bestandEl.files[0];
    bestandEl.value = "";
    if (file) openBestand(file);
  });
  document.getElementById("opslaan").addEventListener("click", slaOp);
  document.getElementById("blad-kleiner").addEventListener("click", function () {
    zoomFactor = Math.max(0.45, zoomFactor / 1.12);
    tekenPaginas();
  });
  document.getElementById("blad-groter").addEventListener("click", function () {
    zoomFactor = Math.min(2.4, zoomFactor * 1.12);
    tekenPaginas();
  });
  document.getElementById("blad-passend").addEventListener("click", function () {
    zoomFactor = 1;
    tekenPaginas();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") selecteer(null);
  });
  document.addEventListener("dragover", function (e) {
    e.preventDefault();
  });
  document.addEventListener("drop", function (e) {
    e.preventDefault();
    dropEl.classList.remove("over");
    if (!startEl.hidden) {
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) openBestand(file);
    }
  });
  dropEl.addEventListener("dragover", function (e) {
    e.preventDefault();
    dropEl.classList.add("over");
  });
  dropEl.addEventListener("dragleave", function () {
    dropEl.classList.remove("over");
  });

  var maatTimer = 0;
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      window.clearTimeout(maatTimer);
      maatTimer = window.setTimeout(function () {
        if (!werkEl.hidden && paginas.length) tekenPaginas();
      }, 160);
    }).observe(werkEl);
  }

  function zetMelding(tekst) {
    meldingEl.textContent = tekst || "";
  }

  function kopie(bytes) {
    var u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    return u8.slice();
  }

  function voorstelNaam(naam) {
    var schoon = String(naam || "blad.pdf").replace(/[/\\]/g, "");
    var punt = schoon.lastIndexOf(".");
    var stam = punt > 0 ? schoon.slice(0, punt) : schoon;
    var ext = punt > 0 ? schoon.slice(punt) : ".pdf";
    if (!/\.pdf$/i.test(ext)) ext = ".pdf";
    if (/-ingevuld$/i.test(stam)) return stam + ext;
    return stam + "-ingevuld.pdf";
  }

  function pdfOpties(data) {
    return {
      data: data,
      cMapUrl: new URL("vendor/pdfjs/cmaps/", document.baseURI).href,
      cMapPacked: true,
      standardFontDataUrl: new URL("vendor/pdfjs/standard_fonts/", document.baseURI).href,
      disableRange: true,
      disableStream: true,
      isEvalSupported: false,
      verbosity: 0
    };
  }

  function isVersleuteld(err) {
    var naam = err && (err.name || (err.constructor && err.constructor.name) || "");
    return naam === "EncryptedPDFError" || naam === "PasswordException" || /encrypt|password/i.test(String(err && err.message));
  }

  function tekstVan(obj) {
    if (!obj) return "";
    if (typeof obj.decodeText === "function") return obj.decodeText();
    if (typeof obj.asString === "function") return obj.asString();
    return "";
  }

  function leesBijlagen(pdfDoc) {
    var uit = {};
    var namen = pdfDoc.catalog.lookupMaybe(PDFLib.PDFName.of("Names"), PDFLib.PDFDict);
    if (!namen) return uit;
    var embedded = namen.lookupMaybe(PDFLib.PDFName.of("EmbeddedFiles"), PDFLib.PDFDict);
    if (!embedded) return uit;
    loopNaamBoom(embedded, function (sleutel, spec) {
      if (!(spec instanceof PDFLib.PDFDict)) return;
      var naam = tekstVan(spec.lookup(PDFLib.PDFName.of("UF"))) || tekstVan(spec.lookup(PDFLib.PDFName.of("F"))) || sleutel;
      var ef = spec.lookupMaybe(PDFLib.PDFName.of("EF"), PDFLib.PDFDict);
      if (!ef) return;
      var stroom = ef.lookup(PDFLib.PDFName.of("F")) || ef.lookup(PDFLib.PDFName.of("UF"));
      if (!(stroom instanceof PDFLib.PDFRawStream)) return;
      try {
        var decoded = PDFLib.decodePDFRawStream(stroom).decode();
        uit[naam] = new Uint8Array(decoded);
      } catch (e) {
        /* een kapotte bijlage slaan we over */
      }
    });
    return uit;
  }

  function loopNaamBoom(node, fn) {
    var names = node.lookupMaybe(PDFLib.PDFName.of("Names"), PDFLib.PDFArray);
    if (names) {
      for (var i = 0; i + 1 < names.size(); i += 2) {
        fn(tekstVan(names.lookup(i)), names.lookup(i + 1));
      }
    }
    var kids = node.lookupMaybe(PDFLib.PDFName.of("Kids"), PDFLib.PDFArray);
    if (!kids) return;
    for (var k = 0; k < kids.size(); k++) {
      var kid = kids.lookup(k);
      if (kid instanceof PDFLib.PDFDict) loopNaamBoom(kid, fn);
    }
  }

  function leesMeta(bytes) {
    try {
      var obj = JSON.parse(new TextDecoder("utf-8").decode(bytes));
      if (!obj || typeof obj !== "object") return null;
      var lijst = Array.isArray(obj.vakken) ? obj.vakken : [];
      var schoon = [];
      for (var i = 0; i < lijst.length; i++) {
        var vak = normaliseerVak(lijst[i]);
        if (vak) schoon.push(vak);
      }
      var veldenObj = obj.velden && typeof obj.velden === "object" ? obj.velden : {};
      return { vakken: schoon, velden: veldenObj };
    } catch (e) {
      return null;
    }
  }

  function normaliseerVak(ruw) {
    if (!ruw || typeof ruw !== "object") return null;
    var pagina = Number(ruw.pagina);
    var x = Number(ruw.x);
    var y = Number(ruw.y);
    if (!isFinite(pagina) || !isFinite(x) || !isFinite(y)) return null;
    var letter = Number(ruw.letter);
    if (!isFinite(letter)) letter = 14;
    letter = Math.min(36, Math.max(8, letter));
    var breedte = Number(ruw.breedte);
    if (!isFinite(breedte)) breedte = 220;
    var hoogte = Number(ruw.hoogte);
    if (!isFinite(hoogte)) hoogte = letter * REGEL + 10;
    return {
      id: typeof ruw.id === "string" && ruw.id ? ruw.id : nieuwId(),
      pagina: Math.max(1, Math.round(pagina)),
      x: x,
      y: y,
      breedte: Math.max(48, breedte),
      hoogte: Math.max(letter * REGEL + 6, hoogte),
      letter: letter,
      tekst: typeof ruw.tekst === "string" ? ruw.tekst : ""
    };
  }

  function nieuwId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function openBestand(file) {
    zetMelding("Bezig met openen…");
    var lezer = new FileReader();
    lezer.onload = function () {
      openBytes(new Uint8Array(lezer.result), file.name || "blad.pdf");
    };
    lezer.onerror = function () {
      zetMelding("Dit bestand kon niet worden gelezen.");
    };
    lezer.readAsArrayBuffer(file);
  }

  async function openBytes(bytes, naam) {
    var token = ++openToken;
    var userBytes = kopie(bytes);
    var bron = userBytes;
    var meta = null;
    kanOpslaan = true;
    try {
      var doc = await PDFLib.PDFDocument.load(kopie(userBytes), { updateMetadata: false });
      if (token !== openToken) return;
      var bijlagen = leesBijlagen(doc);
      if (bijlagen[BIJLAGE_JSON]) {
        meta = leesMeta(bijlagen[BIJLAGE_JSON]);
        if (meta && bijlagen[BIJLAGE_BRON] && bijlagen[BIJLAGE_BRON][0] === 0x25) {
          bron = kopie(bijlagen[BIJLAGE_BRON]);
        } else if (!meta) {
          bron = userBytes;
        }
      }
    } catch (err) {
      if (token !== openToken) return;
      if (isVersleuteld(err)) {
        zetMelding("Dit PDF heeft een wachtwoord. Kies een blad zonder slot.");
        return;
      }
      kanOpslaan = false;
    }

    var xfa = false;
    var veldData = [];
    try {
      var bronDoc = await PDFLib.PDFDocument.load(kopie(bron), { updateMetadata: false });
      if (token !== openToken) return;
      xfa = heeftXfa(bronDoc);
      if (!xfa) veldData = leesVelden(bronDoc, meta && meta.velden);
    } catch (err) {
      if (isVersleuteld(err)) {
        zetMelding("Dit PDF heeft een wachtwoord. Kies een blad zonder slot.");
        return;
      }
      kanOpslaan = false;
    }

    try {
      if (huidigDoc) {
        huidigDoc.destroy();
        huidigDoc = null;
      }
      var taak = pdfjsLib.getDocument(pdfOpties(kopie(bron)));
      var pdf = await taak.promise;
      if (token !== openToken) {
        pdf.destroy();
        return;
      }
      huidigDoc = pdf;
    } catch (err) {
      if (token !== openToken) return;
      if (isVersleuteld(err)) {
        zetMelding("Dit PDF heeft een wachtwoord. Kies een blad zonder slot.");
      } else {
        zetMelding("Dit is geen leesbaar PDF.");
      }
      return;
    }

    bronBytes = bron;
    origineleNaam = naam;
    zoomFactor = 1;
    gewijzigd = false;
    vervangenTekens = false;
    gekozen = null;
    vakken = [];
    velden = [];
    toonEditor(true);
    naamEl.textContent = voorstelNaam(origineleNaam);
    bouwPaginas(meta);
    veldData = veldData.filter(function (veld) {
      return veld.pagina >= 1 && veld.pagina <= paginas.length;
    });
    velden = veldData;
    await tekenPaginas();
    if (token !== openToken) return;
    for (var i = 0; i < vakken.length; i++) bouwVak(vakken[i]);
    for (var j = 0; j < velden.length; j++) bouwVeld(velden[j]);
    if (!kanOpslaan) {
      zetMelding("Dit blad is te zien, maar opslaan lukt niet met dit PDF.");
    } else if (xfa) {
      zetMelding("Dit formulier kan hier niet worden ingevuld. Tekstvakken werken wel.");
    } else if (velden.length) {
      zetMelding("Dit blad heeft invulvelden. Die kun je ook invullen.");
    } else {
      zetMelding("");
    }
  }

  function heeftXfa(pdfDoc) {
    var acro = pdfDoc.catalog.lookupMaybe(PDFLib.PDFName.of("AcroForm"), PDFLib.PDFDict);
    return !!(acro && acro.has(PDFLib.PDFName.of("XFA")));
  }

  function leesVelden(pdfDoc, opgeslagen) {
    if (heeftXfa(pdfDoc)) return [];
    var acro = pdfDoc.catalog.lookupMaybe(PDFLib.PDFName.of("AcroForm"), PDFLib.PDFDict);
    if (!acro) return [];
    var form;
    try {
      form = pdfDoc.getForm();
    } catch (e) {
      return [];
    }
    var uit = [];
    var fields = [];
    try {
      fields = form.getFields();
    } catch (e) {
      return [];
    }
    for (var i = 0; i < fields.length; i++) {
      try {
        uit = uit.concat(veldenVan(pdfDoc, fields[i], opgeslagen || {}));
      } catch (e) {
        /* een veld dat pdf-lib niet kent slaan we over */
      }
    }
    return uit;
  }

  function veldenVan(pdfDoc, field, opgeslagen) {
    var naam = field.getName();
    var alleenLezen = false;
    try { alleenLezen = field.isReadOnly(); } catch (e) { alleenLezen = false; }
    var heeft = Object.prototype.hasOwnProperty.call(opgeslagen, naam);
    var bewaard = heeft ? opgeslagen[naam] : undefined;
    if (field instanceof PDFLib.PDFTextField) return tekstVelden(pdfDoc, field, naam, alleenLezen, bewaard);
    if (field instanceof PDFLib.PDFCheckBox) return vinkVelden(pdfDoc, field, naam, alleenLezen, bewaard);
    if (field instanceof PDFLib.PDFDropdown) return keuzeVelden(pdfDoc, field, naam, alleenLezen, bewaard, false);
    if (field instanceof PDFLib.PDFOptionList) return keuzeVelden(pdfDoc, field, naam, alleenLezen, bewaard, true);
    if (field instanceof PDFLib.PDFRadioGroup) return radioVelden(pdfDoc, field, naam, alleenLezen, bewaard);
    if (field instanceof PDFLib.PDFSignature) return handVelden(pdfDoc, field, naam);
    return [];
  }

  function widgets(field) {
    return field.acroField.getWidgets();
  }

  function paginaVanWidget(pdfDoc, widget) {
    var pages = pdfDoc.getPages();
    var pref = widget.P && widget.P();
    var i;
    if (pref) {
      for (i = 0; i < pages.length; i++) {
        if (pages[i].ref === pref) return i + 1;
      }
    }
    for (i = 0; i < pages.length; i++) {
      var annots = pages[i].node.Annots();
      if (!annots) continue;
      for (var j = 0; j < annots.size(); j++) {
        if (annots.lookup(j) === widget.dict) return i + 1;
      }
    }
    return 1;
  }

  function rectVan(widget) {
    var r = widget.getRectangle();
    return {
      x: r.x,
      y: r.y,
      breedte: Math.abs(r.width) || 12,
      hoogte: Math.abs(r.height) || 12
    };
  }

  function tekstVelden(pdfDoc, field, naam, alleenLezen, bewaard) {
    var tekst = "";
    try { tekst = field.getText() || ""; } catch (e) { tekst = ""; }
    if (typeof bewaard === "string") tekst = bewaard;
    var letter = 12;
    try {
      var n = field.getFontSize();
      if (typeof n === "number" && n > 0) letter = n;
    } catch (e) { /* standaard */ }
    var multi = false;
    try { multi = field.isMultiline(); } catch (e) { multi = false; }
    var max = 0;
    try { max = field.getMaxLength() || 0; } catch (e) { max = 0; }
    var wachtwoord = false;
    try { wachtwoord = field.isPassword(); } catch (e) { wachtwoord = false; }
    var lijst = widgets(field);
    var uit = [];
    for (var i = 0; i < lijst.length; i++) {
      var rect = rectVan(lijst[i]);
      uit.push({
        soort: "tekst",
        naam: naam,
        waarde: tekst,
        letter: letter,
        multi: multi || rect.hoogte > 28,
        max: max,
        wachtwoord: wachtwoord,
        alleenLezen: alleenLezen,
        pagina: paginaVanWidget(pdfDoc, lijst[i]),
        x: rect.x,
        y: rect.y,
        breedte: rect.breedte,
        hoogte: rect.hoogte
      });
    }
    return uit;
  }

  function vinkVelden(pdfDoc, field, naam, alleenLezen, bewaard) {
    var aan = false;
    try { aan = field.isChecked(); } catch (e) { aan = false; }
    if (typeof bewaard === "boolean") aan = bewaard;
    var lijst = widgets(field);
    var uit = [];
    for (var i = 0; i < lijst.length; i++) {
      var rect = rectVan(lijst[i]);
      uit.push({
        soort: "vink",
        naam: naam,
        waarde: aan,
        alleenLezen: alleenLezen,
        pagina: paginaVanWidget(pdfDoc, lijst[i]),
        x: rect.x,
        y: rect.y,
        breedte: rect.breedte,
        hoogte: rect.hoogte
      });
    }
    return uit;
  }

  function keuzeVelden(pdfDoc, field, naam, alleenLezen, bewaard, lijst) {
    var opties = [];
    try { opties = field.getOptions(); } catch (e) { opties = []; }
    var gekozenWaarde = lijst ? [] : "";
    try {
      var sel = field.getSelected() || [];
      gekozenWaarde = lijst ? sel.slice() : (sel[0] || "");
    } catch (e) { /* leeg */ }
    if (lijst && Array.isArray(bewaard)) gekozenWaarde = bewaard.map(String);
    if (!lijst && typeof bewaard === "string") gekozenWaarde = bewaard;
    var widgetsLijst = widgets(field);
    var uit = [];
    for (var i = 0; i < widgetsLijst.length; i++) {
      var rect = rectVan(widgetsLijst[i]);
      uit.push({
        soort: lijst ? "lijst" : "keuze",
        naam: naam,
        waarde: gekozenWaarde,
        opties: opties.slice(),
        alleenLezen: alleenLezen,
        pagina: paginaVanWidget(pdfDoc, widgetsLijst[i]),
        x: rect.x,
        y: rect.y,
        breedte: rect.breedte,
        hoogte: rect.hoogte
      });
    }
    return uit;
  }

  function radioVelden(pdfDoc, field, naam, alleenLezen, bewaard) {
    var opties = [];
    try { opties = field.getOptions(); } catch (e) { opties = []; }
    var gekozenOptie = "";
    try { gekozenOptie = field.getSelected() || ""; } catch (e) { gekozenOptie = ""; }
    if (typeof bewaard === "string") gekozenOptie = bewaard;
    var lijst = widgets(field);
    var uit = [];
    for (var i = 0; i < lijst.length; i++) {
      var on = "";
      try {
        var onName = lijst[i].getOnValue();
        if (onName) on = onName.decodeText();
      } catch (e) { on = ""; }
      var optie = opties[i] || on;
      if (on && opties.indexOf(on) !== -1) optie = on;
      var rect = rectVan(lijst[i]);
      uit.push({
        soort: "radio",
        naam: naam,
        optie: optie,
        waarde: gekozenOptie,
        alleenLezen: alleenLezen,
        pagina: paginaVanWidget(pdfDoc, lijst[i]),
        x: rect.x,
        y: rect.y,
        breedte: rect.breedte,
        hoogte: rect.hoogte
      });
    }
    return uit;
  }

  function handVelden(pdfDoc, field, naam) {
    var lijst = widgets(field);
    var uit = [];
    for (var i = 0; i < lijst.length; i++) {
      var rect = rectVan(lijst[i]);
      uit.push({
        soort: "hand",
        naam: naam,
        pagina: paginaVanWidget(pdfDoc, lijst[i]),
        x: rect.x,
        y: rect.y,
        breedte: rect.breedte,
        hoogte: rect.hoogte
      });
    }
    return uit;
  }

  function bouwPaginas(meta) {
    werkEl.replaceChildren();
    paginas = [];
    var tip = document.createElement("p");
    tip.className = "tip";
    tip.textContent = "Klik op het blad om te typen. Versleep een vak aan Verplaats. A− en A+ veranderen de lettergrootte.";
    werkEl.appendChild(tip);
    var aantal = huidigDoc.numPages;
    for (var i = 1; i <= aantal; i++) {
      var sect = document.createElement("section");
      sect.className = "blad";
      sect.dataset.pagina = String(i);
      var label = document.createElement("p");
      label.className = "pagina-label";
      label.textContent = "Pagina " + i + " van " + aantal;
      var binnen = document.createElement("div");
      binnen.className = "binnen";
      var canvas = document.createElement("canvas");
      var laag = document.createElement("div");
      laag.className = "laag";
      laag.setAttribute("aria-label", "Pagina " + i + ". Klik om te typen.");
      binnen.append(canvas, laag);
      sect.append(label, binnen);
      werkEl.appendChild(sect);
      var pagina = { nummer: i, canvas: canvas, laag: laag, pdfPage: null, viewport: null, view: null, renderTask: null };
      paginas.push(pagina);
      laag.addEventListener("click", maakKlik(pagina));
    }
    vakken = [];
    if (meta && meta.vakken) {
      for (var v = 0; v < meta.vakken.length; v++) {
        if (meta.vakken[v].pagina >= 1 && meta.vakken[v].pagina <= aantal) vakken.push(meta.vakken[v]);
      }
    }
  }

  function maakKlik(pagina) {
    return function (e) {
      if (e.target !== pagina.laag || !pagina.viewport) return;
      var rect = pagina.laag.getBoundingClientRect();
      var punt = pagina.viewport.convertToPdfPoint(e.clientX - rect.left, e.clientY - rect.top);
      var letter = 14;
      var hoogte = letter * REGEL + 10;
      var view = pagina.view;
      var maxB = Math.max(80, view[2] - view[0] - 16);
      var vak = {
        id: nieuwId(),
        pagina: pagina.nummer,
        x: punt[0],
        y: punt[1] - hoogte,
        breedte: Math.min(220, maxB),
        hoogte: hoogte,
        letter: letter,
        tekst: ""
      };
      klemPositie(vak, pagina);
      vakken.push(vak);
      bouwVak(vak);
      selecteer(vak);
      vak.el.querySelector("textarea").focus();
      gewijzigd = true;
    };
  }

  function berekenSchaal() {
    if (!paginas.length || !paginas[0].pdfPage) return 1;
    var stijl = window.getComputedStyle(werkEl);
    var ruimte = werkEl.clientWidth - parseFloat(stijl.paddingLeft) - parseFloat(stijl.paddingRight) - 4;
    if (ruimte < 40) return 1;
    var basis = paginas[0].pdfPage.getViewport({ scale: 1 }).width;
    var passend = Math.min(ruimte / basis, 1.45);
    return Math.min(2.6, Math.max(0.35, passend * zoomFactor));
  }

  async function tekenPaginas() {
    if (tekenBezig) {
      tekenNogEen = true;
      return;
    }
    tekenBezig = true;
    try {
      do {
        tekenNogEen = false;
        await tekenNu();
      } while (tekenNogEen);
    } finally {
      tekenBezig = false;
    }
  }

  async function tekenNu() {
    if (!huidigDoc || !paginas.length) return;
    var schaal = berekenSchaal();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (var i = 0; i < paginas.length; i++) {
      var p = paginas[i];
      if (!p.pdfPage) p.pdfPage = await huidigDoc.getPage(p.nummer);
      p.view = p.pdfPage.view;
      var viewport = p.pdfPage.getViewport({ scale: schaal });
      p.viewport = viewport;
      var canvas = p.canvas;
      var ctx = canvas.getContext("2d", { alpha: false });
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = viewport.width + "px";
      canvas.style.height = viewport.height + "px";
      p.laag.style.width = viewport.width + "px";
      p.laag.style.height = viewport.height + "px";
      var transform = dpr === 1 ? null : [dpr, 0, 0, dpr, 0, 0];
      try {
        await p.pdfPage.render({ canvasContext: ctx, viewport: viewport, transform: transform }).promise;
      } catch (err) {
        zetMelding("Een pagina kon niet worden getekend.");
        return;
      }
    }
    for (var v = 0; v < vakken.length; v++) if (vakken[v].el) legVak(vakken[v]);
    for (var f = 0; f < velden.length; f++) if (velden[f].el) legVeld(velden[f]);
  }

  function pxPerPdf(viewport) {
    var a = viewport.convertToPdfPoint(0, 0);
    var b = viewport.convertToPdfPoint(100, 0);
    var perCss = Math.abs(b[0] - a[0]) / 100;
    if (!perCss) return viewport.scale || 1;
    return 1 / perCss;
  }

  function rectNaarCss(viewport, x, y, w, h) {
    var hoek = viewport.convertToViewportRectangle([x, y, x + w, y + h]);
    var left = Math.min(hoek[0], hoek[2]);
    var top = Math.min(hoek[1], hoek[3]);
    return {
      left: left,
      top: top,
      width: Math.abs(hoek[2] - hoek[0]),
      height: Math.abs(hoek[3] - hoek[1])
    };
  }

  function pdfDelta(viewport, dx, dy) {
    var a = viewport.convertToPdfPoint(0, 0);
    var b = viewport.convertToPdfPoint(dx, dy);
    return { x: b[0] - a[0], y: b[1] - a[1] };
  }

  function paginaObj(nummer) {
    return paginas[nummer - 1] || null;
  }

  function klemPositie(vak, pagina) {
    var view = pagina.view;
    if (!view) return;
    var x0 = view[0];
    var y0 = view[1];
    var x1 = view[2];
    var y1 = view[3];
    var maxB = Math.max(48, x1 - x0 - 8);
    vak.breedte = Math.min(Math.max(48, vak.breedte), maxB);
    vak.hoogte = Math.max(vak.letter * REGEL + 6, vak.hoogte);
    if (vak.x < x0 + 2) vak.x = x0 + 2;
    if (vak.x + vak.breedte > x1 - 2) vak.x = Math.max(x0 + 2, x1 - 2 - vak.breedte);
    if (vak.hoogte >= y1 - y0 - 4) {
      vak.y = y1 - vak.hoogte;
    } else {
      if (vak.y < y0 + 2) vak.y = y0 + 2;
      if (vak.y + vak.hoogte > y1 - 2) vak.y = y1 - 2 - vak.hoogte;
    }
  }

  function bouwVak(vak) {
    var pagina = paginaObj(vak.pagina);
    if (!pagina) return;
    var el = document.createElement("div");
    el.className = "vak";
    el.dataset.id = vak.id;
    var balk = document.createElement("div");
    balk.className = "balk";
    balk.append(
      knop("sleep", "Verplaats", "Verplaats"),
      knop("kleiner", "A−", "Kleiner"),
      letterSpan(),
      knop("groter", "A+", "Groter"),
      knop("weg", "Wis", "Wis")
    );
    var ta = document.createElement("textarea");
    ta.setAttribute("aria-label", "Tekst op pagina " + vak.pagina);
    ta.autocomplete = "off";
    ta.spellcheck = true;
    ta.value = vak.tekst;
    var rand = document.createElement("button");
    rand.type = "button";
    rand.className = "rand";
    rand.setAttribute("aria-label", "Breder");
    el.append(balk, ta, rand);
    pagina.laag.appendChild(el);
    vak.el = el;
    ta.addEventListener("focus", function () { selecteer(vak); });
    ta.addEventListener("input", function () {
      vak.tekst = ta.value;
      gewijzigd = true;
      pasHoogte(vak);
    });
    balk.addEventListener("mousedown", function (e) { e.preventDefault(); });
    balk.querySelector(".sleep").addEventListener("pointerdown", function (e) { startSleep(e, vak); });
    balk.querySelector(".kleiner").addEventListener("click", function (e) {
      e.stopPropagation();
      zetLetter(vak, vak.letter - 1);
    });
    balk.querySelector(".groter").addEventListener("click", function (e) {
      e.stopPropagation();
      zetLetter(vak, vak.letter + 1);
    });
    balk.querySelector(".weg").addEventListener("click", function (e) {
      e.stopPropagation();
      wisVak(vak);
    });
    rand.addEventListener("pointerdown", function (e) { startBreedte(e, vak); });
    legVak(vak);
    pasHoogte(vak);
  }

  function knop(cls, label, aria) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = label;
    b.setAttribute("aria-label", aria);
    return b;
  }

  function letterSpan() {
    var s = document.createElement("span");
    s.className = "letter";
    return s;
  }

  function legVak(vak) {
    var pagina = paginaObj(vak.pagina);
    if (!pagina || !pagina.viewport || !vak.el) return;
    var css = rectNaarCss(pagina.viewport, vak.x, vak.y, vak.breedte, vak.hoogte);
    var el = vak.el;
    el.style.left = css.left + "px";
    el.style.top = css.top + "px";
    el.style.width = Math.max(8, css.width) + "px";
    el.style.height = Math.max(8, css.height) + "px";
    el.dataset.letter = String(Math.round(vak.letter));
    el.classList.toggle("balk-onder", css.top < 42);
    var px = css.width / vak.breedte || pxPerPdf(pagina.viewport);
    var ta = el.querySelector("textarea");
    ta.style.fontSize = (vak.letter * px) + "px";
    ta.style.padding = (3 * px) + "px " + (PAD * px) + "px";
    ta.style.lineHeight = String(REGEL);
    ta.style.height = "100%";
    el.querySelector(".letter").textContent = String(Math.round(vak.letter));
  }

  function pasHoogte(vak) {
    var pagina = paginaObj(vak.pagina);
    if (!pagina || !pagina.viewport || !vak.el) return;
    var px = pxPerPdf(pagina.viewport);
    var ta = vak.el.querySelector("textarea");
    ta.style.fontSize = (vak.letter * px) + "px";
    ta.style.padding = (3 * px) + "px " + (PAD * px) + "px";
    ta.style.lineHeight = String(REGEL);
    ta.style.height = "auto";
    vak.el.style.height = "auto";
    var nodig = Math.max(ta.scrollHeight, (vak.letter * REGEL + 8) * px);
    var top = vak.y + vak.hoogte;
    vak.hoogte = nodig / px;
    vak.y = top - vak.hoogte;
    legVak(vak);
  }

  function zetLetter(vak, letter) {
    var top = vak.y + vak.hoogte;
    vak.letter = Math.min(36, Math.max(8, letter));
    vak.hoogte = Math.max(vak.hoogte, vak.letter * REGEL + 8);
    vak.y = top - vak.hoogte;
    gewijzigd = true;
    pasHoogte(vak);
    selecteer(vak);
  }

  function wisVak(vak) {
    vakken = vakken.filter(function (v) { return v !== vak; });
    if (vak.el) vak.el.remove();
    if (gekozen === vak) gekozen = null;
    gewijzigd = true;
  }

  function selecteer(vak) {
    gekozen = vak;
    for (var i = 0; i < vakken.length; i++) {
      if (vakken[i].el) vakken[i].el.classList.toggle("aan", vakken[i] === vak);
    }
  }

  function startSleep(e, vak) {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    selecteer(vak);
    var pagina = paginaObj(vak.pagina);
    var start = { x: e.clientX, y: e.clientY, vx: vak.x, vy: vak.y };
    function move(ev) {
      var d = pdfDelta(pagina.viewport, ev.clientX - start.x, ev.clientY - start.y);
      vak.x = start.vx + d.x;
      vak.y = start.vy + d.y;
      klemPositie(vak, pagina);
      legVak(vak);
    }
    function up() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      gewijzigd = true;
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function startBreedte(e, vak) {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    selecteer(vak);
    var pagina = paginaObj(vak.pagina);
    var start = { x: e.clientX, b: vak.breedte };
    function move(ev) {
      var d = pdfDelta(pagina.viewport, ev.clientX - start.x, 0);
      vak.breedte = start.b + d.x;
      klemPositie(vak, pagina);
      legVak(vak);
      pasHoogte(vak);
    }
    function up() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      gewijzigd = true;
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function bouwVeld(veld) {
    var pagina = paginaObj(veld.pagina);
    if (!pagina) return;
    var el;
    if (veld.soort === "tekst") el = maakTekstVeld(veld);
    else if (veld.soort === "vink") el = maakVink(veld);
    else if (veld.soort === "keuze" || veld.soort === "lijst") el = maakKeuze(veld);
    else if (veld.soort === "radio") el = maakRadio(veld);
    else {
      el = document.createElement("div");
      el.className = "veld-hand";
      el.textContent = "Handtekening";
    }
    el.dataset.naam = veld.naam;
    pagina.laag.appendChild(el);
    veld.el = el;
    legVeld(veld);
  }

  function maakTekstVeld(veld) {
    var input = veld.multi ? document.createElement("textarea") : document.createElement("input");
    if (!veld.multi) {
      input.type = veld.wachtwoord ? "password" : "text";
    }
    input.className = "veld-tekst";
    input.autocomplete = "off";
    input.value = veld.waarde || "";
    input.disabled = !!veld.alleenLezen;
    if (veld.max) input.maxLength = veld.max;
    input.setAttribute("aria-label", veld.naam);
    input.addEventListener("input", function () {
      var tekst = input.value;
      for (var i = 0; i < velden.length; i++) {
        if (velden[i].soort === "tekst" && velden[i].naam === veld.naam) {
          velden[i].waarde = tekst;
          if (velden[i].input && velden[i].input !== input) velden[i].input.value = tekst;
        }
      }
      gewijzigd = true;
    });
    veld.input = input;
    return input;
  }

  function maakVink(veld) {
    var label = document.createElement("label");
    label.className = "veld-vink";
    var input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !!veld.waarde;
    input.disabled = !!veld.alleenLezen;
    input.setAttribute("aria-label", veld.naam);
    input.addEventListener("change", function () {
      for (var i = 0; i < velden.length; i++) {
        if (velden[i].soort === "vink" && velden[i].naam === veld.naam) {
          velden[i].waarde = input.checked;
          if (velden[i].input) velden[i].input.checked = input.checked;
        }
      }
      gewijzigd = true;
    });
    label.appendChild(input);
    veld.input = input;
    return label;
  }

  function maakKeuze(veld) {
    var select = document.createElement("select");
    select.className = "veld-keuze";
    select.disabled = !!veld.alleenLezen;
    select.multiple = veld.soort === "lijst";
    select.setAttribute("aria-label", veld.naam);
    if (veld.soort !== "lijst") {
      var leeg = document.createElement("option");
      leeg.value = "";
      leeg.textContent = "—";
      select.appendChild(leeg);
    }
    var opties = veld.opties || [];
    for (var i = 0; i < opties.length; i++) {
      var opt = document.createElement("option");
      opt.value = opties[i];
      opt.textContent = opties[i];
      select.appendChild(opt);
    }
    if (veld.soort === "lijst" && Array.isArray(veld.waarde)) {
      for (var o = 0; o < select.options.length; o++) {
        select.options[o].selected = veld.waarde.indexOf(select.options[o].value) !== -1;
      }
    } else {
      select.value = typeof veld.waarde === "string" ? veld.waarde : "";
    }
    select.addEventListener("change", function () {
      var waarde = veld.soort === "lijst"
        ? Array.prototype.map.call(select.selectedOptions, function (opt) { return opt.value; })
        : select.value;
      for (var n = 0; n < velden.length; n++) {
        if (velden[n].naam === veld.naam && velden[n].soort === veld.soort) {
          velden[n].waarde = waarde;
          if (velden[n].input && velden[n].input !== select) {
            if (veld.soort === "lijst") {
              var gekozenLijst = waarde;
              for (var k = 0; k < velden[n].input.options.length; k++) {
                velden[n].input.options[k].selected = gekozenLijst.indexOf(velden[n].input.options[k].value) !== -1;
              }
            } else {
              velden[n].input.value = waarde;
            }
          }
        }
      }
      gewijzigd = true;
    });
    veld.input = select;
    return select;
  }

  function maakRadio(veld) {
    var label = document.createElement("label");
    label.className = "veld-radio";
    var input = document.createElement("input");
    input.type = "radio";
    input.name = "klad-radio-" + veld.naam;
    input.checked = veld.waarde === veld.optie && veld.optie !== "";
    input.disabled = !!veld.alleenLezen;
    input.setAttribute("aria-label", veld.naam + " " + veld.optie);
    input.addEventListener("change", function () {
      if (!input.checked) return;
      for (var i = 0; i < velden.length; i++) {
        if (velden[i].soort === "radio" && velden[i].naam === veld.naam) {
          velden[i].waarde = veld.optie;
          if (velden[i].input) velden[i].input.checked = velden[i].optie === veld.optie;
        }
      }
      gewijzigd = true;
    });
    label.appendChild(input);
    veld.input = input;
    return label;
  }

  function legVeld(veld) {
    var pagina = paginaObj(veld.pagina);
    if (!pagina || !pagina.viewport || !veld.el) return;
    var css = rectNaarCss(pagina.viewport, veld.x, veld.y, veld.breedte, veld.hoogte);
    var el = veld.el;
    el.style.left = css.left + "px";
    el.style.top = css.top + "px";
    el.style.width = Math.max(8, css.width) + "px";
    el.style.height = Math.max(8, css.height) + "px";
    if (veld.soort === "tekst" && veld.input) {
      var px = css.width / veld.breedte || pxPerPdf(pagina.viewport);
      veld.input.style.fontSize = ((veld.letter || 12) * px) + "px";
    }
  }

  function toonEditor(aan) {
    startEl.hidden = aan;
    werkEl.hidden = !aan;
    document.getElementById("opslaan").hidden = !aan;
    document.getElementById("ander").hidden = !aan;
    document.getElementById("zoom").hidden = !aan;
    naamEl.hidden = !aan;
  }

  function waardenVelden() {
    var uit = {};
    var gezien = {};
    for (var i = 0; i < velden.length; i++) {
      var veld = velden[i];
      if (veld.soort === "hand" || gezien[veld.naam]) continue;
      gezien[veld.naam] = true;
      uit[veld.naam] = veld.waarde;
    }
    return uit;
  }

  function schoonTekst(tekst, tekens) {
    var uit = "";
    var vervangen = false;
    var bron = String(tekst || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    for (var i = 0; i < bron.length; i++) {
      var ch = bron[i];
      var cp = bron.codePointAt(i);
      if (cp > 0xffff) i++;
      if (ch === "\n") {
        uit += "\n";
        continue;
      }
      if (ch === "\t") {
        uit += " ";
        continue;
      }
      var teken = String.fromCodePoint(cp);
      if (tekens.has(cp)) uit += teken;
      else {
        uit += "?";
        vervangen = true;
      }
    }
    return { tekst: uit, vervangen: vervangen };
  }

  function breekRegels(tekst, font, size, maxWidth) {
    var regels = [];
    var stukken = String(tekst || "").split("\n");
    for (var s = 0; s < stukken.length; s++) {
      var stuk = stukken[s];
      if (stuk === "") {
        regels.push("");
        continue;
      }
      var woorden = stuk.split(/(\s+)/);
      var lijn = "";
      for (var w = 0; w < woorden.length; w++) {
        var woord = woorden[w];
        if (!woord) continue;
        var probeer = lijn + woord;
        if (lijn && font.widthOfTextAtSize(probeer, size) > maxWidth) {
          regels.push(lijn.replace(/\s+$/, ""));
          lijn = woord.trim();
          if (!lijn) lijn = "";
        } else {
          lijn = probeer;
        }
      }
      regels.push(lijn.replace(/\s+$/, ""));
    }
    return regels;
  }

  async function slaOp() {
    if (!bronBytes) return;
    var knopOpslaan = document.getElementById("opslaan");
    knopOpslaan.disabled = true;
    zetMelding("Bezig met opslaan…");
    try {
      var doc = await PDFLib.PDFDocument.load(kopie(bronBytes), { updateMetadata: false });
      var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
      var tekens = new Set(font.getCharacterSet());
      vervangenTekens = false;
      if (!heeftXfa(doc) && doc.catalog.lookupMaybe(PDFLib.PDFName.of("AcroForm"), PDFLib.PDFDict)) {
        try {
          pasVeldenToe(doc.getForm(), font, tekens);
          doc.getForm().updateFieldAppearances(font);
        } catch (e) {
          /* de tekstvakken worden nog wel getekend */
        }
      }
      var pages = doc.getPages();
      for (var i = 0; i < vakken.length; i++) {
        tekenVak(pages, vakken[i], font, tekens);
      }
      var json = JSON.stringify({
        v: 1,
        vakken: vakken.map(function (vak) {
          return {
            id: vak.id,
            pagina: vak.pagina,
            x: rond(vak.x),
            y: rond(vak.y),
            breedte: rond(vak.breedte),
            hoogte: rond(vak.hoogte),
            letter: rond(vak.letter),
            tekst: vak.tekst
          };
        }),
        velden: waardenVelden()
      });
      await doc.attach(new TextEncoder().encode(json), BIJLAGE_JSON, {
        mimeType: "application/json",
        description: "Tekstvakken van het kladblok"
      });
      await doc.attach(kopie(bronBytes), BIJLAGE_BRON, {
        mimeType: "application/pdf",
        description: "Ongewijzigd blad voor het kladblok"
      });
      var bytes = await doc.save({ updateFieldAppearances: false });
      var naam = voorstelNaam(origineleNaam);
      download(bytes, naam);
      gewijzigd = false;
      naamEl.textContent = naam;
      zetMelding(vervangenTekens
        ? "Opgeslagen. Sommige tekens zijn vervangen. Het lettertype kent ze niet. Zet het bestand vanuit je downloads in je map."
        : "Opgeslagen. Zet het bestand vanuit je downloads in je map.");
    } catch (err) {
      if (isVersleuteld(err)) zetMelding("Dit PDF heeft een wachtwoord. Opslaan lukt niet.");
      else zetMelding("Opslaan lukte niet.");
    } finally {
      knopOpslaan.disabled = false;
    }
  }

  function rond(n) {
    return Math.round(n * 100) / 100;
  }

  function pasVeldenToe(form, font, tekens) {
    var gezien = {};
    for (var i = 0; i < velden.length; i++) {
      var veld = velden[i];
      if (veld.soort === "hand" || gezien[veld.naam]) continue;
      gezien[veld.naam] = true;
      var field = null;
      try { field = form.getField(veld.naam); } catch (e) { continue; }
      if (!field || field.isReadOnly()) continue;
      try {
        if (field instanceof PDFLib.PDFTextField) {
          var schoon = schoonTekst(veld.waarde || "", tekens);
          if (schoon.vervangen) vervangenTekens = true;
          var tekst = schoon.tekst;
          if (!field.isMultiline()) tekst = tekst.replace(/\n/g, " ");
          var max = field.getMaxLength();
          if (max && tekst.length > max) tekst = tekst.slice(0, max);
          field.setText(tekst);
        } else if (field instanceof PDFLib.PDFCheckBox) {
          if (veld.waarde) field.check();
          else field.uncheck();
        } else if (field instanceof PDFLib.PDFDropdown) {
          if (veld.waarde && field.getOptions().indexOf(veld.waarde) !== -1) field.select(veld.waarde);
          else field.clear();
        } else if (field instanceof PDFLib.PDFOptionList) {
          var lijst = Array.isArray(veld.waarde) ? veld.waarde : [];
          var geldig = field.getOptions();
          var gekozenLijst = lijst.filter(function (item) { return geldig.indexOf(item) !== -1; });
          if (gekozenLijst.length) field.select(gekozenLijst);
          else field.clear();
        } else if (field instanceof PDFLib.PDFRadioGroup) {
          if (veld.waarde && field.getOptions().indexOf(veld.waarde) !== -1) field.select(veld.waarde);
          else field.clear();
        }
      } catch (e) {
        /* dit veld blijft zoals het was */
      }
    }
  }

  function tekenVak(pages, vak, font, tekens) {
    var page = pages[vak.pagina - 1];
    if (!page || !String(vak.tekst || "").trim()) return;
    var schoon = schoonTekst(vak.tekst, tekens);
    if (schoon.vervangen) vervangenTekens = true;
    var size = vak.letter;
    var maxW = Math.max(10, vak.breedte - PAD * 2);
    var regels = breekRegels(schoon.tekst, font, size, maxW);
    var nodig = Math.max(vak.hoogte, regels.length * size * REGEL + 8);
    if (nodig > vak.hoogte + 0.5) {
      var top = vak.y + vak.hoogte;
      vak.hoogte = nodig;
      vak.y = top - nodig;
      if (vak.el) legVak(vak);
    }
    var baseline = vak.y + vak.hoogte - 3 - size * 0.8;
    for (var i = 0; i < regels.length; i++) {
      if (baseline < vak.y - size) break;
      if (regels[i]) {
        try {
          page.drawText(regels[i], {
            x: vak.x + PAD,
            y: baseline,
            size: size,
            font: font,
            color: PDFLib.rgb(0.1, 0.1, 0.1)
          });
        } catch (e) {
          vervangenTekens = true;
        }
      }
      baseline -= size * REGEL;
    }
  }

  function download(bytes, naam) {
    var blob = new Blob([bytes], { type: "application/pdf" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = naam;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 20000);
  }
})();
