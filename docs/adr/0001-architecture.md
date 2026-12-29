# ADR 0001: Hol fusson a játék magja, és milyen nyelven készüljön?

- **Állapot:** elfogadva 2026-12-29-én, az 1. fázis próbája igazolta
- **Háttér:** [megvalósíthatósági elemzés](../feasibility.md)

## A döntés röviden

1. **A mag böngészőben és szerveren is futtatható legyen.** Gyakorlásnál a böngészőben fut, egy későbbi vizsgamódban a szerveren.
2. **A projekt végig TypeScriptben készüljön:** React kliens, Node.js szerver, közös mag.

## Miről döntünk?

A *mag* a szimuláció: tudja, mi mihez van kötve, mi a hiba, és megoldódott-e a hibajegy. Két külön kérdés van:

- **Hol fut a mag?** Ettől függ, hogy a játékos kiolvashatja-e a rejtett hibát.
- **Milyen nyelven készül?** Ez a rejtettséget nem befolyásolja. A szerveren futó TypeScript ugyanúgy rejt, mint a C#, a böngészőben futó C# pedig ugyanúgy kiolvasható, mint a TypeScript.

## Kiinduló feltételek

| Feltétel | Következmény |
|---|---|
| Később kellhet vizsgamód | A magnak tudnia kell a szerveren futni |
| Rövid hálózatkiesésnél a játék megállhat, de semmi nem veszhet el | A kapcsolat nélküli játék előny, de nem kötelező |
| A fejlesztés főleg AI-val történik, emberi irányítással | Számít az egységes kód, a gyors teszt és az átnézhetőség |
| A várható terhelés ismeretlen | Olcsón kell indulni, és tudni kell bővíteni |
| Az első verzió önálló kezdőknek készül | A vizsgamód nem része az első verziónak |
| Az interaktív felület a munka nagy része | A felületi eszközök minősége sokat számít |

## 1. kérdés: hol fusson a mag?

| Szempont | Csak böngészőben | Csak szerveren | Mindkét helyen futtatható |
|---|---|---|---|
| **Rejtett állapot** | Nincs, a hiba kiolvasható | Mindig rejtett | Vizsgánál rejtett, gyakorlásnál nem |
| **Hamis eredmény kiszűrése** | Csak ha a szerver is tudja futtatni | Magától megvan | Újrajátszással |
| **Reakcióidő** | Azonnali | Minden művelet hálózati kérés | Gyakorlásnál azonnali |
| **Kapcsolatkiesés** | Tovább játszható | Megáll, a munkamenetet menteni kell | Gyakorlásnál tovább játszható |
| **Szerverköltség** | Kicsi | A játékosok számával nő | Csak a vizsgázók számával nő |
| **Saját hostolás** | Egyszerű | Egyszerű, de erősebb gép kellhet | Egyszerű |
| **Tesztelhetőség** | Egy futási mód | Egy futási mód | **Két futási mód**, ugyanazokkal a tesztekkel |
| **Vizsga, tanári felület** | Korlátozott | Jó alap | Jó alap |
| **Többjátékos mód** | Át kellene építeni | Legjobb alap | Szerveroldali móddal lehetséges |
| **Kezdeti bonyolultság** | Legkisebb | Közepes: munkamenetek kezelése | Közepes: aszinkron határ és determinizmus |

### Értékelés

**Csak böngészőben:** a legegyszerűbb, de zsákutca, ha vizsgamód kell.

**Csak szerveren:** komoly alternatíva. Egyetlen futási módja van, nem kell újrajátszani és szinkronizálni, és a hálózatkieséssel kapcsolatos feltételt is teljesíti. Ára, hogy minden gyakorló játékos szervermunkát jelent, miközben a terhelés ismeretlen, és a rejtettségre a gyakorlásnál nincs szükség.

**Mindkét helyen futtatható (javasolt):** olcsón indul, és a vizsgamód a motor átírása nélkül hozzáadható. Az ára a két futási mód és néhány szigorú szabály a magra.

