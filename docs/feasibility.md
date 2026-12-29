# NetFixr: megvalósíthatósági elemzés

Állapot: 2026-12-29. Alapja a [requirements.md](../requirements.md).

## Összefoglaló

A NetFixr böngészős oktatójáték. A játékos egy kisiroda informatikai infrastruktúráján tanulja meg a hibakeresést és az üzemeltetést.

**A játék megvalósítható**, és nem kellenek hozzá valódi virtuális gépek: egyszerűsített, saját szimuláció elég. A legtöbb munka a szimulációban és a feladatok tartalmában van, nem a grafikában.

A projekt végig TypeScriptben készül, a játék magja a böngészőben és a szerveren is futtatható. Az indoklás a [0001-es architektúra-döntésben](adr/0001-architecture.md) olvasható.

## Hasonló projektek

| Projekt | Mit tud | Miben más a NetFixr |
|---|---|---|
| [BouazizFortas95/network-simulator](https://github.com/BouazizFortas95/network-simulator) (MIT) | 3D iroda, kábelezés, DHCP, DNS, WiFi, VLAN, küldetések és hibák | A leírása nem említ operációsrendszer-szimulációt, szerverbeállítást vagy nyomtatót |
| [michael-borck/netsim](https://github.com/michael-borck/netsim) (MIT) | Felülettől független TypeScript hálózati motor, Linux-parancsok, automatikus értékelés | Nincs iroda, rack vagy Windows |
| [netsim.dev](https://netsim.dev/) (AGPL-3.0) | Kapcsolók és routerek parancssora, 33 vezetett labor | Csak hálózattal foglalkozik |
| Steam-játékok, például [Data Center Simulator](https://store.steampowered.com/app/4535710) | Adatközpont, kábelezés | A talált játékok többsége adatközpontban játszódik, nem kisirodában |

Olyat nem találtunk, amely a teljes kisirodai üzemeltetést lefedi a kábeltől a munkaállomáson és a szerveren át a nyomtatóig. A keresés nem volt teljes körű. A projekteket a leírásuk alapján néztük meg, nem próbáltuk ki őket.

## Megvalósíthatóság területenként

| Terület | Nehézség | Megjegyzés |
|---|---|---|
| Szobák, rack elöl és hátul, kábelezés | közepes | 2D-ben jóval olcsóbb, mint 3D-ben |
| Hálózat (kapcsolat, IP, DHCP, DNS, NAT) | közepes | Tiszta logika, jól tesztelhető |
| Router- és nyomtatóbeállítások | könnyű | Űrlapok a közös állapot fölött |
| Linux-terminál | közepes | Szűk, saját parancskészlettel |
| Windows-asztal | közepes–nehéz | Szigorú határ nélkül elszabadul |
| Nulláról építős feladatok | nehéz | Sok helyes megoldás van, a végállapotot kell ellenőrizni |
| Feladatok két nyelven | folyamatos munka | Hosszú távon a legnagyobb tétel |

## Döntések és indoklásuk

| Téma | Döntés | Miért? |
|---|---|---|
| Megjelenítés | 2D, SVG: alaprajz, szobanézet, rack elöl és hátul | Gyorsan készül, gyenge gépen is fut, jól tesztelhető |
| Szimuláció | Saját, egyszerűsített, állapotalapú motor | Kábel, áram, operációs rendszer és nyomtató egyetlen modellben kezelhető |
| Szerver | Vékony szerver már az első verzióban | A fiókhoz és a haladás mentéséhez kell |
| Adatbázis | PostgreSQL | Jó JSON-kezelés a mentésekhez, visszagörgethető sémafrissítés |
| Adatelérés | Drizzle ORM | Típusos és SQL-közeli, lásd [ADR 0002](adr/0002-data-access.md) |
| Feladatok tárolása | Verziókezelt fájlokban, nem adatbázisban | Átnézhetők és automatikusan tesztelhetők |
| Belépés | Az első 5 feladat vendégként is játszható, utána fiók kell | Kipróbálható regisztráció nélkül |
| Fiók | Becenév és jelszó, opcionális e-mail, helyreállító kód | Kevés személyes adat, mert kiskorúak is játszhatnak |
| Kódszervezés | Clean mag, köré vertical slice funkciók | A mag gyorsan tesztelhető, a funkciók egy helyen bővíthetők |
| Célközönség | Önálló kezdők | Nem kell azonnal tanári felület |
| Operációs rendszerek | Csak az készül el, amit egy feladat használ | Tartható méret |
| Játékmenet | Hibajegyek, szintekbe rendezve | Ez áll a legközelebb a valódi üzemeltetői munkához |
| Értékelés | Működő végállapot, utána visszajelzés a módszerről | Több jó megoldás is érvényes, és a gondolkodást is tanítja |
| Csalásvédelem | A szerver újrajátssza a lépésnaplót; vizsgamód később kellhet | A hamis eredmény kiszűrhető kevés munkával |
| Kábelezés | Portok összekötése, kábeltípus, LED-ek, kábelteszter; krimpelés nem | Visszaadja a valódi fizikai hibakeresést |

A vendégkorlát terelés, nem másolásvédelem: a kód és a feladatok nyilvánosak.

## Az első verzió

- **Helyszín:** szerverszoba, nagy iroda, titkárság, vezetői iroda.
- **Eszközök:** egy rack (router, switch, patch panel, szerver, szünetmentes táp), 3-4 munkaállomás Windowszal és Linuxszal, egy hálózati nyomtató, WiFi.
- **Tartalom:** 8-10 hibajegy három szinten.

Az alábbi lista előzetes. A 3. fázis tervezésekor véglegesítjük.

| # | Szint | Hibajegy | Terület | Vendégként |
|---|---|---|---|---|
| 1 | 1 | Nincs net: kihúzott patch kábel | fizikai | igen |
| 2 | 1 | Nem indul a gép: táp vagy UPS-kimenet | fizikai | igen |
| 3 | 1 | Szakadt ér a fali kábelben | kábelteszter | igen |
| 4 | 2 | Rossz statikus IP vagy maszk | Windows | igen |
| 5 | 2 | Van IP, nincs névfeloldás: hibás DNS | Linux | igen |
| 6 | 2 | A nyomtató új címet kapott | nyomtató, DHCP | nem |
| 7 | 2 | Nem kap címet az új gép: betelt a DHCP-tartomány | router | nem |
| 8 | 3 | Leállt a megosztás szolgáltatása | szerver | nem |
| 9 | 3 | Két DHCP-szerver a hálózaton | összetett | nem |
| 10 | 3 | Új munkaállomás bekötése végponttól végpontig | bővítés | nem |

## Fázisok

| Fázis | Eredmény | Állapot |
|---|---|---|
| 0. Döntés | Ez a dokumentum és az architektúra-döntés | kész |
| 1. Technikai próba | Az 1. hibajegy végigjátszható, helyi és szerveroldali munkamenettel is | kész |
| 2. Motor és eszközök | Az első 5 hibajegy végigjátszható fiók nélkül | tervezett |
| 3. Tartalom és szerver | Többi hibajegy, tippek, fiók, haladás | csak irány, a 2. fázis után tervezzük meg |

A kiadás és a saját hostolás későbbi feladat. A tervezett megoldás egy Docker Compose-csomag az alkalmazással és a PostgreSQL-lel.

## Tesztelés

| Réteg | Mit bizonyít? | Mennyiség |
|---|---|---|
| Egységteszt | Minden funkcionális ág helyes: siker, hiba, határeset | Sok, ez a fő védvonal |
| Hibajegyteszt a motoron, böngésző nélkül | A jegy induláskor hibás, a mintamegoldással megoldódik, mindkét nyelven teljes | Jegyenként automatikus |
| Integrációs teszt | Az API és a valódi PostgreSQL együttműködik | Végpontonként néhány |
| Végigjátszás böngészőben (Playwright) | A modulok összeállnak, a játék végigjátszható | Kevés |

- Egy funkció csak a teszteivel együtt számít késznek.
- Minden javított hiba kap egy tesztet, amely a javítás nélkül elbukik.
- A motorban minden ág fedett, kivétel csak indoklással lehet. Az ágfedettséget a CI méri.
- A Playwright nem ismétli meg az egységteszteket.

## Kockázatok

| Kockázat | Kezelés |
|---|---|
| A Windows-szimuláció elszabadul | Csak olyan képernyő készül, amelyet hibajegy használ |
| A tartalom lassabban készül, mint a kód | Már az elején legyen fájlformátum és automatikus feladatellenőrzés |
| A motor változása elrontja a régi mentéseket | Verziózott mentés; eltérésnél a jegy újraindítható |
| A megoldások kiolvashatók a nyílt kódból | Gyakorlásnál elfogadjuk; vizsgához véletlenített, nem nyilvános feladatok kellenek |
| Kiskorúak személyes adatai | Kevés adat, törölhető fiók, indulás előtt jogi ellenőrzés |
| Védjegyek | Saját ikonok; a Windows csak névként szerepel, logó nélkül |
| Az AGPLv3 feltételei hálózati használatnál | A játékban legyen látható hivatkozás a futó verzió forráskódjára |

## Nyitott kérdések

Egyik sem akadályozza a 2. fázist. Ha nincs más igény, az alapértelmezés szerint haladunk.

| Kérdés | Alapértelmezés |
|---|---|
| Ki készíti a grafikát? | Egyszerű, saját SVG-készlet |
| Pontosan melyik CC licenc legyen a képeken? | CC BY-SA 4.0 |
| Mi legyen a feladatszövegek licence? | CC BY-SA 4.0 |
| Játszható legyen mobilon? | Asztali gépen és tableten igen, telefonon nem |
| Járjon büntetés a tippekért? | Nem, csak a visszajelzésben látszanak |
| Mikor nyíljon a következő szint? | Ha a szint jegyeinek kb. 70%-a kész |
| Nyilvános legyen a GitHub-tárhely az elejétől? | Az első játszható változattól |
| Milyen nyelvű legyen a kód és a dokumentáció? | A kód angol, a dokumentáció angol és magyar |

## Követelmények nyomon követése

| Követelmény | Állapot | Hol jelenik meg? |
|---|---|---|
| Rack, munkaállomások, aljzatok, kábelek, nyomtató | eldöntve | Az első verzió eszközei |
| 2D vagy 3D | eldöntve | 2D |
| Hibajavító gondolkodásmód tanítása | eldöntve | Módszer-visszajelzés |
| Kezdőknek hibakeresés és bővítés | eldöntve | 1-10. hibajegy |
| Haladóknak nulláról építés | elhalasztva | Az első verzió után |
| Illusztratív, márkafüggetlen grafika | eldöntve | Saját SVG-készlet |
| Bejárható szobák, látható eszközök és kábelek (táp, hálózat) | eldöntve | Alaprajz és szobanézet |
| Rack elölről és hátulról | eldöntve | Racknézet |
| Kábelezés és diagnosztikai eszközök | eldöntve | 1-3. hibajegy, kábelteszter |
| Eszköz-, szerver- és munkaállomás-beállítás | eldöntve | 4-10. hibajegy |
| Egyszerűsített beállítófelületek | eldöntve | Csak a feladathoz kellő menüpontok |
| Szimulált munkaállomás alapparancsokkal | eldöntve | Linux-terminál és Windows-parancssor |
| Windows-asztal alapbeállításokkal | eldöntve | 2. fázis |
| Többnyelvűség, angol alap és magyar fordítás | eldöntve | A hibajegyteszt mindkét nyelvet ellenőrzi |
| Kisirodai infrastruktúra az első verzióban | eldöntve | Az első verzió |
| Nehezebb feladatok később | elhalasztva | Az első verzió után |
| Szintek | eldöntve | Három szint |
| VSCode és GitHub | eldöntve | A követelmény szerint |
| Webes nyelv | eldöntve: TypeScript | [ADR 0001](adr/0001-architecture.md) |
| Clean rétegek, vertical slice | eldöntve | Clean mag, köré szeletek |
| A mag futási helye | eldöntve: böngésző és szerver | [ADR 0001](adr/0001-architecture.md) |
| Automatizálható tesztelés | eldöntve | Tesztelés fejezet |
| Közös hibakezelés és naplózás | eldöntve | Külön közös modul |
| Adatbázis | eldöntve | PostgreSQL, Drizzle |
| Hostolt böngészős játék | eldöntve | Böngészős kliens és vékony szerver |
| Saját hostolás | elhalasztva | Docker Compose, a kiadással együtt |
| AGPLv3 a kódra, CC SA a képekre | eldöntve | A CC licenc pontos változata nyitott |
