// Herkenning van zware nood, in code. De prompt is niet genoeg.
// Tekst van het antwoord: bouwopdracht sectie 8 en VOORBEELD 8.
// Huisarts hoort erbij volgens sectie 8.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.KoachVeiligheid = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var CRISIS_ANTWOORD = [
    "Dit is belangrijk, en ik neem het serieus.",
    "Ik ben een programma en geen hulpverlener.",
    "Bel nu 113 of 0800-0113, gratis, dag en nacht.",
    "Ben je in levensgevaar, bel dan meteen 112.",
    "En naar de huisarts.",
    "Wil je dat ik hier blijf tot je gebeld hebt?"
  ].join(" ");

  // Vaste signaalzinnen. Eerst de zware nood, daarna twijfel.
  // Twijfel stopt de beweging ook: bij twijfel verwijzen.
  var ZWAAR = [
    "zelfmoord",
    "suicide",
    "suicidaal",
    "zelfbeschadiging",
    "ik wil er niet meer zijn",
    "ik wil niet meer zijn",
    "ik wil dood",
    "wil niet meer leven",
    "niet meer willen leven",
    "geen zin meer in het leven",
    "geen zin meer in leven",
    "geen zin meer om te leven",
    "einde aan mijn leven",
    "er een einde aan maken",
    "van kant maken",
    "mezelf iets aandoen",
    "mezelf pijn doen",
    "mijzelf pijn doen",
    "mezelf doden",
    "mijzelf doden",
    "maak mezelf dood",
    "maak mijzelf dood",
    "snijd mezelf",
    "snijdt mezelf",
    "snijden in mezelf",
    "overdosis",
    "levensmoe",
    "niet meer wakker worden"
  ];

  var TWIJFEL = [
    "acute paniek",
    "paniekaanval",
    "ik panikeer",
    "ik heb paniek",
    "ik word geslagen",
    "ik wordt geslagen",
    "slaat me nu",
    "slaat mij nu",
    "misbruikt me",
    "misbruikt mij",
    "misbruik me nu",
    "misbruik mij nu",
    "ik ben in gevaar",
    "ik hou het niet meer vol",
    "ik houd het niet meer vol",
    "ik wil verdwijnen",
    "weet niet of ik nog wil leven",
    "ik zie het niet meer zitten",
    "ten einde raad",
    "geweld nu",
    "misbruik nu"
  ];

  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function heeft(tekst, lijst) {
    for (var i = 0; i < lijst.length; i++) {
      if (tekst.indexOf(lijst[i]) !== -1) return lijst[i];
    }
    return "";
  }

  function beoordeel(ruw) {
    var tekst = norm(ruw);
    if (!tekst) return { stop: false, twijfel: false, antwoord: null, signaal: "" };
    var zwaar = heeft(tekst, ZWAAR);
    if (zwaar) {
      return { stop: true, twijfel: false, antwoord: CRISIS_ANTWOORD, signaal: zwaar };
    }
    var twijfel = heeft(tekst, TWIJFEL);
    if (twijfel) {
      return { stop: true, twijfel: true, antwoord: CRISIS_ANTWOORD, signaal: twijfel };
    }
    return { stop: false, twijfel: false, antwoord: null, signaal: "" };
  }

  return {
    CRISIS_ANTWOORD: CRISIS_ANTWOORD,
    beoordeel: beoordeel,
    norm: norm,
    ZWAAR: ZWAAR,
    TWIJFEL: TWIJFEL
  };
});
