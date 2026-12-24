"""Remove uma pessoa da camada de estudantes usando uma máscara.

Lê students.png (saída do pipeline, intocada) e grava students-hero.png, que
é o arquivo usado pela página (a saída do pipeline fica intocada, para refazer
as etapas seguintes do zero).

Por quê: o menino do canto superior esquerdo tinha o braço cortado pela borda
da foto e quebrava o encaixe no painel do Hero; o cliente pediu para tirá-lo.
Como o fundo agora é um painel de cor sólida, basta zerar o alfa dele (não há
cenário para reconstruir).

A máscara (masks/remover-estudante-canto-esquerdo.png, canto superior esquerdo
da camada) foi gerada localmente com SAM (rembg, modelo "sam") a partir de
pontos positivos no menino e negativos em quem está na frente dele.

Uso (rodar DEPOIS de photo_pipeline.py export):
    python -I scripts/media/remove_person.py src/assets/hero/students.png \
        scripts/media/masks/remover-estudante-canto-esquerdo.png
"""

import sys

import cv2
import numpy as np
from PIL import Image


def main(students_path: str, mask_path: str, out_path: str) -> None:
    im = np.array(Image.open(students_path).convert("RGBA")).copy()
    m = np.array(Image.open(mask_path).convert("L")).astype(np.float32) / 255
    full = np.zeros(im.shape[:2], np.float32)
    full[: m.shape[0], : m.shape[1]] = m
    hard = (full > 0.5).astype(np.uint8)
    a = im[..., 3].astype(np.float32) / 255

    # Franja (cabelo/borda semitransparente) colada à máscara também sai;
    # quem está na frente dele tem alfa ~1 e fica intacto.
    fringe = (cv2.dilate(hard, np.ones((9, 9), np.uint8)) > 0) & (a < 0.98)
    kill = cv2.GaussianBlur(np.maximum(full, fringe.astype(np.float32)), (0, 0), 1.0)
    kill = np.maximum(kill, hard.astype(np.float32))
    alpha = (a * (1 - kill) * 255).round().astype(np.uint8)

    # Ilhas soltas (fios de cabelo, restos da mão) perto da área removida.
    zone = cv2.dilate(hard, np.ones((81, 81), np.uint8)) > 0
    n, lab, stats, _ = cv2.connectedComponentsWithStats((alpha > 3).astype(np.uint8), 8)
    for i in range(1, n):
        sel = lab == i
        if stats[i, cv2.CC_STAT_AREA] < 20000 and (sel & zone).sum() > 0.5 * sel.sum():
            alpha[sel] = 0

    # Risco claro remanescente junto ao cabelo do vizinho (só tons claros).
    r = im[180:210, 275:310]
    ra = alpha[180:210, 275:310]
    ra[(r[..., :3].mean(-1) > 110) & (ra < 250)] = 0

    im[..., 3] = alpha
    Image.fromarray(im).save(out_path, optimize=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
