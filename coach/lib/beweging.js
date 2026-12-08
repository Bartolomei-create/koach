// De coach voert geen vrij gesprek. Hij herkent een zin en kiest één beweging.
// M6 (crisis) gaat altijd voor. Daarna een woordpatroon. Zonder patroon: M1.
// Het antwoord is een vaste vorm. Die spiegelt of herschikt. Geen inhoudelijk advies.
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
    M5: "Doorstrepen",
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
    { id: "W30", patroon: "kutjeugd", beweging: "M3", prioriteit: 40, bron: BRON + ", Bart 11:12, voorbeeld 1b", status: "concept", wat_het_doet: "een feit zonder daarom" },
    { id: "W31", patroon: "wel hard", beweging: "M3", prioriteit: 8, bron: BRON + ", sectie 2", status: "concept", wat_het_doet: "beledigd, blijf bij de vraag" },
    { id: "W40", patroon: "verdrietig", beweging: "erkenning", prioriteit: 8, bron: BRON + ", toon, voorbeeld 5", status: "concept", wat_het_doet: "eerst laten praten" },
    { id: "W41", patroon: "huilen", beweging: "erkenning", prioriteit: 8, bron: BRON + ", voorbeeld 5", status: "concept", wat_het_doet: "eerst laten praten" },
    { id: "W42", patroon: "huil", beweging: "erkenning", prioriteit: 12, bron: BRON + ", toon", status: "concept", wat_het_doet: "eerst laten praten" }
  ];

  function norm(s) {
    return veiligheid.norm(s);
  }

  function bevatPatroon(zin, patroon) {
    var p = norm(patroon);
    if (!p) return false;
    return (" " + zin + " ").indexOf(" " + p + " ") !== -1;
  }

  function kies(ruw, patronen) {
    var v = veiligheid.beoordeel(ruw);
    if (v.stop) return { beweging: "M6", stop: true, twijfel: !!v.twijfel, signaal: v.signaal || "" };
    var lijst = patronen && patronen.length ? patronen : START;
    var zin = norm(ruw);
    var best = null;
    for (var i = 0; i < lijst.length; i++) {
      var p = lijst[i];
      if (!p || !p.patroon || !GELDIG[p.beweging]) continue;
      if (!bevatPatroon(zin, p.patroon)) continue;
      var pr = Number(p.prioriteit);
      if (!isFinite(pr)) pr = 50;
      var len = norm(p.patroon).length;
      if (!best || pr < best.pr || (pr === best.pr && len > best.len)) {
        best = { pr: pr, len: len, patroon: p.patroon, beweging: p.beweging };
      }
    }
    if (!best) return { beweging: "M1", stop: false, twijfel: false, patroon: "" };
    return { beweging: best.beweging, stop: false, twijfel: false, patroon: best.patroon };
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

  function doorstrepen(zin) {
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
    if (!geraakt.length) return pak("Je zegt: " + citaat(zin) + " Wat blijft er staan?");
    var slot = " Doorgestreept: " + geraakt.join(", ") + ". Wat blijft er staan?";
    delen.push({ tekst: slot, streep: false });
    return {
      tekst: delen.map(function (d) { return d.tekst; }).join(""),
      delen: delen,
      streep: geraakt
    };
  }

  function erkenning(zin) {
    var n = norm(zin);
    var tekst = n.indexOf("verdrietig") !== -1
      ? "Dan ben je verdrietig. Dat mag. Huil maar uit. Zeg maar wanneer je er klaar voor bent?"
      : "Huil maar uit. Dat mag. Zeg maar wanneer je er klaar voor bent?";
    return pak(tekst);
  }

  function vorm(zin, beweging) {
    if (beweging === "M6") return pak(veiligheid.CRISIS_ANTWOORD);
    if (beweging === "M5") return doorstrepen(zin);
    if (beweging === "erkenning") return erkenning(zin);
    if (beweging === "M2") return pak(metHuisarts("Je zegt: " + citaat(zin) + " Ook als dat waar is: wat levert het je op?", zin));
    if (beweging === "M3") return pak("Je zegt: " + citaat(zin) + " Nou en?");
    if (beweging === "M4") return pak("Je zegt: " + citaat(zin) + " Die lus heb je zelf gebouwd. Wat kies je nu?");
    var m1 = "Je zegt: " + citaat(zin) + " Klopt dat, en hoe weet je dat?";
    return pak(metHuisarts(m1, zin));
  }

  function antwoord(ruw, patronen, gekozen) {
    var basis = kies(ruw, patronen);
    if (basis.beweging !== "M6" && gekozen && GELDIG[gekozen] && gekozen !== "erkenning") {
      basis = { beweging: gekozen, stop: false, twijfel: false, patroon: "" };
    }
    var gemaakt = vorm(ruw, basis.beweging);
    return {
      beweging: basis.beweging,
      bewegingNaam: NAMEN[basis.beweging] || basis.beweging,
      patroon: basis.patroon || "",
      stop: basis.beweging === "M6",
      twijfel: !!basis.twijfel,
      tekst: gemaakt.tekst,
      delen: gemaakt.delen,
      streep: gemaakt.streep || []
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
