# GridFlow Analytics V3 – helyi előnézet / local review

**Ez egy fejlesztői DEMO, nem élő mérés és nem közzétett weboldal.** / **This is a development DEMO, not live measurements or a published website.**

1. Töltsd le a GitHub Actions futás `gridflow-v3-local-preview` artifactját.
2. Csomagold ki a ZIP-et teljes egészében egy mappába.
3. Windows: kattints duplán a `START-PREVIEW.bat` fájlra (Python 3 szükséges). Linux/macOS: futtasd a `python3 preview_start.py` parancsot a kicsomagolt mappában.
4. A böngésző megnyitja a helyi címet, magyar nyelven, DEMO adatokkal. Ha nem nyílik meg, másold be a terminálban kiírt URL-t.
5. A jobb felső nyelv- és témaváltóval ellenőrizd mindkét nyelvet és megjelenést. Leállítás: Ctrl+C.

English: Download the Actions artifact, extract the entire ZIP, and run `START-PREVIEW.bat` on Windows or `python3 preview_start.py` on Linux/macOS. Python 3 is required; no third-party packages are needed. Open the printed URL if the browser does not open automatically. Ctrl+C stops the preview.

The server listens only on 127.0.0.1. The bundle contains tracked static frontend files and demo fixtures; no data collectors, credentials or live data snapshots are included. External source links are ordinary links and may require internet. The DEMO URL must retain the `demo` parameter. This bundle neither replaces V2 nor deploys V3.
