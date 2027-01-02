# EuroPhase (tárhely: GridFlow-Analytics-v3)

**Folytatáshoz először ezt olvasd:** [app/docs/33-projektallapot.md](app/docs/33-projektallapot.md) – a projekt állapota, ismert hibák és teendők (2026-12-25).

**Európai átépítés (tulajdonosi döntés, 2026-12-25):** a munkaterv és a munkarend: [app/docs/34-europai-koncepcio.md](app/docs/34-europai-koncepcio.md), a haladás: [app/docs/35-haladas.md](app/docs/35-haladas.md). Az új oldal az `epites/europa` ágon készül, több rövid oldalként. Ha egy régebbi leírás (például az `app/AGENTS.md` „One coherent page” pontja) ennek ellentmond, a koncepció az érvényes. A `main`-re továbbra is csak tulajdonosi jóváhagyással kerülhet változás.

**Márkanév (tulajdonosi döntés, 2026-12-24): EuroPhase – European Energy Intelligence.** Minden látogatói felületen ezt használd (magyar névelő: „az EuroPhase”), a logó: `app/assets/europhase-icon.svg`. Az élő cím: https://europhase.eu (a régi github.io cím 301-gyel ide irányít, ezért a workflow-kban a curl mindig -L kapcsolóval fut). A tárhely neve, a User-Agent szövegek és a belső azonosítók (GF*, tesztfájlnevek) egyelőre a régi nevet viselik; a „GridFlow” nevet új feliratba ne írd vissza.

Az alkalmazás az `app/` könyvtárban van. Az [app/AGENTS.md](app/AGENTS.md) tartalmazza a termékkoncepciót, a műszaki és adatminőségi szabályokat. A [PROGRESS.md](PROGRESS.md) az átvezetés és az ellenőrzések kiindulópontja.

A v3 az egyetlen fejlesztési repository. A GridFlow v2 különálló, kikapcsolt projekt: kezeld úgy, mintha nem létezne (tulajdonosi döntés, 2026-12-24); semmit ne olvass belőle, ne írj bele, ne hivatkozz rá, és ne függj tőle. A `main` összeolvasztása, a Pages átállítása, a publikálás és az adatág módosítása külön tulajdonosi jóváhagyást igényel.
