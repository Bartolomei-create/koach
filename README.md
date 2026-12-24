# Koach

Koach is het bord. In deze repository staat alleen de pagina. Geen gegevens.

Bovenaan staan twee knoppen, ook als het scherm smal is.

**Memento & skelet** opent een blad. Bovenaan een knop naar het Memento. Daaronder I GroBot als aanspreekpunt, en daarna de onderdelen, van boven naar beneden, elk uit te klappen. Tekst en links komen uit `board.json` in koach-data, de velden `memento` en `skelet`. Staan die er niet, dan werkt de Memento-knop nog en blijft de rest leeg. Een veld dat dit bord niet kent, blijft bij het bewaren staan. `?voorbeeld=1` toont verzonnen namen en voorbeeldlinks. Die worden niet opgeslagen.

**+ Kaartje** (uit chat) zet direct een kaartje op het bord: titel, korte notitie, lijn, een optionele link en een optionele herinneringsdatum. Lokaal, en via de bestaande koppeling ook in `board.json`. Alleen Bart vinkt af. Niets wordt verwijderd.

## Gezien en terugkomdatum

**Gezien** betekent: gelezen, ter kennisgeving aangenomen, en later nog oppakken. Het kaartje gaat van het bord af, hetzelfde archief als voorheen (`archief: true`). Er komt een terugkomdatum op: `terugOp`, ISO-datum `JJJJ-MM-DD`, standaard vandaag plus twee maanden. `nieuw` wordt `false`. Lijn, soort, status en de rest blijven staan. Niets wordt verwijderd.

Op of na die dag zet Koach het kaartje terug, bij openen, bij synchroniseren en als het bord open blijft staan. Het komt op zijn eigen stapel, bovenaan, met `nieuw: true`. `terugOp` wordt leeg; de datum blijft als `terugOpWas`. Een tweede keer doet niets extra: hetzelfde id, geen kopie. Samenvoegen blijft zoals het was: per kaart wint de laatst bijgewerkte versie.

Een kaart in het archief zonder `terugOp` blijft liggen, zoals eerder. Onder Archief staat bij een kaart op de rails: komt terug op, bijvoorbeeld `24-2-2027`. Die datum is te wijzigen. **Nu terug** zet de kaart meteen terug. Het archiefknopje zonder Gezien zet een kaart weg zonder terugkomdatum.

Bots die `board.json` zelf schrijven, voor een kaart die van het bord moet en later terugkomt:

```json
{
  "archief": true,
  "nieuw": false,
  "terugOp": "2027-02-24",
  "label": "op de rails",
  "bijgewerkt": 1798110425353
}
```

`bijgewerkt` moet nieuwer zijn dan de vorige versie van die kaart, anders wint de oude stand bij het samenvoegen. Zet `terugOp` niet op een kaart die in het archief moet blijven.

De vorm, met verzonnen inhoud:

```json
{
  "memento": { "titel": "GroBot Memento — lees dit eerst", "url": "https://example.com/memento" },
  "skelet": {
    "aanspreekpunt": { "naam": "I GroBot", "rol": "Aanspreekpunt", "tekst": "Eerst het Memento.", "url": "" },
    "onderdelen": [
      {
        "naam": "Voorbeeldonderdeel",
        "tekst": "Korte zin. Geen klant.",
        "links": [
          { "label": "Mastertekst", "url": "https://example.com/mastertekst" },
          { "label": "Huisstijl", "url": "https://example.com/huisstijl" },
          { "label": "Look & feel", "url": "https://example.com/look" },
          { "label": "Kernpagina", "url": "https://example.com/kern" }
        ]
      }
    ]
  }
}
```

## Stapels: bord in bord

Een stapel is een lijn met `"stapel": true`. Op het ouderbord staat hij als dichte kaart: titel, korte regel, aantal stukken en een paar namen. Openklikken maakt er een eigen bord van. Dichtgaan (Sluiten, of het kruimelpad) zet alles terug in die ene kaart. Een stapel in een stapel werkt hetzelfde: `parent` is dan de id van de buitenste stapel.

Het adres is hetzelfde als bij een gewoon bord: `#laag=` plus de id. Voorbeeld: `#laag=uitleg-website-klantmateriaal`. Het kruimelpad is dan Koach › Blouwdruk › Uitleg, website en klantmateriaal.

Binnen de stapel staan secties, met ruimte voor een korte tekst, links en een miniatuur. Een bestaande kaart gaat de stapel in door `lijn` op de stapel-id te zetten. Terugzetten: `lijn` weer op het ouderbord, `sectie` leeg. Niets wordt verwijderd. Lijnen zonder `stapel` blijven gewone borden.

Bots die `board.json` zelf schrijven, een stapel op Blouwdruk:

```json
{
  "id": "uitleg-website-klantmateriaal",
  "naam": "Uitleg, website en klantmateriaal",
  "kleur": "#1B3A6B",
  "bot": "I GroBot",
  "link": "",
  "woorden": "uitleg,website,klantmateriaal,brochure,huisstijl,drukwerk",
  "volgorde": 8.5,
  "archief": false,
  "parent": "blouwdruk",
  "bijgewerkt": 1798110425353,
  "stapel": true,
  "regel": "Website, huisstijl, drukwerk en teksten bij elkaar.",
  "secties": [
    { "id": "website", "naam": "Website" },
    { "id": "drukwerk", "naam": "Drukwerk" },
    { "id": "huisstijl", "naam": "Huisstijl" },
    { "id": "teksten", "naam": "Teksten" },
    { "id": "afspraken", "naam": "Afspraken" }
  ]
}
```

