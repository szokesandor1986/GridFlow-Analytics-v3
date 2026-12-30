#!/usr/bin/env bash
# Helyi/kézi csomagösszeállítás. Az éles közzétételt a gyujto-update.yml saját lépése végzi (rsync, demó kizárva).
# A demófájlok szándékosan nem kerülnek a csomagba; a demó a repóban a tests/serve_demo.py szerverrel használható.
set -e
cd "$(dirname "$0")/.."
mkdir -p dist
# oldalak: a hét főmenüpont és a Rendszerkép részletes nézetei (hatarok, muszaki, europa, idojaras, foldgaz)
cp index.html fooldal.html elemzesek.html rendszerkep.html historikus.html nemzetkozi.html modszertan.html rolunk.html eromuvek.html stilus.html adatok.html dist/
cp figyelo.html hatarok.html muszaki.html europa.html foldgaz.html idojaras.html aszaly.html forgotomeg.html stresszradar.html magyarazo.html europe-geo.json hu-geo.json plants.json plants3.json dist/
cp -r assets dist/assets
cp -r adatelemzesek dist/                   # adatvezérelt elemzések (statikus HTML, az ábrák böngészőben rajzolódnak)
cp history.json gas.json dist/ 2>/dev/null || true
cp outlook.json dist/ 2>/dev/null || true   # ENTSO-E előretekintés és tartalékok (az outlook-update.yml gyűjti, a data ágról jön)
cp aszaly.json aszaly-oras.json aszaly-hist.json dist/ 2>/dev/null || true   # OVF aszály- és talajadatok (az ovf-update.yml gyűjti, a data ágról jön)
cp -r hist dist/hist 2>/dev/null || true
# a nagy óránkénti forgó tömeg partíciókból csak a HU, a CE és a NORD kerül ki (a többi zónának a napi és a durvább összesítő elég)
if [ -d dist/hist ]; then python scripts/prune_hist.py dist/hist; fi
cp -r wx dist/wx 2>/dev/null || true               # időjárási múlt-adattár (az Időjárás oldal összefüggés-ábráihoz)
cp wxeu.json dist/ 2>/dev/null || true           # Európa ritkább rácson (ugyanaz a workflow, hatóránként)
cp wxgrid.json dist/ 2>/dev/null || true         # rácsos időjárás (az wxgrid.yml gyűjti, a data ágról jön)
