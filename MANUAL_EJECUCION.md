# Manual de ejecución manual

Este método ejecuta cada componente directamente en el sistema operativo. Para una demostración más sencilla se recomienda Docker y el archivo `MANUAL_DOCKER.md`.

## 1. Requisitos

- Python 3.11 o superior.
- Node.js 20 o superior.
- npm.
- Un proyecto de Supabase.
- Un navegador web.

## 2. Crear la base de datos

En Supabase, abre SQL Editor y ejecuta todo el contenido de:

```text
database/schema.sql
```

Confirma que exista `public.scraped_items`.

## 3. Configurar la API

En una terminal:

```bash
cd api
npm install
```

Linux o macOS:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Completa:

```env
PORT=3000
NODE_ENV=development
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=TU_CLAVE_SECRETA
INGEST_API_KEY=UNA_CLAVE_LARGA
FRONTEND_ORIGINS=http://127.0.0.1:5500,http://localhost:5500
```

Inicia:

```bash
npm run dev
```

Comprueba:

```text
http://localhost:3000/api/health
```

## 4. Configurar el scraper

Abre otra terminal:

```bash
cd scripts
python -m venv .venv
```

Linux o macOS:

```bash
source .venv/bin/activate
```

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Instala dependencias:

```bash
pip install -r requirements.txt
```

Crea configuración:

Linux o macOS:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Completa:

```env
API_URL=http://localhost:3000/api/items
INGEST_API_KEY=LA_MISMA_CLAVE_DE_LA_API
WIKIDEX_URL=https://www.wikidex.net/wiki/Lista_de_Pok%C3%A9mon
```

Ejecuta una prueba:

```bash
python scraper.py --limit 30
```

Carga completa:

```bash
python scraper.py
```

El JSON se guardará en:

```text
scripts/output/pokemon.json
```

## 5. Iniciar el frontend

Abre otra terminal:

```bash
cd frontend
python -m http.server 5500
```

Abre:

```text
http://localhost:5500
```

`frontend/config.js` detecta el puerto 5500 y utiliza automáticamente `http://localhost:3000` como backend.

## 6. Orden correcto de ejecución

1. Supabase configurado.
2. API encendida.
3. Scraper ejecutado.
4. Frontend encendido.
5. Botón `Actualizar datos` pulsado.

## 7. Pruebas

Desde la raíz:

```bash
python -m unittest discover -s scripts/tests -v
```

Desde `api`:

```bash
npm test
```

## 8. Endpoints

### Salud

```http
GET /api/health
```

### Consultar registros

```http
GET /api/items
```

Parámetros opcionales:

```text
?generation=1
?type=Fuego
?search=char
?limit=50
```

Ejemplo:

```text
http://localhost:3000/api/items?generation=1&type=Fuego&limit=50
```

### Insertar registros

```http
POST /api/items
Content-Type: application/json
x-api-key: CLAVE_PRIVADA
```

El scraper realiza esta petición automáticamente.

## 9. Errores comunes

### `Falta la variable de entorno obligatoria`

Revisa `api/.env` y reinicia Node.js.

### `Clave de ingestión inválida`

La clave de `api/.env` y `scripts/.env` debe ser idéntica.

### CORS

El frontend debe abrirse desde `http://localhost:5500` o `http://127.0.0.1:5500`, no haciendo doble clic sobre `index.html`.

### No aparecen registros

Consulta directamente:

```text
http://localhost:3000/api/items
```

Si `items` está vacío, ejecuta nuevamente el scraper.
