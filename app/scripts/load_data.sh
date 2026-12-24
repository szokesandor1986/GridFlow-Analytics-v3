#!/usr/bin/env bash
# A data ágon tárolt fájlok és mappák betöltése a munkakönyvtárba (felülírják a main-beli esetleges régi példányt).
# Használat:  bash scripts/load_data.sh history.json gas.json hist
#
# Hibát (1) ad, ha a data ág létezik, de nem tölthető le, vagy egy meglévő fájl nem bontható ki. Enélkül egy átmeneti
# hálózati hiba "nincs még adat"-nak látszana, a gyűjtő pedig a hiányos eredménnyel írná felül a tárolt archívumot.
set -u -o pipefail
# A data ág gyökér-alapú; a v3-ban a gyűjtő az app/ almappában fut, ezért a git-parancsok a tár gyökeréből olvasnak,
# a fájlok pedig az aktuális könyvtárba kerülnek (a v2-ben a kettő egybeesik).
top="$(git rev-parse --show-toplevel)" || exit 1

fetched=0
for i in 1 2 3; do
  if git fetch --depth=1 origin data 2>/dev/null; then fetched=1; break; fi
  rc=0; git ls-remote --exit-code --heads origin data >/dev/null 2>&1 || rc=$?
  if [ "$rc" = "2" ]; then echo "Még nincs data ág."; exit 0; fi    # 2: a kiszolgáló válaszolt, és nincs ilyen ág
  [ "$i" = 3 ] || sleep $((i * ${DATA_RETRY_SECONDS:-5}))
done
if [ "$fetched" != 1 ]; then
  echo "::error::A data ág most nem tölthető le; a futás megáll, hogy hiányos adat ne írja felül a tárolt adatot."
  exit 1
fi

failed=0
for f in "$@"; do
  kind="$(git -C "$top" cat-file -t "FETCH_HEAD:$f" 2>/dev/null || true)"
  if [ "$kind" = "tree" ]; then
    rm -rf "$f"
    if git -C "$top" archive FETCH_HEAD "$f" | tar -x; then
      echo "Betöltve a data ágról (mappa): $f"
    else
      echo "::error::A mappa betöltése nem sikerült: $f"; failed=1
    fi
  elif [ "$kind" = "blob" ]; then
    if git -C "$top" show "FETCH_HEAD:$f" > ".load_$f"; then
      mv ".load_$f" "$f"; echo "Betöltve a data ágról: $f"
    else
      rm -f ".load_$f"; echo "::error::A fájl betöltése nem sikerült: $f"; failed=1
    fi
  else
    echo "Nincs a data ágon: $f"
  fi
done
exit "$failed"
