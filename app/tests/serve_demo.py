"""Loopback-only test server: force root requests to the synthetic demo."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import sys
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path=="/":
            self.send_response(302)
            self.send_header("Location","/index.html?demo&lang=hu")
            self.end_headers()
        else:
            super().do_GET()
if __name__=="__main__":
    ThreadingHTTPServer(("127.0.0.1",int(sys.argv[1])),Handler).serve_forever()
