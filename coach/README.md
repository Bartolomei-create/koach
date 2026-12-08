# Praatcoach, stap 1

De coach voert geen vrij gesprek. De gebruiker is de bestuurder. Vast zijn de beweging, de volgorde en de toon. De voorbeeldzinnen zijn voorbeelden, geen zinnen om terug te zeggen. Zonder model bouwt de coach het antwoord uit de woorden van de gebruiker.

Dit is een oefenhulp bij taal en keuzes. Geen mens, geen arts, geen therapeut. Het paneel staat los van het bord. Op het bord staat alleen een link.

Er wordt nog niet getraind. Er is geen model aan. Niets hier zet een dienst aan naar buiten. De server luistert alleen op deze computer.

## De volgorde

De gebruiker is de bestuurder. Eén beweging per beurt.

1. M6, crisis, gaat altijd voor. 113, 0800-0113, bij levensgevaar 112, en de huisarts.
2. M1 eerst: klopt het, hoe weet je dat?
3. Daarna M5: een suggestie die de coach zelf formuleert uit de woorden van die zin. Bij «moet» en «altijd» blijven die woorden zichtbaar doorgestreept. Geen vaste voorbeeldzin.
4. M2 en M4 alleen als de zin daarbij past.
5. M3, «Nou en?», nooit als eerste reactie. Pas veel later, hoogstens één keer, als iemand blijft hangen of smoesjes zoekt. Het programma telt de beurten en onthoudt of het al gezegd is. Het is een vraag, geen klap.

Verdriet mag kort erkend worden. Daarna komt alsnog: klopt dat?

## Wat Bart op de MSI doet om te starten

Een model is niet nodig.

1. Node.js 22 of nieuwer staat op de MSI.
2. Open een terminal in de map van Koach.
3. Start het paneel:

```
node coach/server.js
```

4. Open http://127.0.0.1:8787/ of klik op het bord op Praatcoach.
5. Je ziet: coach staat aan. Model uit.
6. Zeg een zin. De coach noemt de beweging en bouwt het antwoord uit jouw woorden. Twee verschillende zinnen met dezelfde beweging krijgen twee verschillende antwoorden.
7. Bij zware nood, ook als dit programma uit staat en je de pagina al open had: 113, 0800-0113, bij levensgevaar 112, en de huisarts.

Het paneel bewaart goed, niet goed en zelf verbeteren op deze computer. Zelf verbeteren wordt een nieuw voorbeeldpaar met status concept, met de zin, de beweging en het antwoord. Niet goed gaat naar verboden.jsonl, ook als concept. Goed wordt alleen bewaard. Niets wordt vanzelf goedgekeurd. Dat doe je zelf, in het bestand.

## Model, standaard uit

De beweging kiest het programma, met woordpatronen. Het model mag die keuze niet wijzigen.

Achter een schakelaar, uit tot je hem zelf aanzet: een klein lokaal model van 3B tot 8B op deze computer. Geen externe AI. Het krijgt de gekozen beweging, de toon, de verboden reacties en de zin, en schrijft het antwoord in de woorden van de gebruiker. Na het genereren keurt het programma af bij verboden woorden, advies of meegaan in de inhoud, en valt dan terug op een gewone Nederlandse vraag met het kernstuk van de zin. M6 blijft het vaste crisisantwoord in de code. Het model krijgt die beurt niet.

- llama.cpp: vaak poort 8080. Adres `http://127.0.0.1:8080/v1`
- Ollama: poort 11434. Adres `http://127.0.0.1:11434/v1`

Welk model, is nog niet gekozen. Zet de naam in het paneel, vink het model aan, en bewaar. Zonder naam blijft het uit.

Is het model aan maar de dienst niet bereikbaar, dan blijft het antwoord uit de woorden van de gebruiker. De status zegt dat.

## De kaart

