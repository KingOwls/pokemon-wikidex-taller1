# PokéData Explorer - Taller 1

Solución end-to-end para recolectar, procesar, almacenar y visualizar información de Pokémon obtenida desde WikiDex.

## Arquitectura

```text
WikiDex
   |
   v
Python Scraper ---> POST /api/items ---> API Node.js ---> Supabase PostgreSQL
                                              |
                                              v
Frontend Nginx <--- GET /api/items <-----------+
```

El repositorio cumple la estructura solicitada:

```text
/api       Backend REST con Node.js y Express
/frontend  Interfaz HTML, CSS y JavaScript
/scripts   Scraper Python, programador y verificador
/database  Esquema SQL para Supabase
/docs      Arquitectura y checklist
```

## Funcionalidades

### Scraper

- Consulta una sola página de WikiDex por ejecución.
- Localiza tablas mediante los encabezados `#`, `Nombre` y `Tipos`.
- Extrae número de Pokédex, nombre, nombre japonés, tipos, generación y enlace.
- Genera un archivo JSON local.
- Envía los registros por lotes a la API mediante HTTP POST.
- Permite filtrar por generación o limitar la cantidad de registros.
- Puede ejecutarse una vez o automáticamente cada cierto número de horas.

### API REST

- `POST /api/items`: valida e inserta o actualiza registros en Supabase.
- `GET /api/items`: retorna los registros almacenados.
- `GET /api/health`: comprueba la conexión con Supabase.
- Protege el POST mediante `x-api-key`.
- Incluye CORS, Helmet, rate limiting, validación y manejo de errores.

### Base de datos

- PostgreSQL administrado por Supabase.
- Tabla `scraped_items`.
- Clave primaria, marcas de tiempo e índices.
- Evita duplicados mediante `source_url`.
- Row Level Security habilitado.
- Las credenciales privadas solo se utilizan en el backend.

### Frontend

- Panel de métricas.
- Buscador por nombre, número o nombre japonés.
- Filtros por generación y tipo.
- Ordenamiento configurable.
- Paginación de resultados.
- Vista de tarjetas y vista de lista.
- Tema claro y oscuro.
- Estados de carga, errores y conexión.
- Modal con detalles y enlace a WikiDex.
- Diseño adaptable para computador, tableta y celular.

## Ejecución recomendada con Docker

### 1. Crear la tabla en Supabase

Abre el SQL Editor de Supabase y ejecuta:

```text
database/schema.sql
```

### 2. Crear el archivo de configuración

Linux o macOS:

```bash
cp .env.docker.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.docker.example .env
```

Edita `.env` y completa:

```env
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=TU_CLAVE_SECRETA
INGEST_API_KEY=UNA_CLAVE_LARGA_Y_ALEATORIA
```

### 3. Construir y encender API y frontend

```bash
docker compose up --build -d api frontend
```

### 4. Ejecutar el scraper

Prueba inicial de 30 Pokémon:

```bash
docker compose --profile tools run --rm scraper --limit 30
```

Carga completa:

```bash
docker compose --profile tools run --rm scraper
```

### 5. Abrir la aplicación

```text
http://localhost:8080
```

### 6. Verificar toda la arquitectura

```bash
docker compose --profile verify run --rm verifier
```

Debe confirmar:

- API disponible.
- Supabase conectado.
- Endpoint GET funcionando.
- Frontend disponible.
- Proxy Nginx conectado con la API.

## Scraper automático opcional

Para mantener un contenedor que ejecute el scraper cada 24 horas:

```bash
docker compose --profile scheduled up --build -d api frontend scraper-scheduler
```

La frecuencia se cambia en `.env`:

```env
SCRAPER_INTERVAL_HOURS=24
SCRAPER_LIMIT=
SCRAPER_GENERATION=
```

Consultar registros del programador:

```bash
docker compose logs -f scraper-scheduler
```

## Comandos útiles

```bash
# Ver servicios
docker compose ps

# Ver logs
docker compose logs -f api frontend

# Detener contenedores
docker compose down

# Detener y eliminar también el volumen del JSON
docker compose down -v

# Reconstruir después de modificar código
docker compose up --build -d api frontend

# Ejecutar solo la primera generación
docker compose --profile tools run --rm scraper --generation 1

# Generar JSON sin enviarlo a Supabase
docker compose --profile tools run --rm scraper --limit 20 --no-send
```

## Ejecución manual

También puede ejecutarse sin Docker. Consulta `MANUAL_EJECUCION.md` para instalar Node.js, Python y levantar cada componente por separado.

## Pruebas incluidas

Python:

```bash
python -m unittest discover -s scripts/tests -v
```

Node.js:

```bash
cd api
npm test
```

Sintaxis:

```bash
node --check frontend/app.js
python -m py_compile scripts/scraper.py scripts/scheduler.py scripts/verify_stack.py
```

## Entrega en GitHub

No se entrega el ZIP al profesor. El ZIP sirve para mover o revisar el proyecto. La entrega solicitada es un enlace al repositorio:

```bash
git init
git add .
git commit -m "feat: implementar solución de scraping end-to-end"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/TU-REPOSITORIO.git
git push -u origin main
```

No subas `.env`, credenciales de Supabase ni claves privadas.
