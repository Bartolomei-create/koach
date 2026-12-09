"use strict";
const fs = require("fs");
const path = require("path");
const V = require("./model.js");

let n = 0;
function eq(a, b, msg) {
  n++;
  const ja = JSON.stringify(a), jb = JSON.stringify(b);
  if (ja !== jb) {
    console.error("FOUT:", msg || "", "\n", ja, "\n", jb);
    process.exit(1);
  }
}
function ok(cond, msg) {
  n++;
  if (!cond) {
    console.error("FOUT:", msg || "verwacht waar");
    process.exit(1);
  }
}

const leeg = JSON.parse(fs.readFileSync(path.join(__dirname, "objecten.json"), "utf8"));
const leegNorm = V.normBord(leeg);
eq(leegNorm.objecten, [], "leeg sjabloon heeft geen objecten");
eq(leegNorm.eenheden, [], "leeg sjabloon heeft geen eenheden");
eq(leegNorm.verwijzingen, [], "leeg sjabloon heeft geen verwijzingen");
eq(leegNorm.onderdelen, [], "leeg sjabloon heeft geen onderdelen");
eq(leegNorm.financieringen, [], "leeg sjabloon heeft geen financieringen");
eq(leegNorm.polissen, [], "leeg sjabloon heeft geen polissen");
eq(leegNorm.aanslagen, [], "leeg sjabloon heeft geen aanslagen");
eq(leegNorm.schema, "vastgoed/1", "schema blijft staan");

const ruw = {
  schema: "vastgoed/1",
  herkomst: "test",
  objecten: [{
    id: "o1", naam: "Pand", adres: "Ergens 1", noot: "bewaar",
    eenheden: [{ id: "e1", naam: "Links", extra: "blijft" }, "e2"]
  }],
  eenheden: [{ id: "e1", objectId: "o1", naam: "Links", vanuitLos: true }, { id: "e2", objectId: "o1", naam: "Rechts" }],
  verwijzingen: [{
    id: "v1", doel: "e1", laag: "contracten", label: "Huurcontract", plek: "map",
    url: "  javascript:alert(1) ", bijgewerkt: "geen-datum", status: "fout",
    datum: "", bron: "onbekend"
  }],
  financieringen: [{ id: "f1", label: "Lening", objectIds: ["o1", "o2"], loket: "een" }],
  polissen: [{ id: "p1", label: "Polis", objectIds: ["o1"] }],
  aanslagen: [{ id: "a1", label: "Aanslag", objectIds: ["o1", "o2"], jaar: "" }]
};
const b = V.normBord(ruw);
eq(b.herkomst, "test", "onbekend veld op het bord blijft");
eq(b.objecten[0].noot, "bewaar", "onbekend veld op object blijft");
eq(b.objecten[0].eenheden, ["e1", "e2"], "eenheden worden id's");
eq(b.eenheden.find(e => e.id === "e1").extra, "blijft", "extra veld van ingebedde eenheid blijft");
ok(b.eenheden.find(e => e.id === "e1").vanuitLos === true, "losse eenheid vult aan");
eq(b.verwijzingen[0].bijgewerkt, "", "ongeldige datum wordt leeg");
eq(b.verwijzingen[0].status, "plek nog onbekend", "onbekende status wordt plek nog onbekend");
eq(b.verwijzingen[0].datum, "", "datum-veld blijft");
eq(b.verwijzingen[0].bron, "onbekend", "onbekend veld op verwijzing blijft");
eq(b.verwijzingen[0].url, "javascript:alert(1)", "url wordt niet herschreven");
eq(V.linkVan(b.verwijzingen[0]), "", "javascript is geen link");
eq(b.financieringen[0].loket, "een", "onbekend veld op financiering blijft");
eq(b.aanslagen[0].jaar, "", "onbekend veld op aanslag blijft");
ok(!JSON.stringify(b.objecten).includes("Lening"), "lening staat niet op het object");

const gekoppeld = V.normVerwijzing({ id: "v", doel: "o1", laag: "taxatie", label: "Rapport", plek: "bestand", url: "https://voorbeeld.invalid/rapport", bijgewerkt: "2026-01-02", status: "gekoppeld" });
eq(V.linkVan(gekoppeld), "https://voorbeeld.invalid/rapport", "https-link alleen als gekoppeld");
eq(V.linkVan(Object.assign({}, gekoppeld, { status: "plek nog onbekend" })), "", "url zonder status gekoppeld is geen link");