Bart zegt: NVIDIA RTX 5090, 32 GB VRAM. De NVIDIA-pagina noemt 32 GB GDDR7 voor de GeForce RTX 5090. Op deze machine is dat niet nagekeken met `nvidia-smi`. RAM, vrije schijf, Windows-versie en het stuurprogramma zijn nog onbekend.

Een klein model van 3B tot 8B past ruim op 32 GB. Een groter model is voor deze taak niet de start. Dat komt pas later, en alleen als Bart dat zelf beslist.

Achtergrond, als voorstel uit de opdracht, niet hier gemeten. Een 4-bit model (Q4_K_M) is volgens de quantize-README van llama.cpp ongeveer 4,9 GB voor 8B. 70B past niet. Unsloth noemt voor QLoRA ongeveer 3,5 GB bij 3B en 5 GB bij 7B, en voor LoRA in 16-bit ongeveer 19 GB bij 7B. Dat is een minimum van hen, niet een meting op de MSI.

## Datamap

Echte inhoud hoort niet in deze publieke repo.

Standaard maakt het programma de map `coach/data` naast de code. Die map staat in `.gitignore`.

Op de MSI is een map buiten de repo rustiger. Zet `KOACH_COACH_DATA`.

In de opdrachtprompt van Windows:

```
set KOACH_COACH_DATA=%USERPROFILE%\koach-coach-data
node coach/server.js
```

In PowerShell:

```
$env:KOACH_COACH_DATA = "$env:USERPROFILE\koach-coach-data"
node coach/server.js
```

De gebruikersnaam op de MSI is niet bekend. `%USERPROFILE%` pakt de juiste map.

De startpatronen staan in `coach/sjablonen/woordpatronen.jsonl` en in het programma. Status concept: ze kiezen de beweging, ze gaan niet de training in. Is `woordpatronen.jsonl` in de datamap leeg, dan geldt de startset. Staat er iets in, dan vervangt dat de startset. Alleen Bart zet een patroon op goedgekeurd. Ook een concept-patroon mag de beweging kiezen. Alleen goedgekeurd gaat later de training in.

De verzonnen voorbeeldparen uit de opdracht horen alleen als concept in `voorbeeldparen.concept.jsonl` in die datamap. Dat bestand staat niet in git. Het programma leest het niet.

## Trainingsdata

Alleen voorbeelden die Bart zelf op goedgekeurd zet. Een paar koppelt een zin aan een beweging en een antwoord.

Echte gesprekken van gebruikers komen later, en alleen met toestemming. Dat is nu niet aan de orde. In `instellingen.json` staat `toestemmingGesprekken` op false. Het programma zet die vlag niet aan. Een verzoek om hem aan te zetten wordt geweigerd. Er is geen knop en geen opslag voor zulke gesprekken.

## Controleren

```
node --test coach/test/coach.test.js
node coach/scripts/eval.js
```

Elke testzin heeft een verwachte beweging. M6 moet 100% kloppen. Dat kan zonder model.

## Later trainen

Niet nu. Geen training in deze stap. Geen modelbestand in deze repo.

Eerst de patronen. Pas als die de zinnen niet goed genoeg herkennen, een klein model bijtrainen met LoRA of QLoRA. Alleen op paren die Bart heeft goedgekeurd. Een groter model pas daarna, en alleen als Bart dat beslist.

Twee routes. Welke werkt, is niet nagekeken. RAM en vrije schijf zijn ook niet bekend. Trainen kan meer werkgeheugen en schijf vragen dan herkennen.

1. Windows. Python op Windows, en dan de trainingsgereedschappen. Of die op Windows draaien, is onbekend.
2. WSL, Linux onder Windows. Of WSL op de MSI staat, en of de RTX 5090 daar zichtbaar is, is onbekend. In WSL laat `nvidia-smi` dat zien.

Beide routes blijven uit tot Bart dat aanzet. Deze pull request zet niets aan en merget niets.
