"""Start the EuroPhase V3 review bundle on localhost using DEMO fixtures."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

def main():
    directory = Path(__file__).resolve().parent
    if not (directory / "index.html").is_file() or not (directory / "demo-data.json").is_file():
        raise SystemExit("Extract the entire preview ZIP before starting. / Csomagold ki a teljes ZIP fájlt!")
    handler = partial(SimpleHTTPRequestHandler, directory=str(directory))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        url = f"http://127.0.0.1:{server.server_port}/index.html?demo&lang=hu"
        print(f"EuroPhase V3 – DEMO (not live data / nem élő adat)\n{url}", flush=True)
        print("Stop / Leállítás: Ctrl+C", flush=True)
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == "__main__":
    main()