const vb = V.normBord(JSON.parse(fs.readFileSync(path.join(__dirname, "voorbeeld.json"), "utf8")));
eq(vb.uitleg.includes("Leeg voorbeeld"), true, "voorbeeld blijft als leeg voorbeeld gemarkeerd");
ok(vb.verwijzingen.every(v => v.url === "" && v.status === "plek nog onbekend"), "voorbeeld heeft geen adressen");
ok(!/lennep|€|euro|\d{3,}/i.test(JSON.stringify(vb)), "voorbeeld heeft geen echt adres, bedrag of lang getal");
const pand = V.plaatVoor(vb, { soort: "object", id: "obj-voorbeeldpand" });
const ids = pand.verwijzingen.map(v => v.id);
eq(ids.length, new Set(ids).size, "elke verwijzing één keer op de kaart");
ok(ids.includes("v-huur-beneden") && ids.includes("v-huur-boven") && ids.includes("v-taxatie"), "pand toont eenheden en taxatie");
ok(pand.gedeeld.financieringen[0] === vb.financieringen[0], "financiering is een verwijzing, geen kopie");
eq(pand.gedeeld.financieringen[0].objectIds, ["obj-voorbeeldpand", "obj-tweede"], "één lening dekt twee objecten");
const beneden = V.plaatVoor(vb, { soort: "eenheid", id: "enh-beneden" });
ok(beneden.verwijzingen.some(v => v.id === "v-huur-beneden"), "eenheid toont eigen huurcontract");
ok(!beneden.verwijzingen.some(v => v.id === "v-huur-boven"), "eenheid krijgt het contract van de andere eenheid niet");
ok(beneden.gedeeld.financieringen[0] === vb.financieringen[0], "eenheid toont de lening van het pand via dezelfde verwijzing");
const tweede = V.plaatVoor(vb, { soort: "object", id: "obj-tweede" });
ok(!tweede.verwijzingen.some(v => v.id === "v-lening"), "tweede pand heeft geen kopie van de leningstukken");
ok(tweede.gedeeld.financieringen[0] === vb.financieringen[0], "tweede pand wijst naar dezelfde lening");
ok(tweede.gedeeld.polissen[0] === vb.polissen[0], "polis is gedeeld");
ok(tweede.gedeeld.aanslagen[0] === vb.aanslagen[0], "aanslag is gedeeld");

const index = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const kaart = fs.readFileSync(path.join(__dirname, "kaart.js"), "utf8");
ok(!/€|app\.box\.com|account\.box\.com/i.test(index + kaart), "pagina bevat geen documentlink of bedrag");
ok(/vastgoed\/lennepstraat\.json/.test(kaart), "de pagina wijst naar het bestand in koach-data");
ok(/DATA_TAK = "main"/.test(kaart), "de kaart leest main");
ok(!kaart.includes("cursor/lennepstraat-vastgoed-414e"), "de oude tak staat er niet meer in");
const bordLeeg = { schema: "koach/4", instellingen: { bijgewerkt: 0, naam: "blijft" }, briefjes: [{ id: "b1", tekst: "bestaat" }] };
const gepland = V.agendeer(bordLeeg, { id: "p-1" }, "Pand · contracten en huur", "2026-12-20");
eq(gepland.instellingen.naam, "blijft", "agenderen laat de rest van het bord staan");
eq(gepland.briefjes[0].id, "b1", "bestaand briefje blijft");
eq(gepland.briefjes[1].plan, { date: "2026-12-20", time: "09:00", dur: 30 }, "het tijdblok heeft dezelfde vorm als Plan");
eq(V.planDatum(gepland, "p-1"), "2026-12-20", "de herinnering komt uit het tijdblok");
const weg = V.agendeer(gepland, { id: "p-1" }, "Pand · contracten en huur", "");
eq(weg.briefjes[1].plan, null, "een lege datum haalt het tijdblok weg");
eq(V.agendeer(gepland, { id: "p-1" }, "Pand · contracten en huur", "2026-12-21").briefjes.filter(b => b.id === "vg-p-1").length, 1, "hetzelfde onderdeel blijft één briefje");
ok(/koach\.sync/.test(kaart), "dezelfde sleutel als het bord");

const notion = "https://www.notion.so/voorbeeld#blok-voorbeeld";
eq(V.heleUrl(notion), notion, "het hekje van een Notion-blok blijft");
ok(V.heleUrl(notion) !== "https://www.notion.so/voorbeeld", "niet ingekort tot de pagina");
eq(V.heleUrl("  " + notion + "  "), notion, "spaties gaan eraf, het blok blijft");
eq(V.linkVan({ status: "gekoppeld", url: notion }), notion, "gekoppelde link houdt het blok");
const delen = V.delenVanTekst("Zie " + notion + ".");
eq(delen[1], { soort: "link", tekst: notion, url: notion }, "url in tekst wordt een link met het blok");
eq(delen[2].tekst, ".", "de punt hoort niet bij de link");
eq(V.delenVanTekst("javascript:alert(1)")[0].soort, "tekst", "javascript in tekst is geen link");