Een item in die stapel is een gewoon briefje. `lijn` is de stapel-id. Optioneel: `sectie` (een sectie-id), `toelichting`, `links` (`[{label, url}]`) en `voorbeeld` (https-adres van een afbeelding). `bijgewerkt` moet nieuwer zijn dan de vorige versie.

```json
{
  "id": "voorbeeld-website",
  "tekst": "Website",
  "lijn": "uitleg-website-klantmateriaal",
  "sectie": "website",
  "soort": "onderwerp",
  "toelichting": "Korte zin. Geen klant.",
  "links": [{ "label": "Notion", "url": "https://example.com/website" }],
  "voorbeeld": "https://example.com/voorbeeld.png",
  "bijgewerkt": 1798110425353
}
```

Een stapel in deze stapel: dezelfde vorm, met `"parent": "uitleg-website-klantmateriaal"` en een eigen id.

## Notion in de kop

Opent een bord via `#laag=…`, dan staan in de kop, links naast de titel, de links van die lijn. Ze komen uit `notion` op de lijn in `board.json`. Een lege lijst, of geen veld, laat de kop zoals hij was. Elk bord leest alleen zijn eigen lijn. De adressen staan in koach-data, niet in deze pagina.

```json
{ "notion": [ { "naam": "Naam van de pagina", "url": "https://app.notion.com/p/…" } ] }
```

## Bovenste laag

Bovenaan de pagina, boven de lijnenkaart, zit een doorklik. Eerst Laag 0, dan de printplaat, dan de cellen. Alleen verwijzingen naar bestanden in koach-data. De tekst van die bestanden staat niet in deze repository.

Elke cel en elke BV wijst naar dezelfde Laag 0 (`laag0/dna.yaml`) en dezelfde Laag 1 (`laag1/box-administratie.yaml` en `laag1/bandbreedtes.yaml`). De namen op het bord zijn Blouwdruk, Blikmeester, Administratie en Privé, en de BV's Square Knot B.V., Bernhard Beheer B.V., Zandlooper B.V. en Bankiert Vast Goed.

## Klantreis

Onder de bovenste laag staan zes stappen op één rij. Er zit geen gat tussen.

1. Binnenkomst (Cal.com, WhatsApp, telefoon of mail)
2. Dossier (Cirqll-kaart en Box-map)
3. Opdracht als Cirqll-taak
4. Reactie gekoppeld aan het dossier
5. Fase
6. Concept klaar voor Barts akkoord

Elke stap heeft één plek. Die mag leeg zijn. Er staat geen klantnaam en geen klantinhoud. Blijft het op een stap hangen, dan staat daar de markering blijft hangen.

`klantreis/reis.json` is het lege sjabloon. Een veld dat het sjabloon nog niet kent, blijft bij het inlezen staan. Er gaat niets naar een klant.

## Vastgoed

De map `vastgoed` is het bord met objectkaarten.

Elk pand heeft een kaart. Heeft een pand meerdere eenheden, dan heeft elke eenheid ook een kaart. Een klik opent wat erbij hoort: taxatierapport, huurcontract, de taak indexering met een datum, huur en resterende looptijd, betalingen door de verhuurder (waterschapsbelasting, OZB, verzekering) en de financiering.

Op een kaart staan geen documenten en geen lijst met losse bestanden. Per onderdeel één regel, met één link naar de map. Het alarm zit op dat onderdeel, niet op een bestand. In de map kijk je zelf welk stuk het nieuwste is. De herinneringsdatum mag leeg zijn. Een voorbeeld in de toelichting is geen ingevulde datum. Een later signaal, zoals een rentebeweging, heeft ruimte maar is niet gebouwd.

Een lening, een polis of een aanslag die meerdere panden dekt, staat één keer in de verzameling. Op de kaart staat een verwijzing daarnaar. Niets wordt gekopieerd.

De legenda zet lagen aan en uit: contracten en huur, belastingen, verzekering, financiering, taxatie. Geen metrokaart. Per laag de regels, en een link als de plek bekend is.

`vastgoed/objecten.json` is een leeg sjabloon. Echte gegevens, echte links, huur en bedragen horen alleen in koach-data, niet in deze openbare repository. Een veld dat het sjabloon nog niet kent, blijft bij het inlezen staan. `vastgoed/voorbeeld.json` is een leeg voorbeeld met verzonnen namen. De plek is nog onbekend.

Staat het bord gekoppeld, dan leest deze pagina `vastgoed/lennepstraat.json` van de main-tak in koach-data, met dezelfde sleutel als `board.json`. De sleutel blijft op dit apparaat. De inhoud komt niet in deze repository. De kaart wordt één keer gevuld. Een herinnering daarna is hetzelfde tijdblok als Plan op een kaartje: dat staat op het bord, niet vanzelf in een agenda.

Een kaart heeft zelf links, in dezelfde vorm als op het bord: een naam en een adres. Een adres dat in een tekst staat, wordt een link. Een link naar een Notion-tabblad of een sectie houdt het blok achter het hekje. Dat wordt niet ingekort tot alleen de pagina.

Een klik vergroot de kaart. Dat is het praatstuk van dat moment. Sluit je een kaart die nog niet af is, dan komt er een herinnering op het bord, en die staat er weer als je de kaart de volgende keer opent. Alleen jij vinkt af. Dat vinkje blijft op dit apparaat.

Open de map via een webserver op deze computer, bijvoorbeeld vanuit de repository:

```
python3 -m http.server
```

Ga daarna naar `vastgoed/`. Het lege voorbeeld staat op `vastgoed/?voorbeeld=1`.

Het bord zelf (`index.html`), de agenda en het alarm zijn hier niet aangezet.
