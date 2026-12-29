# ADR 0002: Hogyan érjük el az adatbázist?

- **Állapot:** elfogadva 2026-12-29-én
- **Bevezetés:** a 3. fázisban, addig nincs adatbázis a projektben

## Döntés

A szerver **Drizzle ORM-mel** éri el a PostgreSQL-t. Bonyolultabb lekérdezésnél közvetlen, paraméterezett SQL is használható.

## Háttér

Az adatbázis szerepe kicsi: fiókok, munkamenetek, haladás és mentések, várhatóan 4-6 tábla. A szimuláció nem használja, a feladatok pedig fájlokban vannak.

| Lehetőség | Előny | Hátrány |
|---|---|---|
| **Drizzle** (választott) | Típusos, SQL-szerű; a séma TypeScript, a migráció átnézhető SQL-fájl | Fiatalabb, változékonyabb, mint a Prisma |
| Prisma | Kényelmes, kiforrott | Saját sémanyelv és kódgenerálás, jobban elrejti az SQL-t |
| Kysely | Típusos, nagyon közel az SQL-hez | A táblatípusokat és a migrációkat külön kell karbantartani |
| Közvetlen SQL | Teljes kontroll | Az eredmények típusa nem ellenőrzött, több kézi munka |

## Szabályok

1. Az ORM csak az `apps/server` adatelérési rétegében jelenhet meg. A `packages/engine` nem tud róla.
2. A lépésnapló és a mentés `jsonb` oszlopba kerül, a kereshető adatok rendes oszlopokba.
3. Minden migrációt átnézünk, mielőtt lefut.
4. Az integrációs tesztek valódi PostgreSQL-en futnak.
