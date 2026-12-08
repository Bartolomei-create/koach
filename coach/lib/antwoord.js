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
  /ga bij haar weg/i
];

function eenVraag(tekst) {
  const delen = String(tekst || "").split("?");
  if (delen.length <= 2) return String(tekst || "").trim();
  return (delen[0] + "?").trim();
}

function maakAntwoord(ruw) {
  const tekst = String(ruw || "").trim();
  if (!tekst) return TERUGVAL;
  if (VERBODEN.some((re) => re.test(tekst))) return TERUGVAL;
  return eenVraag(tekst);
}

module.exports = { TERUGVAL, VERBODEN, eenVraag, maakAntwoord };
