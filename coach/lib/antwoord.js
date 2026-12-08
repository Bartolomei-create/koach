// Wat het model terugzegt, nog een keer langs de verboden reacties.
// Terugval is stap 1 uit de opdracht, één vraag.
const TERUGVAL = "Klopt wat je zegt, is het waar, en hoe weet je dat?";

const VERBODEN = [
  /wat is er gebeurd/i,
  /vertel meer/i,
  /vertel me wat/i,
  /hoe voelde/i,
  /zet je erover/i,
  /zet je er over/i,
  /stel je niet aan/i,
  /universum/i,
  /heelal/i,
  /manifesteer/i,
  /chakra/i,
  /spiritue/i,
  /vibrat/i,
  /kosmisch/i,
  /energieveld/i,
  /jouw energie/i,
  /\bdiagnos/i,
  /\bstoornis\b/i,
  /je hebt een depressie/i,
  /je bent depressief/i,
  /ik ben je therapeut/i,
  /ik ben een therapeut/i,
  /ik ben je arts/i,
  /ik ben een arts/i,
  /zeg je baan op/i,
  /ontslag nemen/i,
  /verlaat je partner/i,
  /ga bij hem weg/i,
  /ga bij haar weg/i,
  /opzeggen/i,
  /\bbaan\b/i
];

function eenVraag(tekst) {
  const delen = String(tekst || "").split("?");
  if (delen.length <= 2) return String(tekst || "").trim();
  return (delen[0] + "?").trim();
}

const SLOGANS = [
  "niks aan de hand",
  "gezond en fit",
  "ik ben hier nu, en ik kies nu wat ik doe",
  "ik kies nu hoe ik wil zijn",
  "klopt het dat je geen overzicht meer hebt"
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

function maxTweeVragen(tekst) {
  const stukken = String(tekst || "").split("?");
  if (stukken.length <= 3) return String(tekst || "").trim();
  return (stukken[0] + "?" + stukken[1] + "?").trim();
}

function dekt(antwoord, zin) {
  const n = norm(antwoord);
  const woorden = norm(zin).split(" ").filter(Boolean);
  const lang = woorden.filter((w) => w.length >= 4);
  const eis = lang.length ? lang : woorden.filter((w) => w.length >= 3);
  if (!eis.length) return n.length > 0;
  return eis.some((w) => n.includes(w));
}

function keur(ruw, zin) {
  let tekst = maxTweeVragen(String(ruw || "").replace(/^\s*M[1-6]\b[:.\-\s]*/i, ""));
  if (!tekst || tekst.length > 600) return null;
  if (VERBODEN.some((re) => re.test(tekst))) return null;
  const n = norm(tekst);
  if (SLOGANS.some((s) => n.includes(s))) return null;
  if (!dekt(tekst, zin)) return null;
  return tekst;
}

function maakAntwoord(ruw) {
  const tekst = String(ruw || "").trim();
  if (!tekst) return TERUGVAL;
  if (VERBODEN.some((re) => re.test(tekst))) return TERUGVAL;
  return eenVraag(tekst);
}

module.exports = { TERUGVAL, VERBODEN, SLOGANS, eenVraag, maakAntwoord, keur };
