# Curiosario (ES) / Curiosarium (EN) · kit de video

Estilo "pop sticker": fondos planos de color que cambian cada 3–6 s con barrido, titular en Inter Display Black con la palabra clave en caja de marcador, ilustraciones tipo sticker (contorno grueso + sombra dura), emojis como stickers, números que cuentan, barras comparativas, barra de progreso arriba, subtítulos karaoke y el ajolote como mascota. Música y efectos generados por código (sin licencias).

## Flujo (un video = un archivo de historia)
1. Escribe `historias/NNN_tema_LANG.json`: lista de bloques `{tag?, text, head, hl[], bg, vis{}}`. Tipos de `vis`: axolotl (regrow, glow, labels, emoji), emoji (1–3 emojis + label), bars (items v/label/e), counter (from/to/label/years/at_word/end_word), card (title/sub/e/chips), bill.
2. Voz: `python3 kit/build.py HISTORIA PROY prompt` da el texto con etiquetas para ElevenLabs (eleven_v3). Voz ES: SAM ADAM 18GZPpJvaVG53Nt3H52N. Voz EN: Friendly Young Conversational Narrator iM9GzNhAOnVPkEenLFXe. Guarda como PROY/voz.mp3.
3. `python3 kit/build.py HISTORIA PROY spec PROY/voz.mp3` (sin voz: tiempos estimados, solo vista previa).
4. `node kit/render.cjs PROY/spec.json snap 1,5,10,... PROY/snaps` para revisar; `node kit/render.cjs PROY/spec.json video PROY/mudo.mp4 --bitrate 10M` (≈20 s por video de 70 s).
5. `python3 kit/build.py HISTORIA PROY mix PROY/mudo.mp4 SALIDA.mp4 PROY/voz.mp3` (música con ducking bajo la voz, efectos, −14 LUFS).
Requisitos: node con playwright-core y @sparticuz/chromium (CHROME=/tmp/chromium), ffmpeg, python3 + numpy.
