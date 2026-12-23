# Dutch word list

The Dutch catalogue (`nl.ts`) uses one Dutch word for each term that the player sees (ADR-033, point 4). The English terms are
the terms of the glossary (`docs/architecture/12-glossary.md`). The Dutch is the Dutch of Flanders: "gemakkelijk", not
"makkelijk"; "aanmelden", not "inloggen".

Add a row before you use a new term in `nl.ts`. Do not use a second Dutch word for a term in the list.

## The board

| English | Dutch | Note |
| --- | --- | --- |
| cell | vakje | Never "cel" |
| row | rij | |
| column | kolom | |
| box | blok | The 3 × 3 block. Never "vak" or "vierkant" |
| grid | rooster | The whole sudoku |
| digit | cijfer | |
| given | gegeven cijfer | A printed digit. Locked |
| entry | ingevuld cijfer | A digit of the player |
| placed | geplaatst | A digit that fills all its cells, on the keypad |
| notes | notities | The small pencil marks |
| candidate | kandidaat | A digit that can still go in a cell |
| empty | leeg | |
| area (code and glossary: region) | gebied | A group of Tectonic cells inside thick lines |
| thick line (code and glossary: wall) | dikke lijn | The line between two areas. Its button is "Dik" |
| thin line (Tectonic) | dunne lijn | The edge between two cells of one area. Its button is "Dun" |
| mine (a scanned digit) | mijn cijfer | A digit of the player on the correction screen. The glossary term is entry |
| lattice | rooster | The grid of cells of a Tectonic game. Same word as grid |
| neighbours | buren | The 8 cells that touch a Tectonic cell, also on the diagonal |

## The game

| English | Dutch | Note |
| --- | --- | --- |
| game | spel | "Nieuw spel" |
| puzzle | puzzel | |
| level | niveau | |
| Easy, Medium, Hard, Expert | Gemakkelijk, Gemiddeld, Moeilijk, Expert | |
| hint | hint | The word of Dutch sudoku apps. Never "tip" |
| mistake | fout | |
| solution | oplossing | |
| solve | oplossen | |
| solved | opgelost | |
| time | tijd | |
| pause | pauze | |
| resume | hervatten | |
| undo | ongedaan maken | |
| erase | wissen | |
| technique | techniek | |
| step | stap | |
| new best | nieuw record | |
| finished (a game) | uitgespeeld | "Nog geen uitgespeelde spellen" |
| finished (a scan) | afgewerkt | "een afgewerkte scan" |
| generated puzzle | gemaakte puzzel | A puzzle of the generator |
| home screen | startscherm | "Terug naar het startscherm" |
| game (the puzzle type) | spel | "Tectonic-spellen komen eraan". The names Sudoku and Tectonic stay as they are |
| pivot | spil | The middle cell of an XY-wing or XYZ-wing |

## Stats

| English | Dutch | Note |
| --- | --- | --- |
| stats | statistieken | |
| reset (stats) | verwijderen | "Statistieken verwijderen". Same word as delete |
| win, won | gewonnen spel, gewonnen | |
| lost | verloren | |
| win rate | winstpercentage | |
| streak | reeks | "dagen op rij" for a day streak |
| best time | beste tijd | |
| average | gemiddelde | |
| flawless | foutloos | No mistakes and no hints |
| abandoned | gestopt | A game the player left |
| played | gespeeld | |

## Scanning

| English | Dutch | Note |
| --- | --- | --- |
| scan | scan, scannen | |
| photo | foto | |
| image | afbeelding | An imported image |
| photo library | fotobibliotheek | |
| camera | camera | |
| retake | opnieuw | "Neem de foto opnieuw" |
| try again | opnieuw proberen | A button after a failed scan |
| fix by hand | zelf aanpassen | A button that opens the correction of a failed scan |
| printed | gedrukt | A kind of a scanned digit |
| handwritten | handgeschreven | |
| check (a cell) | nakijken | The check of an uncertain cell |
| check the grid (verify) | controleren | The check of a full grid |

## The app

| English | Dutch | Note |
| --- | --- | --- |
| settings | instellingen | |
| language | taal | |
| system | systeem | The language of iOS |
| theme | thema | |
| appearance | weergave | |
| Auto, Light, Colour | Automatisch, Licht, Kleur | |
| assists | hulpmiddelen | |
| haptics | trillingen | |
| feedback | feedback | |
| account | account | |
| sign in | aanmelden | |
| sign up | registreren | |
| sign out | afmelden | |
| code | code | The e-mail code |
| e-mail | e-mail | |
| back | terug | |
| close | sluiten | |
| cancel | annuleren | |
| continue | verdergaan | |
| delete | verwijderen | |
| sync | synchroniseren | "Gesynchroniseerd" |

## Techniques

The names follow the Dutch sudoku sites where a Dutch name exists. The fish and wing names stay English, as there.

| English | Dutch |
| --- | --- |
| Full house | Laatste vakje |
| Hidden single | Verborgen single |
| Naked single | Naakte single |
| Shared neighbour | Gedeelde buur (needs a native check) |
| Naked subset (Tectonic) | Naakte groep (needs a native check) |
| Hidden subset (Tectonic) | Verborgen groep (needs a native check) |
| Trial and error | Proberen (needs a native check) |
| Pointing | Aanwijzen |
| Box-line reduction | Blok-lijnreductie |
| Naked pair, triple, quad | Naakt paar, naakt drietal, naakt viertal |
| Hidden pair, triple, quad | Verborgen paar, verborgen drietal, verborgen viertal |
| X-wing, Swordfish, Jellyfish | X-wing, Swordfish, Jellyfish |
| Skyscraper | Wolkenkrabber |
| Two-string kite | Vlieger |
| XY-wing, XYZ-wing, W-wing | XY-wing, XYZ-wing, W-wing |
| size | formaat | The grid size of a Tectonic game, for example 5 by 4 |
| small | klein | The Tectonic size 5 by 4 |
| medium (size) | middelgroot | The Tectonic size 8 by 7. The level Medium stays "gemiddeld" |
| large | groot | The Tectonic size 11 by 9 |
| custom | aangepast | The custom Tectonic sheet |
| area size | gebiedsgrootte | The most cells in one area of a custom game |
| start | starten | The button that starts a custom game |
| zoom | zoomen | "Tik op een gebied om in te zoomen" |
| show the whole board | toon het hele rooster | The label of the icon button that returns the zoomed board to scale 1 |