### Amit a rejtett állapot nem old meg

- A feladatok nyilvánosak, ezért a megoldás a tárhelyről is kikereshető. Vizsgához véletlenített, nem nyilvános feladatok kellenek.
- Az ellen, hogy más vagy egy AI oldja meg a feladatot, csak felügyelet véd.

## 2. kérdés: milyen nyelven?

| Szempont | A: végig TypeScript | B: végig C# (Blazor WebAssembly) | C: C# mag, React felület |
|---|---|---|---|
| **Futás a szerveren és a böngészőben** | Igen, közvetlenül | Igen, .NET-futtatókörnyezettel | Igen, de a böngészőben nyelvi híd is kell |
| **Interaktív felület** (kábelhúzás, terminál, ablakok) | Erős, sok kész elem | Közepes, néhol JavaScript kell | Erős |
| **A szimuláció modellezése** | Jó | Nagyon jó | Nagyon jó |
| **Típusbiztonság futáskor** | Nincs, külön ellenőrzés kell | Van | A magban van, a határon ellenőrizni kell |
| **Első letöltés** | Legkisebb | Nagyobb, több MB | Böngészőben futó magnál a legnagyobb |
| **Nyelvek és eszközkészletek** | 1 | 1, kevés JavaScripttel | 2 |
| **Tesztelhetőség** | Jó, egy tesztkörnyezet | Jó, egy tesztkörnyezet | Két tesztkörnyezet és a híd tesztjei |
| **AI-val való fejleszthetőség** | Erős: egy nyelv, sok nyilvános minta | Jó: egy nyelv, szigorú fordító, kevesebb felületi minta | Gyengébb: minden módosítás két nyelvet érinthet |
| **Karbantartás** | Több külső csomag, gyakoribb frissítés | Kevesebb külső csomag, kiszámítható kiadások | Mindkettő terhe |
| **Lehetséges közreműködők** | Legszélesebb kör | Szűkebb kör | Akik mindkettőt ismerik |
| **Saját hostolás** | Egy alkalmazáskonténer | Egy alkalmazáskonténer | Egy alkalmazáskonténer |

### Adatok és bizonytalanságuk

