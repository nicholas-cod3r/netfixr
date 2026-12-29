- IT üzemeltetői játék ahol egy iroda infrastruktúráját kell karban tartani.

- Van benne:
  
  - rack szekrény (switch, router, patch panel, szerver, szünetmentes stb.)
  
  - munkaállomások (Linux, Windows)
  
  - fali aljzatok, kábelek
  
  - nyomtató
  
  - stb.

- Az iroda lehet 3D vagy 2D is, amit könnyebb vizuálisan megjeleníteni. A lényeg, hogy nem a grafikai megoldásokon van a hangsúly, hanem az operatív feladatokon.

- A cél, hogy a játékos (diák vagy bármilyen érdeklődő) elsajátítsa a hibajavításhoz, üzemeltetéshez szükséges gondolkodásmódot, mindezt gyakorlatban.

- A jártasabbak számára legyen olyan feladat, ahol a különböző komplexitású infrastruktúrát kell a nulláról felhúzni.

- A kezdők számára inkább működő infrastruktúra kiegészítése, vagy hibakeresési feladatokra van szükség.

- A grafikai megoldás legyen illusztráció, tehát nem szükséges az eszközök pontos képe. Lehetőség szerint inkább márkafüggetlen illusztratív eszközök legyen, persze ahol nincs más lehetőség (pl. Windows desktop) ott lehet nevesíteni.

- A játékos be tudjon menni a szobákba: pl. szerverszoba, irodák, titkárság stb.

- A szobákban lássa a munkaállomásokat, eszközöket, a fali csatlakozókat, kábelezést (táp, hálózat).

- A rack szekrényben az eszközöket, elölről és hátulról.

- A feladatok nehézségtől függően tartalmazhatnak (külön és vegyesen is):
  
  - kábelezés, fizikai infrastruktúra, diagnosztikai eszközök (pl. UTP kábelteszter)
  - eszköz konfiguráció (pl. router, nyomtató)
  - szerver konfiguráció
  - munkaállomás konfiguráció

- Amikor egy eszközt beállít ott nem szükséges minden paramétert látnia, hanem egyszerűsített változat is elég, ahol a játékhoz vagy a feladathoz való menüpontok vannak (pl. egy vezetéknélküli routerben legyenek beállítható az elemi funkciót WAN, WiFi, DHCP stb., de nem kellenek extra funkciók pl. QoS, VPN stb., kivéve ha a feladat megkívánja.

- A munkaállomások szimulált, egyszerűsített környezetben fussanak, alap parancsokkal.

- A Windows gépek esetén Desktop felület is jó lenne, de itt is elégendőek csak az alapvető beállító képernyők.

- A játék több nyelvű, a kiindulási alap angol, magyar fordítással első körben.

- A kezdeti változatban egyszerű kiscéges infrastruktúra elég, pár munkaállomással. Ezen legyenek jó feladatok és szimulált hibák.

- Később bővítjük a nehezebb, komplexebb feladatokkal.

- Azt is el tudom képzelni, hogy különféle Level-ek vannak, amiken lehet feljebb jutni.



Fejlesztői környezet:

- VSCode

- Valamilyen webes nyelv (ez döntést igényel még!)

- Kód: Github

Architektúra:

- Többrétegű, alapvetően Clean: DB, Entity modell, App, Presenter, UI.

- De a funkciók lehetnek vertical slice modellben is.

- Fontos a jól automatizálható tesztelés.

- A közös funkciók: hibakezelés, naplózás stb. külön shared modulokba.

- Az architektúra még nem fix, döntést igényel!

Adatbázis:

- döntést igényel!

Futtató környezet:

- Alapvetően host-olt böngészős játék, de aki szeretné saját maga is host-olhatja.

License:

- AGPLv3

- a képek, grafikai elemek: valamilyen CC SA


