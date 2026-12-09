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
  function heleUrl(v) {
    const url = tekst(v).trim();
    if (!/^https?:\/\//i.test(url)) return "";
    if (/[\s<>"']/.test(url)) return "";
    return url;
  }
  function delenVanTekst(s) {
    const bron = tekst(s);
    const re = /https?:\/\/[^\s<>"']+/gi;
    const out = [];
    let i = 0;
    for (const m of bron.matchAll(re)) {
      if (m.index > i) out.push({ soort: "tekst", tekst: bron.slice(i, m.index) });
      const rauw = m[0];
      const url = rauw.replace(/[.,);:]+$/, "");
      const href = heleUrl(url);
      if (href) {
        out.push({ soort: "link", tekst: href, url: href });
        if (rauw.length > url.length) out.push({ soort: "tekst", tekst: rauw.slice(url.length) });
      } else out.push({ soort: "tekst", tekst: rauw });
      i = m.index + rauw.length;
    }
    if (i < bron.length) out.push({ soort: "tekst", tekst: bron.slice(i) });
    if (!out.length) out.push({ soort: "tekst", tekst: "" });
    return out;
  }
  function normLinks(v) {
    return lijst(v).filter(item => item && typeof item === "object" && !Array.isArray(item)).map(item => {
      const x = kopie(item);
      x.label = tekst(item.label);
      x.url = tekst(item.url).trim();
      return x;
    });
  }
  function leesStaat(ruw) {
    const s = ruw && typeof ruw === "object" && !Array.isArray(ruw) ? ruw : {};
    const af = {};
    const herinnering = {};
    if (s.af && typeof s.af === "object" && !Array.isArray(s.af)) {
      for (const k of Object.keys(s.af)) if (s.af[k]) af[k] = true;
    }
    if (s.herinnering && typeof s.herinnering === "object" && !Array.isArray(s.herinnering)) {
      for (const k of Object.keys(s.herinnering)) if (s.herinnering[k]) herinnering[k] = true;
    }
    const vink = {};
    if (s.vink && typeof s.vink === "object" && !Array.isArray(s.vink)) {
      for (const k of Object.keys(s.vink)) vink[k] = !!s.vink[k];
    }
    return { af, herinnering, vink };
  }
  function zetVink(staat, sleutel, aan) {
    const s = leesStaat(staat);
    const id = tekst(sleutel);
    if (!id) return s;
    s.vink[id] = !!aan;
    return s;
  }
  function naSluiten(staat, id) {
    const s = leesStaat(staat);
    const sleutel = tekst(id);
    if (!sleutel || s.af[sleutel]) return s;
    s.herinnering[sleutel] = true;
    return s;
  }
  function vinkAf(staat, id) {
    const s = leesStaat(staat);
    const sleutel = tekst(id);
    if (!sleutel) return s;
    s.af[sleutel] = true;
    delete s.herinnering[sleutel];
    return s;
  }
  function haalAf(staat, id) {
    const s = leesStaat(staat);
    delete s.af[tekst(id)];
    return s;
  }
  function planDatum(bordStaat, onderdeelId) {
    const id = "vg-" + tekst(onderdeelId);
    const briefjes = bordStaat && Array.isArray(bordStaat.briefjes) ? bordStaat.briefjes : [];
    const b = briefjes.find(x => x && x.id === id);
    return b && b.plan ? datumOfLeeg(b.plan.date) : "";
  }
  function agendeer(bordStaat, onderdeel, titel, datum) {
    const bron = bordStaat && typeof bordStaat === "object" && !Array.isArray(bordStaat)
      ? JSON.parse(JSON.stringify(bordStaat))
      : { schema: "koach/4", instellingen: { bijgewerkt: 0 }, briefjes: [] };
    if (!Array.isArray(bron.briefjes)) bron.briefjes = [];
    const id = "vg-" + tekst(onderdeel && onderdeel.id);
    const date = datumOfLeeg(datum);
    const nu = Date.now();
    let b = bron.briefjes.find(x => x && x.id === id);
    if (!b) {
      b = {
        id, tekst: tekst(titel).slice(0, 500), lijn: "", soort: "bak", prio: 2,
        status: "open", archief: false, weg: false, bron: "bart", nieuw: false,
        notitie: "", notitieVan: "", toelichting: "", gemaakt: nu, bijgewerkt: nu,
        klaarOp: null, plan: null
      };
      bron.briefjes.push(b);
    }
    b.bijgewerkt = nu;
    b.plan = date ? { date, time: "09:00", dur: 30 } : null;
    if (titel) b.tekst = tekst(titel).slice(0, 500);
    return bron;
  }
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
    x.links = normLinks(o && o.links);
    return x;
  }
  function normEenheid(o) {
    const x = kopie(o);
    x.id = tekst(x.id);
    x.objectId = tekst(x.objectId);
    x.naam = tekst(x.naam);
    x.links = normLinks(o && o.links);
    return x;
  }
  function laagVan(naam) {
    const s = tekst(naam).toLowerCase();
    if (s.includes("contract")) return "contracten";
    if (s.includes("belast") || s.includes("water") || s.includes("ozb")) return "belastingen";
    if (s.includes("verzek")) return "verzekering";
    if (s.includes("financ")) return "financiering";
    if (s.includes("taxat")) return "taxatie";
    return "";
  }
  function mapHref(url) {
    const href = heleUrl(url);
    if (!href || /\/file\//i.test(href)) return "";
    return href;
  }
  function normOnderdeel(o) {
    const x = kopie(o);
    x.id = tekst(x.id);
    x.doel = tekst(x.doel);
    x.onderdeel = tekst(x.onderdeel);
    x.mapLink = tekst(x.mapLink).trim();
    x.herinneringDatum = datumOfLeeg(x.herinneringDatum);
    x.notitie = tekst(x.notitie);
    x.afgevinkt = x.afgevinkt === true;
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
    x.links = normLinks(o && o.links);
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
    x.onderdelen = lijst(bron.onderdelen).filter(v => v && typeof v === "object" && !Array.isArray(v)).map(normOnderdeel);
    x.financieringen = lijstGedeeld(bron, "financieringen", "financiering").map(normGedeeld);
    x.polissen = lijstGedeeld(bron, "polissen", "polis").map(normGedeeld);
    x.aanslagen = lijstGedeeld(bron, "aanslagen", "aanslag").map(normGedeeld);
    return x;
  }

  function linkVan(v) {
    if (!v || v.status !== "gekoppeld") return "";
    return heleUrl(v.url);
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
    const bronKaart = sel && sel.soort === "eenheid" ? eenheid : object;
    const links = normLinks(bronKaart && bronKaart.links).map(l => ({ label: l.label, url: l.url, href: heleUrl(l.url) }));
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
    const doelId = sel && sel.soort === "eenheid" ? tekst(sel.id) : objectId;
    const rang = { contracten: 0, belastingen: 1, verzekering: 2, financiering: 3, taxatie: 4 };
    const onderdelen = (bord.onderdelen || []).filter(o => o.doel === doelId).map(o => ({
      id: o.id,
      onderdeel: o.onderdeel,
      laag: laagVan(o.onderdeel),
      href: o.status && o.status !== "gekoppeld" ? "" : mapHref(o.mapLink),
      herinneringDatum: o.herinneringDatum,
      notitie: o.notitie,
      afgevinkt: o.afgevinkt === true
    })).sort((a, b) => (rang[a.laag] == null ? 9 : rang[a.laag]) - (rang[b.laag] == null ? 9 : rang[b.laag]) || (a.onderdeel < b.onderdeel ? -1 : a.onderdeel > b.onderdeel ? 1 : 0));
    const hoort = lijst => (lijst || []).filter(g => (g.objectIds || []).includes(objectId));
    return {
      soort: sel ? sel.soort : "",
      id: sel ? tekst(sel.id) : "",
      objectId,
      titel: sel && sel.soort === "eenheid" ? (eenheid ? eenheid.naam : tekst(sel.id)) : (object ? object.naam : objectId),
      adres: object ? object.adres : "",
      objectNaam: object ? object.naam : "",
      eenheden: sel && sel.soort === "object" ? eenheden : [],
      links,
      onderdelen,
      verwijzingen,
      gedeeld: {
        financieringen: hoort(bord.financieringen),
        polissen: hoort(bord.polissen),
        aanslagen: hoort(bord.aanslagen)
      }
    };
  }

  return { LAGEN, LAAG_IDS, PLEKKEN, STATUSSEN, GEDEELD_LAAG, normBord, normObject, normEenheid, normVerwijzing, normGedeeld, heleUrl, delenVanTekst, linkVan, plaatVoor, vindObject, vindEenheid, leesStaat, naSluiten, vinkAf, haalAf, zetVink, planDatum, agendeer };
});
