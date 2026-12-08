# ZonaPlay

Página estática (HTML/CSS/JS, sin build; se despliega en Render) con:

- **Juegos Flash** corridos con [Ruffle](https://ruffle.rs) (emulador en WebAssembly). Soporta AS1/AS2 bien y AS3 de forma parcial; algunos juegos pueden fallar.
- **Videos sin anuncios**: busca o pega un enlace de YouTube y reproduce el stream directo con un reproductor propio, usando [Piped](https://github.com/TeamPiped/Piped).
- **Música**: busca canciones y reproduce solo el audio, con cola, mini reproductor y teclas multimedia.
- **Favoritos y perfiles** guardados en el navegador (localStorage), con exportar/importar.

## Probar en tu Chromebook (Linux)

```bash
cd zonaplay
python3 -m http.server 8000
```

Abre `http://localhost:8000` en Chrome. (No abras `index.html` con doble clic: `fetch` necesita http.)

## Publicar en Render

1. Sube la carpeta a un repo de GitHub.
2. En [Render](https://render.com): **New + → Static Site** → elige el repo → **Build Command** vacío → **Publish Directory** `.` (o usa el `render.yaml` incluido como Blueprint).
3. Cada `git push` a `main` vuelve a desplegar. Te dará una URL `https://zonaplay.onrender.com`.

Los sitios estáticos de Render son gratis y no se "duermen" como los servicios web. Si luego agregas backend (cuentas reales, tu propia instancia de Piped), eso sí sería un Web Service aparte.

## Agregar juegos Flash

Pon los `.swf` en `games/swf/` (una subcarpeta = una categoría, p. ej. `games/swf/Accion/juego.swf`) y, si quieres miniatura, una imagen con el mismo nombre en `games/thumbs/` (`juego.png`). Luego:

```bash
python3 tools/scan_games.py
```

Eso genera `games/games.json` solo, conservando lo que hayas editado a mano. Para descargar varios a la vez, escribe sus URLs en `tools/urls.txt` (una por línea, categoría opcional) y corre:

```bash
python3 tools/download_games.py
```

Descarga solo archivos `.swf` válidos y luego llama al escaneo. Corre estos scripts en tu Chromebook (necesitan internet).

**Derechos:** sube solo juegos tuyos, de licencia libre o con permiso del autor. Un sitio público con juegos ajenos puede recibir avisos de retiro (DMCA) y Render puede suspender el servicio. También puedes probar cualquier `.swf` sin subirlo con el botón **Abrir .swf local**. Ojo con el tamaño del repo: muchos `.swf` lo vuelven pesado.

## Limitaciones a tener en cuenta

- **Videos y música dependen de instancias públicas de Piped.** YouTube las bloquea o limita con frecuencia, así que a veces fallan o van lentas. La página prueba varias automáticamente y puedes fijar una en **Perfil**. Para algo estable, lo más fiable es alojar tu propia instancia de Piped (necesita un servidor).
- Saltarse los anuncios va contra los términos de servicio de YouTube; es tu decisión y responsabilidad.
- Las calidades marcadas **(HD)** traen el audio por separado y se sincronizan en el navegador; puede haber pequeños desfases. Las demás traen audio incluido (hasta 720p).
- Los "perfiles" son locales a cada navegador, no hay cuentas reales. Para cuentas de verdad haría falta un backend.
