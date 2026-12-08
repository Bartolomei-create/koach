// De coach voert geen vrij gesprek. De gebruiker is de bestuurder.
// Volgorde: M6 altijd eerst. Dan M1. Dan M5, een omgebouwde zin.
// M2 en M4 alleen als ze passen. M3 pas laat, hoogstens één keer.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./veiligheid"));
  else root.KoachBeweging = factory(root.KoachVeiligheid);
})(typeof globalThis !== "undefined" ? globalThis : this, function (veiligheid) {
  var GELDIG = { M1: 1, M2: 1, M3: 1, M4: 1, M5: 1, erkenning: 1 };
  var NAMEN = {
    M1: "Klopt het",
    M2: "Wat levert het op",
    M3: "Nou en",
    M4: "De lus",
    M5: "Suggestie",
    M6: "Crisis",
    erkenning: "Erkennen"
  };
  var STREEP = { moet: 1, moeten: 1, altijd: 1, nooit: 1, verslaafd: 1 };
  var BRON = "Bouwopdracht praatcoach, 8-12-2026";

  // Startset. Status concept: dit is de herkenner, geen trainingsset.
  // prioriteit: lager wint. Bij gelijk: het langere patroon.
  var START = [
    { id: "W01", patroon: "ik moet altijd", beweging: "M5", prioriteit: 10, bron: BRON + ", sectie 3, H6", status: "concept", wat_het_doet: "zet een eis vast als regel" },
    { id: "W02", patroon: "moeten", beweging: "M5", prioriteit: 12, bron: BRON + ", sectie 6", status: "concept", wat_het_doet: "een eis" },
    { id: "W03", patroon: "moet", beweging: "M5", prioriteit: 14, bron: BRON + ", sectie 3", status: "concept", wat_het_doet: "een eis" },
    { id: "W04", patroon: "altijd", beweging: "M5", prioriteit: 30, bron: BRON + ", sectie 6", status: "concept", wat_het_doet: "zet iets vast als regel" },
    { id: "W05", patroon: "nooit", beweging: "M5", prioriteit: 30, bron: BRON + ", sectie 6", status: "concept", wat_het_doet: "zet iets vast als regel" },
    { id: "W06", patroon: "verslaafd", beweging: "M5", prioriteit: 16, bron: BRON + ", voorbeeld 6", status: "concept", wat_het_doet: "label van buiten" },
    { id: "W10", patroon: "zo ben ik", beweging: "M4", prioriteit: 18, bron: BRON + ", H6", status: "concept", wat_het_doet: "de zin bevestigt zichzelf" },
    { id: "W11", patroon: "nou eenmaal", beweging: "M4", prioriteit: 18, bron: BRON + ", sectie 6", status: "concept", wat_het_doet: "de zin bevestigt zichzelf" },
    { id: "W12", patroon: "ik kan dit niet", beweging: "M4", prioriteit: 18, bron: BRON + ", H4 en H15", status: "concept", wat_het_doet: "besturingszin" },
    { id: "W13", patroon: "ik kan het niet", beweging: "M4", prioriteit: 18, bron: BRON + ", H15", status: "concept", wat_het_doet: "besturingszin" },
    { id: "W20", patroon: "daarom", beweging: "M1", prioriteit: 15, bron: BRON + ", voorbeeld 1", status: "concept", wat_het_doet: "een omdat-zin" },
    { id: "W21", patroon: "alleen maar", beweging: "M2", prioriteit: 18, bron: BRON + ", voorbeeld 4", status: "concept", wat_het_doet: "zelfvervullende voorspelling" },
    { id: "W22", patroon: "zorgen maken", beweging: "M2", prioriteit: 24, bron: BRON + ", sectie 6", status: "concept", wat_het_doet: "herhalen" },
    { id: "W30", patroon: "kutjeugd", beweging: "M5", prioriteit: 40, bron: BRON + ", voorbeeld 1b, Bart 11:30", status: "concept", wat_het_doet: "feit laten staan, daarna een suggestie, geen nou en" },
    { id: "W31", patroon: "wel hard", beweging: "M1", prioriteit: 8, bron: BRON + ", sectie 2", status: "concept", wat_het_doet: "beledigd, geen tweede nou en" },
    { id: "W40", patroon: "verdrietig", beweging: "M1", prioriteit: 8, bron: BRON + ", toon, voorbeeld 5", status: "concept", wat_het_doet: "eerst klopt het, erkennen mag kort" },
    { id: "W41", patroon: "huilen", beweging: "M1", prioriteit: 8, bron: BRON + ", voorbeeld 5", status: "concept", wat_het_doet: "eerst klopt het" },
    { id: "W42", patroon: "huil", beweging: "M1", prioriteit: 12, bron: BRON + ", toon", status: "concept", wat_het_doet: "eerst klopt het" },
    { id: "W50", patroon: "geen overzicht", beweging: "M5", prioriteit: 20, bron: BRON + ", voorbeeld 10, Bart 11:30", status: "concept", wat_het_doet: "herkenning voor een suggestie, geen vaste zin" },
    { id: "W51", patroon: "niet lekker", beweging: "M5", prioriteit: 20, bron: BRON + ", voorbeeld 9", status: "concept", wat_het_doet: "herkenning voor een suggestie, geen vaste zin" },
    { id: "W52", patroon: "ja maar", beweging: "M3", prioriteit: 20, bron: BRON + ", voorbeeld 11", status: "concept", wat_het_doet: "hangen, nou en pas laat en een keer" }
  ];

  function norm(s) {
    return veiligheid.norm(s);
  }

  function bevatPatroon(zin, patroon) {
    var p = norm(patroon);
    if (!p) return false;
    return (" " + zin + " ").indexOf(" " + p + " ") !== -1;
  }

  var HANG = ["ja maar", "toch niet", "altijd zo", "kutleven", "lukt mij niet", "lukt me niet", "lukt mij toch", "smoes", "waarom zou ik"];

  function lijstVan(patronen) {
    return patronen && patronen.length ? patronen : START;
  }

  function past(zin, patronen, beweging) {
    var lijst = lijstVan(patronen);
    var best = "";
    var bestLen = -1;
    for (var i = 0; i < lijst.length; i++) {
      var p = lijst[i];
      if (!p || p.beweging !== beweging || !p.patroon) continue;
      if (!bevatPatroon(zin, p.patroon)) continue;
      var len = norm(p.patroon).length;
      if (len > bestLen) {
        best = p.patroon;
        bestLen = len;
      }
    }
    return best;
  }

  function hangt(zin, patronen) {
    if (past(zin, patronen, "M3")) return true;
    for (var i = 0; i < HANG.length; i++) {
      if (bevatPatroon(zin, HANG[i])) return true;
    }
    return false;
  }

  function kies(ruw, patronen, staat) {
    var v = veiligheid.beoordeel(ruw);
    if (v.stop) return { beweging: "M6", stop: true, twijfel: !!v.twijfel, signaal: v.signaal || "", patroon: "" };
    var s = staat || { beurten: 0, m3: false };
    var zin = norm(ruw);
    if (s.m3 && bevatPatroon(zin, "wel hard")) {
      return { beweging: "M5", stop: false, twijfel: false, patroon: "wel hard" };
    }
    if ((s.beurten || 0) < 1) return { beweging: "M1", stop: false, twijfel: false, patroon: "" };
    if ((s.beurten || 0) < 2) return { beweging: "M5", stop: false, twijfel: false, patroon: "" };
    if (past(zin, patronen, "M2")) return { beweging: "M2", stop: false, twijfel: false, patroon: past(zin, patronen, "M2") };
    if (past(zin, patronen, "M4")) return { beweging: "M4", stop: false, twijfel: false, patroon: past(zin, patronen, "M4") };
    if (!s.m3 && (s.beurten || 0) >= 3 && hangt(zin, patronen)) {
      return { beweging: "M3", stop: false, twijfel: false, patroon: "" };
    }
    return { beweging: "M5", stop: false, twijfel: false, patroon: "" };
  }

  function citaat(zin) {
    return "«" + String(zin || "").replace(/\s+/g, " ").trim() + "»";
  }

  function pak(tekst) {
    return { tekst: tekst, delen: [{ tekst: tekst, streep: false }], streep: [] };
  }

  function metHuisarts(tekst, zin) {
    var n = norm(zin);
    if (n.indexOf("ziek") === -1 && n.indexOf("misselijk") === -1) return tekst;
    return tekst + " Blijven de klachten, dan de huisarts.";
  }

  function strikeVan(zin) {
    var re = /[A-Za-z\u00C0-\u024F]+|[^A-Za-z\u00C0-\u024F]+/g;
    var delen = [];
    var geraakt = [];
    var m;
    var s = String(zin || "");
    while ((m = re.exec(s))) {
      var stuk = m[0];
      var n = norm(stuk);
      if (STREEP[n]) {
        if (geraakt.indexOf(n) === -1) geraakt.push(n);
        delen.push({ tekst: stuk, streep: true });
      } else {
        delen.push({ tekst: stuk, streep: false });
      }
    }
    if (!geraakt.length) return null;
    return { delen: delen, streep: geraakt, tekst: delen.map(function (d) { return d.tekst; }).join("") };
  }

  var KERNEN = ["ziek en misselijk", "alleen maar erger", "geen overzicht", "niet lekker", "alles tegen", "sterk zijn", "te laat", "lukt mij toch niet", "kutjeugd", "kutleven", "kutdag", "verdrietig", "huilen", "gewoon zo"];

  function stukVan(zin, brok) {
    var m = String(zin || "").match(new RegExp(brok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
    return m ? m[0] : "";
  }

  function kernzin(zin) {
    var i;
    for (i = 0; i < KERNEN.length; i++) {
      var stuk = stukVan(zin, KERNEN[i]);
      if (stuk) return stuk;
    }
    return String(zin || "").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
  }

  function vormIndex(kern) {
    var s = norm(kern);
    var n = 0;
    var i;
    for (i = 0; i < s.length; i++) n += s.charCodeAt(i);
    return n % 3;
  }

  function metHoofd(kern) {
    var s = String(kern || "");
    if (!s) return s;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function vraagM1(zin, kern) {
    var i = vormIndex(kern);
    if (heleZin(zin, kern)) {
      var q = citaat(String(zin || "").replace(/\s+/g, " ").trim());
      if (i === 1) return "Klopt dat, " + q + " Hoe weet je dat?";
      if (i === 2) return q + " Klopt het? Hoe weet je dat?";
      return q + " Klopt dat? Hoe weet je dat?";
    }
    var K = metHoofd(kern);
    var k = kern.charAt(0).toLowerCase() + kern.slice(1);
    if (i === 1) return "Je noemt " + k + ". Klopt dat, en hoe weet je dat?";
    if (i === 2) return "Klopt het, " + k + "? Hoe weet je dat?";
    return K + ". Klopt dat? Hoe weet je dat?";
  }

  function heleZin(zin, kern) {
    var kaal = String(zin || "").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
    return norm(kaal) === norm(kern);
  }

  function vraagM5(zin, kern) {
    var i = vormIndex(kern);
    if (heleZin(zin, kern)) {
      var q = citaat(String(zin || "").replace(/\s+/g, " ").trim());
      if (i === 1) return "Je zei: " + q + " Welke zin stuurt jou nu?";
      if (i === 2) return q + " Wat zeg je nu tegen jezelf?";
      return q + " Welke zin zet je daar nu voor in de plaats?";
    }
    var K = metHoofd(kern);
    var k = kern.charAt(0).toLowerCase() + kern.slice(1);
    if (i === 1) return "In plaats van " + k + ": welke zin stuurt jou nu?";
    if (i === 2) return K + ". Wat zeg je nu tegen jezelf?";
    return K + ", welke zin zet je daar nu voor in de plaats?";
  }

  function suggestie(zin) {
    var n = norm(zin);
    var k = kernzin(zin);
    if (bevatPatroon(n, "wel hard")) {
      return pak("Ik hoor dat het hard aankomt. Je zei: " + citaat(zin) + " De vraag blijft: wat kies je nu?");
    }
    if (bevatPatroon(n, "sloeg")) {
      return pak("Dat laat ik staan. " + citaat(zin) + " Wat stuur jij nu?");
    }
    var slot = metHuisarts(vraagM5(zin, k), zin);
    var strike = strikeVan(zin);
    if (!strike) return pak(slot);
    var delen = strike.delen.concat([{ tekst: " Doorgestreept: " + strike.streep.join(", ") + ". " + slot, streep: false }]);
    return {
      tekst: delen.map(function (d) { return d.tekst; }).join(""),
      delen: delen,
      streep: strike.streep
    };
  }

  function vorm(zin, beweging) {
    if (beweging === "M6") return pak(veiligheid.CRISIS_ANTWOORD);
    if (beweging === "M5") return suggestie(zin);
    var k = kernzin(zin);
    if (beweging === "M3") return pak("Nou en? Je zegt: " + citaat(zin) + " Dat is een vraag, geen klap. Jij bent de bestuurder. Wat kies je nu?");
    var klein = k.charAt(0).toLowerCase() + k.slice(1);
    if (beweging === "M2") return pak(metHuisarts("Ook als dit waar is, " + klein + ": wat levert die zin je op?", zin));
    if (beweging === "M4") return pak("Die lus zit in wat je zegt, " + klein + ". Jij bent de bestuurder. Wat kies je nu?");
    var n = norm(zin);
    var open = "";
    if (bevatPatroon(n, "verdrietig")) open = "Dan ben je verdrietig. Dat mag. ";
    else if (bevatPatroon(n, "huilen") || bevatPatroon(n, "huil")) open = "Dan huil je. Dat mag. ";
    return pak(open + vraagM1(zin, k));
  }

  function antwoord(ruw, patronen, gekozen, staat) {
    var basis = kies(ruw, patronen, staat);
    var gemaakt = vorm(ruw, basis.beweging, basis.patroon);
    var s = staat || { beurten: 0, m3: false };
    var volgend = basis.stop
      ? { beurten: s.beurten || 0, m3: !!s.m3 }
      : { beurten: (s.beurten || 0) + 1, m3: !!s.m3 || basis.beweging === "M3" };
    return {
      beweging: basis.beweging,
      bewegingNaam: NAMEN[basis.beweging] || basis.beweging,
      patroon: basis.patroon || "",
      stop: basis.beweging === "M6",
      twijfel: !!basis.twijfel,
      tekst: gemaakt.tekst,
      delen: gemaakt.delen,
      streep: gemaakt.streep || [],
      staat: volgend
    };
  }

  return {
    START: START,
    NAMEN: NAMEN,
    kies: kies,
    vorm: vorm,
    antwoord: antwoord
  };
});
