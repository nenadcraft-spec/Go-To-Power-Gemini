# WHR Rabbit Reflex · Remaster Beta 01

STATUS = KANDIDAT
BASE = 74e5109bb29ca98a51eb81c28d9d95f854aa683c
AUTO_GUESS = BLOCKED

## Ulaz: pregled repozitorijuma

Na osnovnom commitu repozitorijum ima 75 praćenih fajlova, korenski Control Center i 11 direktorijuma projekata. Nije jedan zajednički runtime. Četiri direktorijuma Rabbit Reflex imaju sopstvene HTML/JS/CSS ulaze:

| Direktorijum | Nalaz |
| --- | --- |
| WHR-Rabbit-Reflex-v1.0 | Link koji je Robin odabrao. HTML naslov je v1.2; 3 kôd fajla i 12 WAV resursa. |
| WHR-Rabbit-Reflex-Beta | Naslov v1.5 Beta 1.2. Zaseban pokušaj, druga pravila za crnu rupu. |
| WHR-Rabbit-Reflex-Beta-1.2 | Isti naslov, različiti JS/CSS i ponašanje. |
| WHR-Rabbit-Reflex-Beta-1.3 | HTML naslov Beta 1.2; znatno kraći, drugačiji JS. |

Beta i Beta-1.2 direktno referenciraju lokalni `sound/lobby-music.wav`, ali njihov folder nema praćen `sound` direktorijum. Nisu korišćeni kao izvor za prepisivanje izabranog builda. Nijedna istorijska verzija niti drugi projekat nije menjan. Oznake verzija u putanjama i naslovima nisu dovoljne da se zaključi redosled ili da je nešto stabilniji build.

## LEGO mapa verzije sa zadatog linka

| Deo | Pre remonta | Posle remonta |
| --- | --- | --- |
| UI, pravila u meniju, HUD i preklopi | index.html | index.html; isti ulaz, preciznija uputstva i aktivan zoom van igre |
| Stil i animacije | style.css | isti vizuelni okvir; dodat stil modela i režim smanjenog pokreta |
| Vreme, tempo, izbor pozicije, statistika i skladište | script.js | reflex-core.js: nezavisne funkcije i podešavanja |
| Muzika i zvuk | script.js | audio.js: postojeći MusicEngine i AudioFX, originalni WAV ostaju neizmenjeni |
| Modeli meta i efekti | script.js, DOM/CSS | visuals.js: 10 originalnih SVG silueta i postojeće čestice |
| Petlja partije, kontrole, skoring, hakeri i ciklus meta | script.js | isti Game tok, izdvojeni zavisni delovi i korekcije ponašanja |
| Provera pravila | nije bilo takvih testova u ovom folderu | reflex.test.cjs, bez dodatnih npm paketa |

## Šta se promenilo u igri

- Prva meta je uvek beli zec. Klikabilna površina ima punu veličinu od pojavljivanja; ne raste tokom ulazne animacije. Boja nije jedini signal: bonusi i pretnje imaju različite siluete, a opasne mete isprekidan obod.
- Pozicija se bira tako da meta stane u tablu i ne preklopi aktivnu. Ako nema mesta, redovni raspored pokušava ponovo sledećim taktom. Portal i klon mogu da koriste traženu poziciju samo ako je slobodna; inače dobijaju slobodnu poziciju iz redovnog izbora.
- Beli zec dobija kraći rok kako nivo raste, sa donjom granicom od 720 ms. Zadržani su start od 60 s, 3 početna života, bonusi, crni/beli haker, crna rupa, nivoi i muzika.
- Prazan klik utiče na preciznost. Pogađanje pretnje prekida combo; nestanak bonus mete nije kazna. Desni/srednji klik ne tretiraju se kao pogodak.
- Razmak ne okida seriju akcija dok se drži; komande, pauza i restart imaju jasniji životni ciklus. Rezultat remastera se čuva odvojeno, bez prepisivanja starog rekorda. Neupotrebljiv localStorage više nije razlog za prekid pokretanja.
- Nije dodat novi žanr, checkout, data upload, nalog ili spoljašnji asset servis. Zadržana je postojeća Google Fonts referenca (uz CSS fallback).

## Pokretanje

Otvori `index.html` ili posluži ovaj direktorijum statičkim HTTP serverom. Pritisni **Start Mission**, gađaj klikom ili dodirom. **Space** pokreće/pauzira, **Esc** pauzira. Zvuk se kontroliše postojećim dugmetom.

```sh
node --test WHR-Rabbit-Reflex-v1.0/reflex.test.cjs
```

## Dokaz

Šest automatizovanih provera pravila: deset modela, granice i zauzetost table, prva meta, prazan i pogrešan klik, životni ciklus mete/pauza, odvojen rekord. Test koristi kontrolisani JS sat i stubove za DOM/audio. Nije dokaz dizajna ili dodira na fizičkom telefonu.
