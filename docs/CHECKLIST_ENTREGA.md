# Checklist de entrega

## Estructura

- [ ] Existe la carpeta `/api`.
- [ ] Existe la carpeta `/frontend`.
- [ ] Existe la carpeta `/scripts`.
- [ ] Existe `database/schema.sql`.
- [ ] Existe `docker-compose.yml`.
- [ ] Existen Dockerfiles independientes.

## Supabase

- [ ] Se ejecutó `database/schema.sql`.
- [ ] Existe la tabla `scraped_items`.
- [ ] RLS está habilitado.
- [ ] La URL y la clave secreta están en `.env`.
- [ ] `.env` no fue subido a GitHub.

## API

- [ ] `GET /api/health` responde 200.
- [ ] `GET /api/items` responde JSON.
- [ ] `POST /api/items` exige `x-api-key`.
- [ ] Los registros se almacenan sin duplicados.

## Scraper

- [ ] Descarga WikiDex correctamente.
- [ ] Extrae nombre, número, tipos, generación y enlace.
- [ ] Genera JSON.
- [ ] Envía el payload a la API.
- [ ] El scraper puede ejecutarse desde Docker.

## Frontend

- [ ] Abre en `http://localhost:8080`.
- [ ] Muestra métricas.
- [ ] Muestra tarjetas.
- [ ] Los filtros funcionan.
- [ ] La paginación funciona.
- [ ] El modo oscuro funciona.
- [ ] El enlace a WikiDex funciona.
- [ ] Se adapta a pantalla móvil.

## Docker

- [ ] `docker compose up -d api frontend` funciona.
- [ ] La API aparece saludable.
- [ ] El scraper carga registros.
- [ ] El verificador finaliza con mensajes `[OK]`.
- [ ] `docker compose down` detiene el proyecto.

## GitHub

- [ ] El repositorio es accesible mediante enlace.
- [ ] No se subió ningún `.zip` como entrega principal.
- [ ] No se subieron credenciales.
- [ ] El README explica la ejecución.
- [ ] Se realizaron commits descriptivos.