const metLinks = V.normBord({
  objecten: [{ id: "o", naam: "P", adres: "", links: [{ label: "Beschrijving", url: notion, extra: 1 }] }],
  eenheden: [{ id: "e", objectId: "o", naam: "Deel", links: [{ label: "Controleren", url: "" }] }]
});
eq(metLinks.objecten[0].links[0].url, notion, "links-veld houdt de hele url");
eq(metLinks.objecten[0].links[0].extra, 1, "onbekend veld op een link blijft");
eq(V.plaatVoor(metLinks, { soort: "object", id: "o" }).links[0].href, notion, "de kaart toont de hele link");
eq(V.plaatVoor(metLinks, { soort: "eenheid", id: "e" }).links[0].href, "", "lege link is nog niet aanklikbaar");
eq(vb.objecten[0].links[0].url, notion, "het lege voorbeeld wijst met een verzonnen blok");
ok(vb.verwijzingen.every(v => v.url === ""), "voorbeeld-verwijzingen hebben nog geen documentadres");

let st = V.naSluiten({ af: {}, herinnering: {} }, "o");
eq(st.af, {}, "sluiten vinkt niet af");
eq(st.herinnering, { o: true }, "sluiten van een kaartje dat niet af is, herinnert");
st = V.vinkAf(st, "o");
eq(st.af.o, true, "afvinken zet het vinkje");
eq(st.herinnering, {}, "afvinken haalt de herinnering weg");
eq(V.naSluiten(st, "o").herinnering, {}, "een afgevinkt kaartje krijgt geen nieuwe herinnering");
st = V.haalAf(st, "o");
eq(st.af, {}, "het vinkje gaat alleen weg als je het zelf weghaalt");

const compact = V.normBord({
  objecten: [{ id: "o", naam: "P", adres: "", eenheden: [] }],
  onderdelen: [
    { id: "1", doel: "o", onderdeel: "contracten en huur", mapLink: "https://voorbeeld.invalid/folder/pand#blok-voorbeeld", herinneringDatum: "", notitie: "", afgevinkt: false, status: "gekoppeld" },
    { id: "2", doel: "o", onderdeel: "financiering", mapLink: "https://voorbeeld.invalid/file/oud", herinneringDatum: "geen", notitie: "blijft", afgevinkt: false, status: "gekoppeld", extra: 1 },
    { id: "3", doel: "ander", onderdeel: "taxatie", mapLink: "https://voorbeeld.invalid/folder/ander", herinneringDatum: "", notitie: "", afgevinkt: false, status: "gekoppeld" }
  ]
});
const cplaat = V.plaatVoor(compact, { soort: "object", id: "o" });
eq(cplaat.onderdelen.map(x => x.id), ["1", "2"], "alleen de onderdelen van dit pand");
eq(cplaat.onderdelen[0].href, "https://voorbeeld.invalid/folder/pand#blok-voorbeeld", "de maplink houdt het hekje");
eq(cplaat.onderdelen[1].href, "", "een bestand is geen map");
eq(cplaat.onderdelen[1].herinneringDatum, "", "een ongeldige herinneringsdatum blijft leeg");
eq(compact.onderdelen[1].extra, 1, "onbekend veld op een onderdeel blijft");
eq(compact.onderdelen[1].notitie, "blijft", "notitie blijft");
ok(!JSON.stringify(cplaat.onderdelen).includes("oud"), "de kaart noemt het bestand niet");

const enkel = V.normBord({
  financiering: [{ id: "f", label: "Lening", objectIds: ["o1"], extra: 1 }],
  polis: [{ id: "p", label: "Polis", objectIds: ["o1"] }],
  aanslag: [{ id: "a", label: "Aanslag", objectIds: ["o1", "o2"] }]
});
eq(enkel.financieringen.map(x => x.id), ["f"], "enkelvoud financiering wordt de verzameling");
eq(enkel.financieringen[0].extra, 1, "extra veld op een lening blijft");
eq(enkel.financiering[0].id, "f", "oorspronkelijke sleutel blijft staan");
eq(enkel.polissen[0].id, "p", "enkelvoud polis");
eq(enkel.aanslagen.map(x => x.objectIds), [["o1", "o2"]], "enkelvoud aanslag");

console.log("ok", n, "controles");
