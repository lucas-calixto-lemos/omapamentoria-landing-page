"""Vetoriza a palavra "MAPA" do logotipo (para usar na headline do Hero).

Entrada: scripts/media/mapa/logo-preto.png (cópia de assets/logos/logo-preto.png,
         o logo em preto enviado pelo cliente; só existe em PNG).
Saída:   src/components/brand/mapa-wordmark.ts (atributo `d` de um <path> e o
         viewBox, com a altura das maiúsculas = 100). Gerado: não edite à mão.

Como: as quatro letras são os quatro componentes grandes à direita do "O"
(o "MENTORIA" vertical são letras pequenas e fica de fora) -> contorno com
precisão de subpixel no canal alfa (skimage, nível 50%) -> simplificação
leve (as letras são quase só retas; a tolerância é pequena para a curva do P
continuar lisa). Roda localmente.
Uso: python -I scripts/media/vectorize_mapa.py
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import measure

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(__file__).parent / "mapa" / "logo-preto.png"
OUT = ROOT / "src" / "components" / "brand" / "mapa-wordmark.ts"

LETTER_MIN_H = 120  # px na arte: só as letras do MAPA são tão altas
LETTER_MIN_X = 500  # px na arte: à direita do "O"
TOLERANCE = 0.35  # px na arte


def main() -> None:
    alpha = np.asarray(Image.open(SRC).convert("RGBA"))[:, :, 3].astype(float) / 255
    lab, _ = ndimage.label(alpha > 0.5)
    keep = [
        i
        for i, sl in enumerate(ndimage.find_objects(lab), 1)
        if sl[1].start > LETTER_MIN_X and sl[0].stop - sl[0].start > LETTER_MIN_H
    ]
    assert len(keep) == 4, f"esperava 4 letras, achei {len(keep)}"
    # Só as letras, com uma folga de 1 px de alfa em volta (bordas suaves).
    grown = ndimage.binary_dilation(np.isin(lab, keep), iterations=2)
    field = np.pad(alpha * grown, 2)

    ys, xs = np.where(field > 0.5)
    top, bottom, left = ys.min(), ys.max() + 1, xs.min()
    scale = 100 / (bottom - top)

    parts = []
    for c in measure.find_contours(field, 0.5):
        c = measure.approximate_polygon(c, TOLERANCE)
        pts = [f"{(x - left) * scale:.2f} {(y - top) * scale:.2f}" for y, x in c[:-1]]
        parts.append("M" + "L".join(pts) + "Z")
    width = (xs.max() + 1 - left) * scale

    OUT.write_text(
        "// Gerado por scripts/media/vectorize_mapa.py a partir do logo do cliente\n"
        "// (scripts/media/mapa/logo-preto.png). Não edite à mão.\n"
        '/** "MAPA" do logotipo: altura das maiúsculas = 100 (viewBox). */\n'
        f"export const MAPA_VIEWBOX = '0 0 {width:.2f} 100';\n"
        f"export const MAPA_WIDTH = {width:.2f};\n"
        f"export const MAPA_PATH =\n  '{''.join(parts)}';\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"{len(parts)} contornos, largura {width:.2f}")


if __name__ == "__main__":
    main()
