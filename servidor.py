"""Servidor local para jugar: python servidor.py [puerto]  →  http://localhost:8771
Como http.server, pero con cola larga: los gráficos realistas piden más de cien archivos a la vez."""
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PUERTO_INICIAL = 8771


class Servidor(ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True
    # En Windows, reutilizar la dirección deja arrancar dos servidores en el mismo puerto sin avisar
    allow_reuse_address = os.name != "nt"


class Archivos(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".glb": "model/gltf-binary", ".webp": "image/webp"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")   # al recargar se ven siempre los últimos cambios
        super().end_headers()

    def log_message(self, *args):
        pass


def elegir_puerto():
    if len(sys.argv) < 2:
        return PUERTO_INICIAL
    if sys.argv[1].isdigit() and 0 < int(sys.argv[1]) < 65536:
        return int(sys.argv[1])
    sys.exit(f"Puerto no válido: {sys.argv[1]}. Ejemplo: python servidor.py {PUERTO_INICIAL}")


def main():
    puerto = elegir_puerto()
    carpeta = os.path.dirname(os.path.abspath(__file__))
    try:
        servidor = Servidor(("127.0.0.1", puerto), partial(Archivos, directory=carpeta))
    except OSError:
        sys.exit(f"El puerto {puerto} está ocupado (¿ya está abierto el juego?). Prueba con otro: python servidor.py {puerto + 1}")
    print(f"Ratas con Alas en http://localhost:{puerto}  (Ctrl+C para parar)", flush=True)
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("Hasta luego.")


if __name__ == "__main__":
    main()
