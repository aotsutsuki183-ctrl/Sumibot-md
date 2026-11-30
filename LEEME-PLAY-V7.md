# Shadow Prime V7 — optimización de Play V6
Reemplazar únicamente lib/youtube-media.js de V6. No cambia botones, API keys, sesiones, dependencias ni Baileys.

- yt-search primero (6 s de espera), yt-dlp como respaldo (25 s; búsqueda plana para nombres).
- Caché de metadatos por nombre/ID durante 10 minutos, 200 entradas máximo.
- No reenvía miniaturas en descargas directas; reacción de progreso.
- Prefiere MP4 progresivo H.264/AAC si está disponible (puede ser de menor resolución que el máximo); evita remux adicional si ya compatible. 3 fragmentos concurrentes cuando el protocolo lo permite.
- Por defecto mantiene audio 192 kbps y techo de video 480p. YT_AUDIO_RATE=128 reduce tamaño; YT_FAST_VIDEO=0 prioriza la resolución anterior; YT_VIDEO_HEIGHT=720 eleva techo.
- Registra tiempos de búsqueda, menú, descarga/conversión y envío. No garantiza una velocidad concreta: depende de YouTube y red.

Pruebas locales: sintaxis, menú con 3 botones, caché por nombre, envíos simulados de MP3/MP4/documento con archivos reales, no reconversión de MP4 compatible y limpieza. No se ha probado con YouTube ni WhatsApp real.
