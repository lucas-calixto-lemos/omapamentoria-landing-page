"""Vetoriza o mosaico enviado pelo cliente (PNG 1920 × 1080) em caminhos SVG.

Por quê: o cliente mandou o mosaico pronto (o símbolo do MAPA, sem o pin,
repetido em 5 tons) em duas versões, cinza e azul, com a MESMA geometria.
Em vetor ele fica nítido em qualquer tela e pesa poucos KB; os tons viram
variáveis CSS, então uma só geometria serve às duas versões.

Como: cada pixel vai para a cor mais próxima da paleta (fundo + 5 tons); cada
tom vira um contorno simplificado (erro ≤ 1 px) em um caminho SVG. A paleta
é lida da própria imagem (as 6 cores mais frequentes).

Uso:
    python -I scripts/media/vectorize_mosaic.py scripts/media/mosaic/mosaico-cinza.png \
        scripts/media/mosaic/mosaico-azul.png src/components/brand/mosaic-art.ts
"""

import sys
from collections import Counter

import cv2
import numpy as np
from PIL import Image

SHADES = 5
EPSILON = 1.0  # px: tolerância da simplificação (some a "escadinha" dos pixels; cantos redondos ficam com poucos segmentos)
UP = 4  # ampliação usada só para achar o contorno


def palette(img: np.ndarray) -> list[tuple[int, int, int]]:
    """Fundo primeiro, depois os tons em ordem de frequência."""
    counts = Counter(map(tuple, img.reshape(-1, 3)[::5]))
    return [tuple(int(v) for v in c) for c, _ in counts.most_common(SHADES + 1)]


def nearest(img: np.ndarray, pal: list[tuple[int, int, int]]) -> np.ndarray:
    d = np.stack([np.abs(img.astype(int) - np.array(c)).sum(2) for c in pal])
    return d.argmin(0)


def coverage(img: np.ndarray, labels: np.ndarray, pal: list[tuple[int, int, int]], i: int) -> np.ndarray:
    """Quanto de cada pixel é o tom `i` (0 = fundo, 1 = tom), lido do
    antisserrilhado da borda: projeção da cor na reta fundo → tom."""
    bg, c = np.array(pal[0], float), np.array(pal[i], float)
    v = c - bg
    t = ((img.astype(float) - bg) @ v) / (v @ v)
    near = cv2.dilate((labels == i).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    return np.where(near, np.clip(t, 0, 1), 0).astype(np.float32)


def paths(img: np.ndarray, labels: np.ndarray, pal: list[tuple[int, int, int]]) -> list[str]:
    out = []
    for i in range(1, SHADES + 1):
        # Cobertura ampliada 4×: o contorno sai com precisão de subpixel e as
        # bordas inclinadas viram retas, sem "escadinha".
        soft = cv2.resize(coverage(img, labels, pal, i), None, fx=UP, fy=UP, interpolation=cv2.INTER_LINEAR)
        mask = (soft > 0.5).astype(np.uint8)
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        parts = []
        for c in contours:
            if cv2.contourArea(c) < 40 * UP * UP:  # restos de antisserrilhado
                continue
            poly = cv2.approxPolyDP(c, EPSILON * UP, True).reshape(-1, 2) / UP
            parts.append("M" + "L".join(f"{x:g} {y:g}" for x, y in np.round(poly, 1)) + "Z")
        out.append("".join(parts))
    return out


def hexes(pal: list[tuple[int, int, int]]) -> list[str]:
    return ["#%02x%02x%02x" % c for c in pal]


def main(gray_path: str, blue_path: str, out_path: str) -> None:
    gray = np.array(Image.open(gray_path).convert("RGB"))
    blue = np.array(Image.open(blue_path).convert("RGB"))
    pal_g, pal_b = palette(gray), palette(blue)
    labels = nearest(gray, pal_g)
    # Confere que a versão azul tem a mesma geometria e a mesma ordem de tons.
    same = (nearest(blue, pal_b) == labels).mean()
    assert same > 0.99, f"as duas versões não batem ({same:.3f})"

    h, w = labels.shape
    # Geometria lida da versão azul: mais contraste entre tom e fundo.
    d = paths(blue, nearest(blue, pal_b), pal_b)
    lines = [
        "// Gerado por scripts/media/vectorize_mosaic.py a partir dos PNGs do cliente.",
        "// Não editar à mão.",
        f"export const MOSAIC_W = {w};",
        f"export const MOSAIC_H = {h};",
        "/** Fundo + 5 tons, na mesma ordem dos caminhos. */",
        f"export const MOSAIC_GRAY = {hexes(pal_g)!r};",
        f"export const MOSAIC_BLUE = {hexes(pal_b)!r};",
        "/** Um caminho por tom (índice 0 = tom 1). */",
        "export const MOSAIC_PATHS = [",
        *[f"  '{p}'," for p in d],
        "];",
        "",
    ]
    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines))
    print("tons", hexes(pal_g), hexes(pal_b), "bytes", sum(map(len, d)))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
