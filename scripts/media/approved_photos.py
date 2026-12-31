"""
Fotos dos cards de aprovados, a partir das artes "APROVADO(A)" do Instagram.

As artes seguem sempre o mesmo layout: a pessoa dentro de um círculo, sobre um
degradê azul. O script recorta o círculo, separa a pessoa do azul e grava só a
pessoa, com fundo transparente (a cor do fundo é do card, em CSS). A pessoa não
é retocada: só a borda perde o reflexo do azul antigo.

Uso (ambiente em scripts/media/README.md; roda localmente, só CPU):
  python scripts/media/approved_photos.py --input <pasta com as artes> \
      --out src/assets/aprovados

Cada arquivo de entrada deve ter o nome da pessoa (ex.: maria-silva.jpg). Quem
não está no centro do círculo pode ganhar um ajuste em SHIFT_X.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from pymatting import estimate_foreground_ml
from rembg import new_session, remove

# Geometria em px de uma arte com 1080 px de largura.
CIRCLE = {"x": 541.0, "y": 570.5, "r": 289.0}
BADGE = {"x": 826.0, "y": 366.0, "r": 112.0}  # selo branco sobre o círculo
# Maior retângulo na proporção da foto do card (340:350) que não corta ninguém
# na curva do círculo: nos cantos de cima só há fundo.
CROP = {"left": 315.5, "top": 282.5, "width": 451.0, "height": 464.3}
SHIFT_X = {"maria-moura-de-mendonca": 48}

OUT_WIDTH = 720


def background_model(rgb: np.ndarray, inside: np.ndarray) -> np.ndarray:
    """Degradê azul original, ajustado só nos pixels que são fundo com certeza."""
    h, w = inside.shape
    y, x = np.mgrid[:h, :w]
    u, v = x / w - 0.5, y / h - 0.5
    blue = inside & (rgb[..., 2] - rgb[..., 0] > 140) & (rgb[..., 2] > 205)
    basis = np.stack([np.ones_like(u), u, v, u * u, v * v, u * v, u * u * v, v**3, u**4, v**4], -1)
    return np.stack(
        [basis @ np.linalg.lstsq(basis[blue], rgb[..., c][blue], rcond=None)[0] for c in range(3)], -1
    )


def cutout(path: Path, session) -> Image.Image:
    art = Image.open(path).convert("RGB")
    s = art.width / 1080
    # Quadrado em volta do círculo, em ~1200 px.
    half = CIRCLE["r"] + 20
    x0, y0 = CIRCLE["x"] - half, CIRCLE["y"] - half
    box = tuple(v * s for v in (x0, y0, x0 + 2 * half, y0 + 2 * half))
    size = 1200
    k = size / (2 * half)
    rgb = np.array(art.resize((size, size), Image.LANCZOS, box=box)).astype(np.float64)

    y, x = np.mgrid[:size, :size]
    inside = np.hypot(x - size / 2, y - size / 2) < CIRCLE["r"] * k
    badge = np.hypot(x - (BADGE["x"] - x0) * k, y - (BADGE["y"] - y0) * k) < BADGE["r"] * k
    inside &= ~badge

    bg = np.clip(background_model(rgb, inside), 0, 255)
    clean = np.where(inside[..., None], rgb, bg)  # sem anel branco nem selo

    mask = remove(Image.fromarray(clean.astype(np.uint8)), session=session, only_mask=True)
    alpha = np.array(mask).astype(np.float64) / 255
    # O que ainda é azul puro é fundo, mesmo que o modelo hesite.
    diff = np.abs(clean - bg).sum(-1)
    alpha *= np.clip((diff - 18) / 40, 0, 1)
    alpha[~inside] = 0
    # Meio pixel para dentro: tira a linha clara do recorte antigo da arte.
    alpha = np.clip((alpha - 0.12) / 0.86, 0, 1)

    fg = estimate_foreground_ml(clean / 255, alpha) * 255
    # Reflexo azul só na borda semitransparente.
    edge = np.array(Image.fromarray(((alpha < 0.98) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    limit = np.maximum(fg[..., 0], fg[..., 1]) + 6
    fg[..., 2] = np.where(edge, np.minimum(fg[..., 2], limit), fg[..., 2])

    rgba = np.dstack([np.clip(fg, 0, 255), alpha * 255]).round().astype(np.uint8)
    left = CROP["left"] + SHIFT_X.get(path.stem, 0) - x0
    top = CROP["top"] - y0
    crop = tuple(v * k for v in (left, top, left + CROP["width"], top + CROP["height"]))
    out_h = round(OUT_WIDTH * CROP["height"] / CROP["width"])
    return Image.fromarray(rgba, "RGBA").resize((OUT_WIDTH, out_h), Image.LANCZOS, box=crop)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--model", default="birefnet-general")
    args = parser.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)
    session = new_session(args.model, providers=["CPUExecutionProvider"])
    for path in sorted(args.input.glob("*.jp*g")):
        target = args.out / f"{path.stem}.webp"
        cutout(path, session).save(target, quality=90, method=6)
        print(target, flush=True)


if __name__ == "__main__":
    main()