- Egy kis .NET 10-es Blazor-alkalmazás letöltése [egy mérés szerint](https://www.csharp-coder.com/2026/08/blazor-webassembly-tutorial-2026-build.html) tömörítve 2,1–2,8 MB. Reactnél [egy blog](https://sviluppatoremigliore.com/en/blog/blazor-in-production) 100–300 KB-ot becsül. Saját mérés nem készült.
- A 2025-ös Stack Overflow-felmérésben a válaszadók 43,6%-a használt TypeScriptet és 27,8%-a C#-ot ([másodlagos forrás](https://fosspost.org/coding/javascript-statistics/)).
- A C# mag Blazor nélkül is futtatható a böngészőben, ezt a [Microsoft dokumentálja](https://learn.microsoft.com/en-us/aspnet/core/client-side/dotnet-interop/wasm-browser-app).
- A többi értékelés szakmai megítélés, nem mérés.

### Értékelés

**A (javasolt):** a munka nagy része interaktív felület, és ebben ez a legerősebb. A közös mag külön futtatókörnyezet nélkül fut mindkét oldalon. A futásidejű típusok hiányát sémaellenőrzéssel, szigorú fordítóval és a réteghatárokat őrző lintszabályokkal kell pótolni.

**B:** jó második választás. A modellezés tisztább, és a fordító több hibát kiszűr. A felület több saját munkát kér, az első betöltés nagyobb.

**C:** csak akkor indokolt, ha a mag kizárólag a szerveren fut, és a C# fontosabb az egységes kódnál. A böngészőben is futó maggal a két világ költsége összeadódik.

## Mi változtatná meg a javaslatot?

| Ha ez igaz | Akkor ez a jobb |
|---|---|
| A C#-kódot lényegesen biztosabban tudod átnézni, mint a TypeScriptet | B |
| A rejtett állapot már gyakorlásnál is kötelező | Csak szerveren futó mag, A vagy C nyelvi változattal |
| Biztosan nem lesz vizsga, ranglista vagy tanúsítvány | Csak böngészőben futó mag |

Mivel a fejlesztés AI-val történik, az átnézhetőség a legfontosabb ezek közül: a kódot végül neked kell megítélned.

## Szabályok

1. **A mag tiszta.** Nem ér el felületet, adatbázist, hálózatot, órát vagy véletlengenerátort. Az időt és a véletlen kezdőértékét kívülről kapja.
2. **Minden játékosi művelet naplózott parancs.** Azonos kezdőállapot és napló azonos eredményt ad.
3. **A felület csak a látható állapotot kapja meg.** Teszt ellenőrzi, hogy a rejtett hiba nincs benne. Böngészőben futó magnál ez tervezési határ, nem védelem.
4. **A felület nem tudja, hol fut a mag.** Egy közös, aszinkron `GameSession` felületen át beszél vele.
5. **A mentés verziózott:** feladat- és motorverzió, kezdőérték, lépésnapló.

Szerkezet:

```
packages/engine    tiszta mag: modell, parancsok, hálózat, operációs rendszer, értékelés
packages/content   hibajegyek és irodák adatfájlként, angol és magyar szövegekkel
packages/shared    hibakezelés, naplózás, API-sémák
apps/web           React felület, funkciónkénti szeletekben
apps/server        Node.js szerver: belépés, haladás, ellenőrzés; PostgreSQL
```

A requirements.md rétegei így felelnek meg ennek:

| Kért réteg | Hol van? |
|---|---|
| Entity modell, App | `packages/engine` |
| Presenter | A látható állapot és a szeletek nézetmodelljei |
| UI | `apps/web` |
| DB | `apps/server` |

## Következmények

**Előnyök**
- Olcsón indítható, a gyakorlás alig terheli a szervert.
- A vizsgamód később hozzáadható.
- A lépésnapló egyszerre szolgálja az ellenőrzést, a módszer-visszajelzést és a hibák reprodukálását.

**Hátrányok**
- A determinizmusra és a réteghatárokra folyamatosan figyelni kell.
- A gyakorló módban a hiba kiolvasható a böngészőből.
- A motor változásakor a régi lépésnaplók érvénytelenné válhatnak.

## Az 1. fázis próbájának eredménye

Az 1. hibajegy (kihúzott patch kábel) helyi és szerveroldali munkamenettel is végigjátszható.

| Feltétel | Teljesült? | Mi igazolja? |
|---|---|---|
| Ugyanazok a lépések mindkét helyen ugyanazt az eredményt adják | igen | `apps/server/src/app.test.ts` lépésenként összeveti a kettőt; a Playwright mindkét módban végigjátssza |
| A felület nem ágazik el a futás helye szerint | igen | Csak az `apps/web/src/main.tsx` választ; a felületben lintszabály tiltja a motor belső részeit |
| A szerver válaszaiban nincs benne a rejtett hiba | igen | `apps/server/src/app.test.ts`, és a válaszok sémája minden ismeretlen mezőt elutasít |

A kliens teljes JavaScript-csomagja tömörítve kb. 103 KB.

### Amit a vizsgamódhoz még meg kell oldani

- **A hibajegy tartalma ma a kliensben is benne van**, szerveroldali játéknál is, mert a szövegek és a kiinduló állapot egy csomagban vannak. Vizsgafeladatnál a szövegnek a szerverről kell jönnie, a kiinduló állapot pedig nem kerülhet a kliensbe.
- **A szerveroldali munkamenetek a memóriában élnek**, ezért a szerver újraindításakor elvesznek. A lépésnaplóból visszaállíthatók, ha azt adatbázisba mentjük.
