# Arquitectura del sistema

## Diagrama general

```text
                           Internet
                              |
                              v
                         +---------+
                         | WikiDex |
                         +----+----+
                              |
                        HTTP GET HTML
                              |
                              v
+----------------+      +-------------+       HTTP POST       +----------------+
| Scheduler      |----->| Scraper     |---------------------->| API Node.js    |
| opcional       |      | Python      |                       | Express        |
+----------------+      +------+------+                       +-------+--------+
                              |                                        |
                              | JSON                                   | Supabase SDK
                              v                                        v
                       Volumen Docker                           +----------------+
                       scraper-output                          | Supabase       |
                                                               | PostgreSQL     |
                                                               +-------+--------+
                                                                       |
                                                                   HTTP GET
                                                                       |
                                                                       v
+----------------+       Proxy /api       +----------------+     +--------------+
| Navegador      |<---------------------->| Nginx Frontend |---->| API Node.js  |
+----------------+                        +----------------+     +--------------+
```

## Separación de responsabilidades

### Scraper

Solo conoce la fuente web y el endpoint POST. No conoce las credenciales de Supabase.

### API

Valida los datos, protege el acceso de escritura y administra la persistencia.

### Supabase

Conserva los registros y aplica reglas de integridad y seguridad.

### Frontend

Solo utiliza el endpoint GET. No conoce la clave de ingestión ni la clave secreta de Supabase.

### Nginx

Sirve los archivos estáticos y redirige `/api/*` hacia el backend dentro de la red de Docker.

## Contenedores

| Servicio | Estado habitual | Función |
|---|---|---|
| `api` | Permanente | Backend REST |
| `frontend` | Permanente | Nginx y aplicación web |
| `scraper` | Temporal | Ejecución manual del scraping |
| `scraper-scheduler` | Opcional permanente | Scraping periódico |
| `verifier` | Temporal | Prueba de humo |

## Seguridad

- Los secretos se almacenan en `.env`.
- `.env` está excluido por `.gitignore`.
- El frontend nunca recibe la clave de Supabase.
- El POST exige `x-api-key`.
- La API usa Helmet y rate limiting.
- Supabase tiene RLS habilitado.
- Los contenedores de API y scraper se ejecutan con usuarios sin privilegios.
