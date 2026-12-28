# Pastas Pomodoro

Temporizador pomodoro con tareas, secciones, estadísticas y racha. Español e inglés. Login con Google. Datos por usuario en Firebase Firestore.

Tareas y secciones se pueden archivar (salen de las listas y siguen en las gráficas). Las gráficas admiten un rango de fechas propio y filtro por sección.

## Desarrollo

```
npm install
npm run dev
```

## Estructura

- `index.html`: pantallas de login y app.
- `src/main.js`: arranque y login.
- `src/app.js`: temporizador, tareas, secciones, estadísticas y ajustes.
- `src/firebase.js`: conexión a Firebase y acceso a datos (`users/{uid}/...`).
- `src/i18n.js`: textos en español e inglés.
- `firestore.rules`: cada usuario solo lee y escribe lo suyo.

## Despliegue

Cada push a `main` se publica en Firebase Hosting con GitHub Actions (necesita el secreto `FIREBASE_SERVICE_ACCOUNT_PASTAS_POMODORO`).

## Importar historial

Abrir la app con `?importar` al final de la dirección y elegir el JSON exportado.

App publicada: https://pastas-pomodoro.web.app
