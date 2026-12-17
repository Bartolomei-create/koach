# Koach

Koach is het bord. In deze repository staat alleen de pagina. Geen gegevens.

Bovenaan staan twee knoppen, ook als het scherm smal is.

**Memento & skelet** opent een blad. Bovenaan een knop naar het Memento. Daaronder I GroBot als aanspreekpunt, en daarna de onderdelen, van boven naar beneden, elk uit te klappen. Tekst en links komen uit `board.json` in koach-data, de velden `memento` en `skelet`. Staan die er niet, dan werkt de Memento-knop nog en blijft de rest leeg. Een veld dat dit bord niet kent, blijft bij het bewaren staan. `?voorbeeld=1` toont verzonnen namen en voorbeeldlinks. Die worden niet opgeslagen.

**+ Kaartje** (uit chat) zet direct een kaartje op het bord: titel, korte notitie, lijn, een optionele link en een optionele herinneringsdatum. Lokaal, en via de bestaande koppeling ook in `board.json`. Alleen Bart vinkt af. Niets wordt verwijderd.

De startpagina, bovenaan, is een rij vensters. De namen komen uit een lijst. Een andere naam op het bord komt er als venster bij. Een klik opent de laag daaronder: de vaste taken van de ene agent achter dat bord, en de kaartjes in het agendablok, op volgorde van prioriteit. In de fik eerst, daarna wacht. Functies die niet zijn ingevuld, blijven leeg: nog niet ingevuld.

Daarboven staat het ontvangstvak van I GroBot. Hij is alleen ontvangst. Wat je daar zet, wordt een kaartje op het gekozen bord. De chat zelf zit er niet in, en I GroBot wordt niet vervangen.

Een kaartje houdt titel, korte tekst, één aanvulling (datum plus tekst), afvinken en archief. De prioriteit is in de fik of wacht. Plan, Op stapel, Kies een stapel en Bovenop staan niet meer in de bediening. Wat er al aan plan- of stapelgegevens in `board.json` staat, blijft bewaard.

Per venster staat wat er draait, wat op Bart wacht, en een link naar dat bord. Bij Administratie staat ook de plek voor n8n en de MSI-keten. Die stand wordt hier niet gelezen: onbekend.

Blouwdruk, Blikmeester, Administratie en Privé verwijzen naar hun regelbestand in koach-data, tak main: `laag1/cellen/blouwdruk.yaml`, `blikmeester.yaml`, `administratie.yaml` en `prive.yaml`. De link wijst naar main. Staat een bestand alleen nog op een open tak, dan is het op main nog niet te zien. De tekst uit die bestanden staat niet op dit bord.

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

## Notion in de kop

Opent een bord via `#laag=…`, dan staan in de kop, links naast de titel, de links van die lijn. Ze komen uit `notion` op de lijn in `board.json`. Een lege lijst, of geen veld, laat de kop zoals hij was. Elk bord leest alleen zijn eigen lijn. De adressen staan in koach-data, niet in deze pagina.

```json
{ "notion": [ { "naam": "Naam van de pagina", "url": "https://app.notion.com/p/…" } ] }
```

## Bovenste laag

Bovenaan de pagina, boven de lijnenkaart, zit een doorklik. Eerst Laag 0, dan de printplaat, dan de cellen. Alleen verwijzingen naar bestanden in koach-data. De tekst van die bestanden staat niet in deze repository.

Elke cel en elke BV wijst naar dezelfde Laag 0 (`laag0/dna.yaml`) en dezelfde Laag 1 (`laag1/box-administratie.yaml` en `laag1/bandbreedtes.yaml`). De namen op het bord zijn Blouwdruk, Blikmeester, Administratie en Privé, en de BV's Square Knot B.V., Bernhard Beheer B.V., Zandlooper B.V. en Bankiert Vast Goed.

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
