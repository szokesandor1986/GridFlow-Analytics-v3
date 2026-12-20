#!/usr/bin/env bash
# A data ágon tárolt fájlok és mappák betöltése a munkakönyvtárba (felülírják a main-beli esetleges régi példányt).
# Használat:  bash scripts/load_data.sh history.json gas.json hist
set -u
# A data ág gyökér-alapú; a v3-ban a gyűjtő az app/ almappában fut, ezért a git-parancsok a tár gyökeréből olvasnak,
# a fájlok pedig az aktuális könyvtárba kerülnek (a v2-ben a kettő egybeesik).
top="$(git rev-parse --show-toplevel)"
if git fetch --depth=1 origin data 2>/dev/null; then
  for f in "$@"; do
    kind="$(git -C "$top" cat-file -t "FETCH_HEAD:$f" 2>/dev/null || true)"
    if [ "$kind" = "tree" ]; then
      rm -rf "$f"
      git -C "$top" archive FETCH_HEAD "$f" | tar -x && echo "Betöltve a data ágról (mappa): $f" || echo "A mappa betöltése nem sikerült: $f"
    elif [ "$kind" = "blob" ] && git -C "$top" show "FETCH_HEAD:$f" > ".load_$f" 2>/dev/null; then
      mv ".load_$f" "$f"; echo "Betöltve a data ágról: $f"
    else
      rm -f ".load_$f"; echo "Nincs a data ágon: $f"
    fi
  done
else
  echo "Még nincs data ág."
fi
exit 0
