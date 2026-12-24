"""Servidor local para jugar: python servidor.py  →  http://localhost:8771
Como http.server, pero con cola larga: los gráficos realistas piden más de cien archivos a la vez."""
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PUERTO = int(sys.argv[1]) if len(sys.argv) > 1 else 8771


class Servidor(ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


class Archivos(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".glb": "model/gltf-binary", ".webp": "image/webp"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")   # al recargar se ven siempre los últimos cambios
        super().end_headers()

    def log_message(self, *args):
        pass


carpeta = os.path.dirname(os.path.abspath(__file__))
print(f"Ratas con Alas en http://localhost:{PUERTO}  (Ctrl+C para parar)", flush=True)
Servidor(("127.0.0.1", PUERTO), partial(Archivos, directory=carpeta)).serve_forever()
