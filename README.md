# Curiosario (ES) / Curiosarium (EN) · kit de video

Estilo "pop sticker": fondos planos de color que cambian cada 3–6 s con barrido, titular en Inter Display Black con la palabra clave en caja de marcador, ilustraciones tipo sticker (contorno grueso + sombra dura), emojis como stickers, números que cuentan, barras comparativas, barra de progreso arriba, subtítulos karaoke y el ajolote como mascota. Música y efectos generados por código (sin licencias).

## Flujo (un video = un archivo de historia)
1. Escribe `historias/NNN_tema_LANG.json`: lista de bloques `{tag?, text, head, hl[], bg, vis{}}`. Tipos de `vis`: axolotl (regrow, glow, labels, emoji), emoji (1–3 emojis + label), bars (items v/label/e), counter (from/to/label/years/at_word/end_word), card (title/sub/e/chips), bill.
2. Voz: `python3 kit/build.py HISTORIA PROY prompt` da el texto con etiquetas para ElevenLabs (eleven_v3). Voz ES: SAM ADAM 18GZPpJvaVG53Nt3H52N. Voz EN: Friendly Young Conversational Narrator iM9GzNhAOnVPkEenLFXe. Guarda como PROY/voz.mp3.
3. `python3 kit/build.py HISTORIA PROY spec PROY/voz.mp3` (sin voz: tiempos estimados, solo vista previa).
4. `node kit/render.cjs PROY/spec.json snap 1,5,10,... PROY/snaps` para revisar; `node kit/render.cjs PROY/spec.json video PROY/mudo.mp4 --bitrate 10M` (≈20 s por video de 70 s).
5. `python3 kit/build.py HISTORIA PROY mix PROY/mudo.mp4 SALIDA.mp4 PROY/voz.mp3` (música con ducking bajo la voz, efectos, −14 LUFS).
Requisitos: node con playwright-core y @sparticuz/chromium (CHROME=/tmp/chromium), ffmpeg, python3 + numpy.


## Notas de operación (para las tareas programadas)
- Repos: español en ArmandoMar334/curiosario (este, con el kit), inglés en ArmandoMar334/Curiosarium. Clona los dos con add_repo access "push".
- Metricool: "Curiosario español" blogId 9163427 (hoy solo YouTube) y "Curiosarium English" blogId 9163442 (YouTube + Facebook Reels). Antes de programar, revisa con getBrandSettings qué redes tiene conectadas cada marca y publica en todas las conectadas (YouTube type short, madeForKids false, category EDUCATION; Facebook type REEL; Instagram REEL con isAiGenerated false; TikTok sin isAigc). Nunca isAiGeneratedContent true.
- Horarios: 10:00 y 16:00 America/Chihuahua, un video por horario y por canal.
- Navegador para render: en una carpeta de trabajo `npm install @sparticuz/chromium playwright-core`, luego `node -e "require('@sparticuz/chromium').default.executablePath().then(console.log)"` deja Chrome en /tmp/chromium. render.cjs busca playwright-core en /home/claude/datos/node_modules: ajusta con la variable PWC=/ruta/node_modules/playwright-core.
- ElevenLabs: si creative_generate_speech falla con "Query rejected by admin query settings", llama la misma petición con estimate_only true (crea el nodo) y luego creative_run_flow_nodes con ese node_id y generations_count 1. Si sigue fallando, reintenta cada pocos minutos; si no hay voz, no publiques ese video y anótalo en log/.
- Descarga de la voz: elevenlabsusercontent.com está bloqueado aquí; usa el fallback_download_url (storage.googleapis.com) que trae creative_get_flow_run_status.
- Cada video: 1 historia (8–11 bloques), datos verificados en 2 fuentes que leas tú mismo, 60–85 s. Revisa snaps antes del render. Después de que Metricool copia el video (media en static.metricool.com), puedes quitar el mp4 del repo.
- Créditos: cada voz cuesta ~350–520 créditos con el descuento actual del conector (sin descuento, el doble). Revisa account_get_usage antes de generar y deja margen para Quiet Mind.
- La conexión nueva de ElevenLabs (Elevenlabs_MCP) devuelve en creative_get_flow_run_status la lista `words` con el inicio y fin de cada palabra. Guárdala como JSON (solo text/start/end) y pásala a build.py: `python3 kit/build.py HISTORIA PROY spec voz.mp3 voz_words.json` para sincronía exacta.
