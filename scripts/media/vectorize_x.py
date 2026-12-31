"""Vetoriza o "X" decorativo do Hero (arte enviada pelo cliente em PNG).

Entrada: scripts/media/x/x-source.png (o X azul sobre branco).
Saída:   src/components/brand/x-art.ts (atributo `d` de um <path> num
         viewBox 0 0 100 100). Gerado: não edite o .ts à mão.

Como: máscara do azul -> contorno (skimage) -> a forma tem simetria de 4
eixos, então o contorno é reamostrado em ângulos fixos a partir do centro e
o raio é a média das 8 simetrias (corrige o serrilhado do PNG) -> curva
suave (Catmull-Rom convertida em Bézier cúbicas). Roda localmente.
Uso: python -I scripts/media/vectorize_x.py
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src" / "components" / "brand" / "x-art.ts"

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import measure

SRC = Path(__file__).parent / "x" / "x-source.png"
SAMPLES = 256  # pontos no contorno (múltiplo de 8): pontas bem redondas


def main() -> None:
    rgb = np.asarray(Image.open(SRC).convert("RGB")).astype(float)
    mask = (rgb[:, :, 2] > 200) & (rgb[:, :, 0] < 120)
    mask = ndimage.gaussian_filter(mask.astype(float), 1.0)
    contour = max(measure.find_contours(mask, 0.5), key=len)  # (linha, coluna)
    ys, xs = contour[:, 0], contour[:, 1]
    cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    half = max(xs.max() - xs.min(), ys.max() - ys.min()) / 2

    ang = np.arctan2(ys - cy, xs - cx)
    rad = np.hypot(xs - cx, ys - cy)
    order = np.argsort(ang)
    ang, rad = ang[order], rad[order]

    def r_at(t: np.ndarray) -> np.ndarray:
        t = (t + np.pi) % (2 * np.pi) - np.pi
        return np.interp(t, ang, rad, period=2 * np.pi)

    theta = np.linspace(-np.pi, np.pi, SAMPLES, endpoint=False)
    # Média das 8 simetrias (rotações de 90° e espelhamentos).
    sym = []
    for k in range(4):
        rot = k * np.pi / 2
        sym.append(r_at(theta + rot))
        sym.append(r_at(-theta + rot))
    r = np.mean(sym, axis=0) / half * 50

    px = 50 + r * np.cos(theta)
    py = 50 + r * np.sin(theta)
    pts = np.stack([px, py], axis=1)
    n = len(pts)
    d = [f"M{pts[0][0]:.2f} {pts[0][1]:.2f}"]
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = p1 + (p2 - p0) / 6
        c2 = p2 - (p3 - p1) / 6
        d.append(f"C{c1[0]:.2f} {c1[1]:.2f} {c2[0]:.2f} {c2[1]:.2f} {p2[0]:.2f} {p2[1]:.2f}")
    path = "".join(d) + "Z"
    OUT.write_text(
        "// Gerado por scripts/media/vectorize_x.py a partir da arte do cliente\n"
        "// (scripts/media/x/x-source.png). Não edite à mão.\n"
        "/** Contorno do X decorativo do Hero, num viewBox 0 0 100 100. */\n"
        f"export const X_PATH =\n  '{path}';\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"{OUT.relative_to(ROOT)}: {len(path)} caracteres")


if __name__ == "__main__":
    main()
