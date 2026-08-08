# Manual de ejecución con Docker

Este es el método recomendado para demostrar el proyecto. Docker Compose mantiene separados los componentes y permite iniciarlos con pocos comandos.

## 1. Requisitos

Instala:

- Docker Desktop en Windows o macOS.
- Docker Engine y el complemento Docker Compose en Linux.
- Una cuenta y un proyecto creados en Supabase.

Verifica Docker:

```bash
docker --version
docker compose version
```

## 2. Preparar Supabase

1. Entra a tu proyecto de Supabase.
2. Abre `SQL Editor`.
3. Crea una consulta nueva.
4. Copia todo el contenido de `database/schema.sql`.
5. Ejecuta la consulta.
6. Confirma que aparezca la tabla `scraped_items`.

En `Project Settings > API`, copia:

- La URL del proyecto.
- Una clave secreta para el servidor.

La clave secreta nunca debe colocarse en el frontend ni subirse a GitHub.

## 3. Preparar variables de entorno

Desde la carpeta principal del proyecto:

Linux o macOS:

```bash
cp .env.docker.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.docker.example .env
```

Abre `.env` y reemplaza los valores de ejemplo:

```env
FRONTEND_PORT=8080
API_PORT=3000
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=TU_CLAVE_SECRETA
INGEST_API_KEY=TU_CLAVE_PRIVADA_COMPARTIDA
WIKIDEX_URL=https://www.wikidex.net/wiki/Lista_de_Pok%C3%A9mon
SCRAPER_INTERVAL_HOURS=24
SCRAPER_LIMIT=
SCRAPER_GENERATION=
```

Puedes generar `INGEST_API_KEY` con:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

## 4. Construir los contenedores

```bash
docker compose build
```

Se construirán imágenes para:

- `api`: Node.js.
- `frontend`: Nginx.
- `scraper`: Python.
- `scraper-scheduler`: Python con ejecución periódica.
- `verifier`: prueba de humo de la arquitectura.

## 5. Encender API y frontend

```bash
docker compose up -d api frontend
```

Consulta el estado:

```bash
docker compose ps
```

La API debe aparecer como `healthy` y el frontend como `running` o `healthy`.

Ver logs:

```bash
docker compose logs -f api frontend
```

## 6. Ejecutar el scraper

Primero realiza una carga pequeña:

```bash
docker compose --profile tools run --rm scraper --limit 30
```

El proceso debe mostrar cuatro etapas:

1. Descarga de WikiDex.
2. Análisis de tablas.
3. Creación del JSON.
4. Envío a la API.

Después puedes cargar toda la lista:

```bash
docker compose --profile tools run --rm scraper
```

Otros ejemplos:

```bash
# Primera generación
docker compose --profile tools run --rm scraper --generation 1

# Veinte registros y solo JSON
docker compose --profile tools run --rm scraper --limit 20 --no-send

# Una fuente alternativa
docker compose --profile tools run --rm scraper --url "URL_DE_WIKIDEX"
```

## 7. Abrir el frontend

Abre en el navegador:

```text
http://localhost:8080
```

El frontend se comunica con la API mediante Nginx. El navegador consulta `/api/items` y Nginx redirige internamente la petición al contenedor `api`.

## 8. Verificar el funcionamiento

Después de ejecutar el scraper:

```bash
docker compose --profile verify run --rm verifier
```

Resultado esperado:

```text
[OK] API y conexión con Supabase: HTTP 200
[OK] Endpoint GET /api/items: HTTP 200
[OK] Registros de muestra recibidos: 5
[OK] Frontend Nginx: HTTP 200
[OK] Aplicación PokéData Explorer encontrada.
[OK] Proxy Nginx hacia la API: HTTP 200

Verificación completa: frontend, proxy, API y Supabase funcionan correctamente.
```

Si quieres comprobar la arquitectura antes de tener registros, usa temporalmente:

Linux o macOS:

```bash
REQUIRE_ITEMS=false docker compose --profile verify run --rm verifier
```

Windows PowerShell:

```powershell
$env:REQUIRE_ITEMS="false"
docker compose --profile verify run --rm verifier
```

## 9. Activar scraping automático

Para ejecutar el scraper al iniciar y repetirlo cada 24 horas:

```bash
docker compose --profile scheduled up -d api frontend scraper-scheduler
```

Cambiar la frecuencia:

```env
SCRAPER_INTERVAL_HOURS=12
```

También puedes limitar el ciclo automático:

```env
SCRAPER_LIMIT=100
SCRAPER_GENERATION=
```

O ejecutar una sola generación:

```env
SCRAPER_LIMIT=
SCRAPER_GENERATION=1
```

Después de modificar `.env`:

```bash
docker compose --profile scheduled up -d --force-recreate scraper-scheduler
```

## 10. Detener el proyecto

```bash
docker compose down
```

Eliminar además el volumen donde el scraper conserva el JSON:

```bash
docker compose down -v
```

## 11. Actualizar el proyecto después de editar código

```bash
docker compose up --build -d api frontend
```

Para reconstruir el scraper:

```bash
docker compose --profile tools build scraper
```

## 12. Solución de errores comunes

### La API aparece `unhealthy`

Revisa:

```bash
docker compose logs api
```

Causas habituales:

- `SUPABASE_URL` incorrecta.
- Clave secreta incorrecta.
- No se ejecutó `database/schema.sql`.
- La tabla no se llama `scraped_items`.

### El scraper recibe 401

`INGEST_API_KEY` no coincide entre scraper y API. Ambos usan la misma variable del archivo `.env`.

### El frontend abre pero no muestra tarjetas

1. Ejecuta el scraper.
2. Pulsa `Actualizar datos`.
3. Revisa `docker compose logs api`.
4. Ejecuta el verificador.

### El puerto ya está ocupado

Cambia los puertos en `.env`:

```env
FRONTEND_PORT=8081
API_PORT=3001
```

Luego abre `http://localhost:8081`.

### WikiDex cambió su HTML

Ejecuta las pruebas:

```bash
python -m unittest discover -s scripts/tests -v
```

Después revisa la función `find_header_indexes` de `scripts/scraper.py`.
