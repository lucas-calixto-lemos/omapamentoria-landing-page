"""
Imagens de CONFERÊNCIA do recorte (não vão para o site):
  1-recorte-fundo-branco.png   estudantes sobre branco (procure halos/serrilhado)
  2-cenario-sem-estudantes.png camada de trás sozinha (não pode haver "fantasmas")
  3-composicao-repouso.png     as duas camadas montadas como no design
  4-composicao-deslocada.png   pior caso: estudantes na subida máxima
  5-zoom-*.png                 detalhes ampliados (cabelos, mãos, base)

Uso: python scripts/media/photo_preview.py --assets src/assets/hero --out <pasta>
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from PIL import Image

# Mesmo limite do site (src/sections/hero/hero.motion.ts → DEPTH_MAX_RATIO).
DEPTH_MAX_RATIO = 34 / 270


def compose(scene: Image.Image, students: Image.Image, offset_top: int, shift: int, pad_top: int) -> Image.Image:
    """Reproduz o Hero: moldura com o cenário, estudantes recortados só na base
    e à esquerda, cabeças passando do topo sobre fundo branco."""
    fw, fh = scene.size
    canvas = Image.new("RGB", (fw, fh + pad_top), "white")
    canvas.paste(scene, (0, pad_top))
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    layer.alpha_composite(students, (0, pad_top - offset_top - shift))
    # recorte na base da moldura
    bottom = pad_top + fh
    cut = layer.crop((0, 0, fw, bottom))
    out = canvas.convert("RGBA")
    out.alpha_composite(cut, (0, 0))
    return out.convert("RGB")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--assets", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)

    g = json.loads((a.assets / "geometry.json").read_text(encoding="utf-8"))
    scene = Image.open(a.assets / "scene.png").convert("RGB")
    students = Image.open(a.assets / "students.png").convert("RGBA")
    off = g["students"]["offsetTop"]
    fh = g["frame"]["height"]
    shift = round(DEPTH_MAX_RATIO * fh)
    pad = off + shift + 20

    white = Image.new("RGB", students.size, "white")
    white.paste(students, (0, 0), students)
    white.save(a.out / "1-recorte-fundo-branco.png")
    scene.save(a.out / "2-cenario-sem-estudantes.png")
    rest = compose(scene, students, off, 0, pad)
    moved = compose(scene, students, off, shift, pad)
    rest.save(a.out / "3-composicao-repouso.png")
    moved.save(a.out / "4-composicao-deslocada.png")

    # Zooms: base da moldura (onde um vão apareceria) e faixa das cabeças.
    w = rest.width
    base_y = pad + fh
    for name, img in (("repouso", rest), ("deslocada", moved)):
        img.crop((0, base_y - 220, min(w, 1400), base_y)).save(a.out / f"5-zoom-base-{name}.png")
    rest.crop((0, 0, min(w, 1400), pad + 260)).save(a.out / "5-zoom-cabecas.png")
    print(f"ok: {a.out}  (deslocamento máximo = {shift}px da imagem)")


if __name__ == "__main__":
    main()
