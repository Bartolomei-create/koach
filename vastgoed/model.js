/* Vastgoed-kaarten. Zelfde vorm als koach-data.
   object: id, naam, adres, eenheden[]
   eenheid: id, objectId, naam
   verwijzing: id, doel, laag, label, plek, url, bijgewerkt, status
   financiering, polis, aanslag: id, label, objectIds[]
   Een veld dat hier niet bekend is, blijft staan. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Vastgoed = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const LAGEN = [
    { id: "contracten", naam: "Contracten en huur", kleur: "#1F3A5F" },
    { id: "belastingen", naam: "Belastingen", kleur: "#8F5A4A" },
    { id: "verzekering", naam: "Verzekering", kleur: "#1E7F4F" },
    { id: "financiering", naam: "Financiering", kleur: "#111111" },
    { id: "taxatie", naam: "Taxatie", kleur: "#6B5344" }
  ];
  const LAAG_IDS = LAGEN.map(l => l.id);
  const PLEKKEN = ["map", "bestand", "pagina"];
  const STATUSSEN = ["gekoppeld", "plek nog onbekend"];
  const GEDEELD_LAAG = { financieringen: "financiering", polissen: "verzekering", aanslagen: "belastingen" };

  function tekst(v) { return v == null ? "" : String(v); }
  function kopie(o) {
    if (!o || typeof o !== "object" || Array.isArray(o)) return {};
    const x = {};
    for (const k of Object.keys(o)) x[k] = o[k];
    return x;
  }
  function datumOfLeeg(v) { const s = tekst(v); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ""; }
  function lijst(v) { return Array.isArray(v) ? v : []; }
  function lijstGedeeld(bron, meervoud, enkelvoud) {
    const bronLijst = Array.isArray(bron[meervoud]) ? bron[meervoud] : (Array.isArray(bron[enkelvoud]) ? bron[enkelvoud] : []);
    return bronLijst.filter(v => v && typeof v === "object" && !Array.isArray(v));
  }

  function normObject(o) {
    const x = kopie(o);
    x.id = tekst(x.id);
    x.naam = tekst(x.naam);
    x.adres = tekst(x.adres);
    x.eenheden = lijst(o && o.eenheden).map(e => typeof e === "string" ? e : (e && typeof e === "object" ? tekst(e.id) : "")).filter(id => id !== "");
    return x;
  }
  function normEenheid(o) {
    const x = kopie(o);
    x.id = tekst(x.id);
    x.objectId = tekst(x.objectId);
    x.naam = tekst(x.naam);
    return x;
  }
  function normVerwijzing(o) {
    const x = kopie(o);
    x.id = tekst(x.id);
    x.doel = tekst(x.doel);
    x.laag = tekst(x.laag);
    x.label = tekst(x.label);
    x.plek = tekst(x.plek);
    x.url = tekst(x.url).trim();
    x.bijgewerkt = datumOfLeeg(x.bijgewerkt);
    x.status = STATUSSEN.includes(x.status) ? x.status : "plek nog onbekend";
    return x;
  }
  function normGedeeld(o) {
    const x = kopie(o);
    x.id = tekst(x.id);
    x.label = tekst(x.label);
    x.objectIds = lijst(o && o.objectIds).map(tekst).filter(id => id !== "");
    return x;
  }
  function samenEenheden(embedded, los) {
    const m = new Map();
    let losId = 0;
    for (const e of embedded.concat(los)) {
      if (!e || typeof e !== "object" || Array.isArray(e)) continue;
      const n = normEenheid(e);
      const sleutel = n.id || ("\0" + (++losId));
      const prev = m.get(n.id ? n.id : sleutel);
      m.set(n.id || sleutel, prev ? Object.assign({}, prev, n) : n);
    }
    return [...m.values()];
  }
  function normBord(raw) {
    const bron = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const x = kopie(bron);
    const embedded = [];
    x.objecten = lijst(bron.objecten).filter(o => o && typeof o === "object" && !Array.isArray(o)).map(o => {
      for (const e of lijst(o.eenheden)) {
        if (e && typeof e === "object" && !Array.isArray(e)) embedded.push(Object.assign({ objectId: tekst(o.id || e.objectId) }, e));
      }
      return normObject(o);
    });
    x.eenheden = samenEenheden(embedded, lijst(bron.eenheden).filter(e => e && typeof e === "object"));
    x.verwijzingen = lijst(bron.verwijzingen).filter(v => v && typeof v === "object" && !Array.isArray(v)).map(normVerwijzing);
    x.financieringen = lijstGedeeld(bron, "financieringen", "financiering").map(normGedeeld);
    x.polissen = lijstGedeeld(bron, "polissen", "polis").map(normGedeeld);
    x.aanslagen = lijstGedeeld(bron, "aanslagen", "aanslag").map(normGedeeld);
    return x;
  }

  function linkVan(v) {
    const url = typeof v.url === "string" ? v.url.trim() : "";
    if (!v || v.status !== "gekoppeld") return "";
    if (!/^https?:\/\//i.test(url)) return "";
    return url;
  }

  function vindObject(bord, id) { return (bord.objecten || []).find(o => o.id === id) || null; }
  function vindEenheid(bord, id) { return (bord.eenheden || []).find(e => e.id === id) || null; }

  function plaatVoor(bord, sel) {
    const eenheid = sel && sel.soort === "eenheid" ? vindEenheid(bord, sel.id) : null;
    const objectId = sel && sel.soort === "object" ? tekst(sel.id) : (eenheid ? eenheid.objectId : "");
    const object = vindObject(bord, objectId);
    const eenheden = (bord.eenheden || []).filter(e => e.objectId === objectId);
    const doelIds = new Set();
    if (sel && sel.soort === "object") {
      doelIds.add(objectId);
      for (const e of eenheden) doelIds.add(e.id);
    } else if (sel && sel.soort === "eenheid") {
      doelIds.add(tekst(sel.id));
      if (objectId) doelIds.add(objectId);
    }
    const naamVan = id => {
      if (id === objectId) return "Het pand";
      const e = eenheden.find(x => x.id === id);
      return e ? e.naam : id;
    };
    const gezien = new Set();
    const verwijzingen = [];
    for (const v of bord.verwijzingen || []) {
      if (!doelIds.has(v.doel) || (v.id && gezien.has(v.id))) continue;
      if (v.id) gezien.add(v.id);
      const rij = {
        id: v.id,
        doel: v.doel,
        laag: v.laag,
        label: v.label,
        plek: v.plek,
        href: linkVan(v),
        bijgewerkt: v.bijgewerkt,
        status: v.status,
        van: naamVan(v.doel)
      };
      if (Object.prototype.hasOwnProperty.call(v, "datum")) rij.datum = v.datum;
      verwijzingen.push(rij);
    }
    const hoort = lijst => (lijst || []).filter(g => (g.objectIds || []).includes(objectId));
    return {
      soort: sel ? sel.soort : "",
      id: sel ? tekst(sel.id) : "",
      objectId,
      titel: sel && sel.soort === "eenheid" ? (eenheid ? eenheid.naam : tekst(sel.id)) : (object ? object.naam : objectId),
      adres: object ? object.adres : "",
      objectNaam: object ? object.naam : "",
      eenheden: sel && sel.soort === "object" ? eenheden : [],
      verwijzingen,
      gedeeld: {
        financieringen: hoort(bord.financieringen),
        polissen: hoort(bord.polissen),
        aanslagen: hoort(bord.aanslagen)
      }
    };
  }

  return { LAGEN, LAAG_IDS, PLEKKEN, STATUSSEN, GEDEELD_LAAG, normBord, normObject, normEenheid, normVerwijzing, normGedeeld, linkVan, plaatVoor, vindObject, vindEenheid };
});
