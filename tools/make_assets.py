#!/usr/bin/env python3
"""Пересобирает assets/music.mp3 и js/glyphs.js.
Запуск: python3 tools/make_assets.py ВИДЕО.mp4 ArchivoBlack-Regular.ttf
Нужны ffmpeg, numpy и fonttools."""
import json, subprocess, sys
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

video, font_path = sys.argv[1:3]
RATE, START, LOOP, FADE, PAD = 44100, 4.0, 48.0, 0.25, 0.5

raw = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-vn", "-ac", "2", "-ar", str(RATE),
                      "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32).reshape(-1, 2)
s, n, f, p = (int(v * RATE) for v in (START, LOOP, FADE, PAD))
loop = x[s:s + n].copy()
k = np.linspace(0, 1, f)[:, None]
# плавный стык: начало петли смешивается с тем, что играет сразу после её конца
loop[:f] = loop[:f] * k + x[s + n:s + n + f] * (1 - k)
# запас по краям, чтобы задержка кодека не давала щелчка
out = np.concatenate([loop[-p:], loop, loop[:p]]).astype(np.float32)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-",
                "-b:a", "128k", "assets/music.mp3"], input=out.tobytes(), check=True)

font = TTFont(font_path)
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
data = {"unitsPerEm": font["head"].unitsPerEm, "capHeight": font["OS/2"].sCapHeight, "glyphs": {}}
for ch in "0123456789:":
    name = cmap[ord(ch)]
    pen = SVGPathPen(glyphs)
    glyphs[name].draw(pen)
    data["glyphs"][ch] = {"w": glyphs[name].width, "d": pen.getCommands()}
open("js/glyphs.js", "w").write(
    "// Цифры из шрифта Archivo Black (SIL OFL 1.1, см. assets/OFL.txt)\n"
    "export default " + json.dumps(data) + ";\n")
