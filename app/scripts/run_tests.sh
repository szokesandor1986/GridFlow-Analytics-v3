#!/usr/bin/env bash
# Az automatikus tesztek futtatója. A tesztek listája EGYETLEN helyen él: tests/suite.txt (csoportok és indokok).
# Új teszt felvétele: oda írjuk, nem ebbe a fájlba és nem a workflow-ba (a tests/test_suite_manifest.py ezt ellenőrzi).
#
#   bash scripts/run_tests.sh              offline csoport (python -I és node; hálózat és böngésző nélkül)
#   bash scripts/run_tests.sh --node       az offline csoport csak node fájljai (nem kell hozzá Python-csomag)
#   bash scripts/run_tests.sh --browser    önálló Playwright-tesztek (saját szervert indítanak)
#   bash scripts/run_tests.sh --browser pages | long | rest   ugyanez három részben (a CI párhuzamosan futtatja): a leghosszabb teszt, a három következő, és az összes többi
#   bash scripts/run_tests.sh --all        offline + browser
#
# Nem áll meg az első hibánál: minden tesztet lefuttat, a végén kiírja a bukókat, és 1-gyel lép ki, ha volt bukás.
set -u
cd "$(dirname "$0")/.."
export GF_FX_OFFLINE=1          # az MNB-árfolyamot a tesztek saját táblából adják (eur_only.py)

mode="offline"
case "${1:-}" in
  "" ) ;;
  --node ) mode="node" ;;
  --browser ) mode="browser" ;;
  --all ) mode="all" ;;
  * ) echo "ismeretlen kapcsoló: $1 (használat: run_tests.sh [--node|--browser|--all])" >&2; exit 2 ;;
esac

# A suite.txt sorai: csoport fájl [# megjegyzés]. A megjegyzést és az üres sorokat kihagyjuk.
select_files() {
  awk -v want="$1" '$0 !~ /^[[:space:]]*(#|$)/ && $1 == want { print $2 }' tests/suite.txt
}

part="${2:-}"
case "$part" in "" | pages | long | rest ) ;; * ) echo "ismeretlen rész: $part (pages, long vagy rest)" >&2; exit 2 ;; esac

case "$mode" in
  offline ) files="$(select_files offline)" ;;
  node )    files="$(select_files offline | grep '\.js$' || true)" ;;
  browser ) files="$(select_files browser)" ;;
  all )     files="$(select_files offline; select_files browser)" ;;
esac

# A három rész együtt mindig a teljes lista: ami nem „pages” és nem „long”, az „rest”.
if [ "$mode" = browser ] && [ -n "$part" ]; then
  pages='tests/test_pages\.py' long='tests/test_(spa|perf_browser|angol_browser)\.py'
  case "$part" in
    pages ) files="$(grep -xE "$pages" <<<"$files")" ;;
    long )  files="$(grep -xE "$long" <<<"$files")" ;;
    rest )  files="$(grep -vxE "$pages|$long" <<<"$files")" ;;
  esac
fi

if [ "${LIST_ONLY:-}" = 1 ]; then printf '%s\n' $files; exit 0; fi
if [ -z "$files" ]; then
  echo "HIBA: a tests/suite.txt nem ad futtatandó tesztet ($mode)" >&2
  exit 2
fi

failed=()
count=0
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
for f in $files; do
  count=$((count + 1))
  [ -f "$f" ] || { echo "HIBA: hiányzik a fájl: $f"; failed+=("$f (hiányzik)"); continue; }
  case "$f" in
    *.py ) cmd=(python -I -u "$f") ;;
    *.js ) cmd=(node "$f") ;;
    * )    echo "HIBA: ismeretlen típus: $f"; failed+=("$f (ismeretlen típus)"); continue ;;
  esac
  [ -n "${GITHUB_ACTIONS:-}" ] && echo "::group::$f"
  echo ">>> ${cmd[*]}"
  "${cmd[@]}" 2>&1 | tee "$log"
  if [ "${PIPESTATUS[0]}" -ne 0 ]; then
    failed+=("$f")
    # A CI-napló csak bejelentkezve olvasható: a bukott ellenőrzés sorai a nyilvános megjegyzésbe is bekerülnek.
    [ -n "${GITHUB_ACTIONS:-}" ] && echo "::error::$f elbukott%0A$(grep -E 'HIBA|Error|Traceback' "$log" | tail -12 | sed 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
  fi
  [ -n "${GITHUB_ACTIONS:-}" ] && echo "::endgroup::"
done

echo
if [ "${#failed[@]}" -eq 0 ]; then
  echo "MINDEN TESZT ZÖLD ($count fájl, csoport: $mode)"
  exit 0
fi
echo "${#failed[@]} / $count TESZT BUKOTT (csoport: $mode):"
printf '  - %s\n' "${failed[@]}"
exit 1
