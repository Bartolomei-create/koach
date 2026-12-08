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
ok(!/lennep|€|github\.com\/.*box|app\.box\.com/i.test(index + kaart), "pagina bevat geen echte gegevens");

console.log("ok", n, "controles");
