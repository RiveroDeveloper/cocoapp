import os
from pathlib import Path

import httpx
from dotenv import load_dotenv
from postgrest.utils import SyncClient
from supabase import create_client, Client

# Cargar el archivo .env desde el directorio backend
backend_dir = Path(__file__).parent.parent.parent
load_dotenv(backend_dir / ".env")

SUPABASE_URL = os.getenv("VITE_SUPABASE_URL") or os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("VITE_SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("❌ Faltan variables de entorno SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY")

# Cliente único de Supabase para toda la app
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)


class ReadRetryTransport(httpx.HTTPTransport):
    """Repite una vez las lecturas si Supabase cierra la conexión a mitad de camino."""

    def handle_request(self, request: httpx.Request) -> httpx.Response:
        try:
            return super().handle_request(request)
        except (httpx.RemoteProtocolError, httpx.ReadError):
            is_read = request.method == "GET" or "/rpc/get_" in request.url.path
            if not is_read:
                raise
            return super().handle_request(request)


# El cliente original usa una sola conexión HTTP/2 para todos los hilos. Si se daña,
# fallan a la vez todas las peticiones en curso (ConnectionTerminated -> 500).
# Con HTTP/1.1 cada petición simultánea lleva su propia conexión.
_default = supabase.postgrest.session
supabase.postgrest.session = SyncClient(
    base_url=_default.base_url,
    headers=_default.headers,
    timeout=_default.timeout,
    follow_redirects=True,
    transport=ReadRetryTransport(
        http2=False,
        retries=2,
        limits=httpx.Limits(max_connections=20, keepalive_expiry=20),
    ),
)
_default.close()
