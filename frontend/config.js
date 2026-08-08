window.APP_CONFIG = Object.freeze({
  // En Docker, Nginx redirige /api hacia el contenedor del backend.
  // En ejecución manual con el servidor de Python (puerto 5500), usa el backend local.
  API_BASE_URL: window.location.port === '5500' ? 'http://localhost:3000' : '',
});
