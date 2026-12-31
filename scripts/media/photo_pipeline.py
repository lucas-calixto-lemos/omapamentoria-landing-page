"""
Pipeline da foto do Hero: gera as duas camadas do efeito de profundidade.

  1. segment  -> máscara dos estudantes com BiRefNet (via rembg), em blocos
                 sobrepostos para ganhar detalhe em cabelos e dedos.
  2. matte    -> refina a borda (alpha matting) e "descontamina" a cor da
                 borda, para não sobrar halo do fundo antigo.
  3. inpaint  -> cenário sem estudantes, preenchido com LaMa (onnxruntime).
  4. export   -> grava as camadas em src/assets/hero + geometria em JSON.

Tudo roda localmente (CPU). A foto nunca sai da máquina; só os pesos dos
modelos são baixados uma vez. Veja scripts/media/README.md para instalar.

Uso:
  python scripts/media/photo_pipeline.py --input "<foto original>" \
      --out src/assets/hero --work <pasta temporária> [--from-stage matte]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

# ---------------------------------------------------------------------------
# Geometria, em pixels da foto ORIGINAL (4160x3120).
# Obtida por template matching entre o print do Canva e a foto original
# (correlação 0,97): o retângulo do cenário no design começa em (614, 1231)
# e termina na linha 2254. À direita a moldura sangra para fora da tela, então
# guardamos a foto até a borda (4160) para telas mais largas que 1366 px.
# ---------------------------------------------------------------------------
FRAME = {"left": 614, "top": 1231, "right": 4160, "bottom": 2254}

# Região analisada pelo segmentador: inclui contexto acima das cabeças e abaixo
# da moldura (o modelo erra menos com o corpo inteiro visível).
SEG_REGION = {"left": 0, "top": 980, "right": 4160, "bottom": 3120}

# Quanto da camada dos estudantes continua ABAIXO da moldura. A camada sobe no
# scroll; essa sobra garante que nunca apareça um vão na base. Precisa ser maior
# que o deslocamento máximo (ver hero.motion.ts) convertido para px da foto.
FOOTROOM = 300

# Escala de trabalho/saída. A moldura tem 1023 px de altura na original; na
# maior tela prevista (1920 px, DPR 2) ela ocupa ~760 px reais. 0,75 mantém
# folga sem carregar pixels que nunca seriam vistos.
WORK_SCALE = 0.75

MODELS_DIR = Path.home() / ".cache" / "omapa-media"


def load_rgb(path: Path) -> np.ndarray:
    return np.array(Image.open(path).convert("RGB"))


def save(img: np.ndarray, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(img).save(path)


def crop(img: np.ndarray, r: dict) -> np.ndarray:
    return img[r["top"] : r["bottom"], r["left"] : r["right"]]


# ---------------------------------------------------------------- 1. segment
def birefnet_mask(img: np.ndarray, session) -> np.ndarray:
    from rembg import remove

    mask = remove(Image.fromarray(img), session=session, only_mask=True, post_process_mask=False)
    return np.asarray(mask, dtype=np.float32) / 255.0


def segment(original: np.ndarray, model: str, cache: Path) -> np.ndarray:
    """Máscara suave [0..1] da SEG_REGION.

    O BiRefNet trabalha internamente a 1024x1024. A região tem ~2:1, então a
    dividimos em 3 blocos ~quadrados (esquerda, centro, direita), cada um com
    metade da largura e sobrepostos pela metade: cada bloco recebe o dobro de
    resolução efetiva -> fios de cabelo e dedos melhores.

    Fusão: cada coluna usa o bloco em que ela está MAIS CENTRALIZADA (o modelo
    erra mais perto da borda do bloco). Na faixa de troca entre blocos usamos o
    máximo dos dois: uma média criaria pessoas semitransparentes onde os blocos
    discordam (aconteceu na 1ª versão, com 2 blocos).
    Cada bloco fica em cache em `cache/` (no CPU, ~9 min por bloco).
    """
    from rembg import new_session

    region = crop(original, SEG_REGION)
    h, w = region.shape[:2]
    half = w // 2
    starts = [0, w // 4, w - half]
    session = None
    tiles = []
    for i, x0 in enumerate(starts):
        f = cache / f"tile_{model}_{i}.npy"
        if not f.exists():
            session = session or new_session(model)
            np.save(f, birefnet_mask(region[:, x0 : x0 + half], session))
        tiles.append(np.load(f))

    # Bloco "dono" de cada coluna = o de centro mais próximo.
    centers = np.array([x0 + half / 2 for x0 in starts])
    cols = np.arange(w)
    owner = np.argmin(np.abs(cols[:, None] - centers[None, :]), axis=1)
    out = np.zeros((h, w), np.float32)
    for i, x0 in enumerate(starts):
        sel = np.where(owner == i)[0]
        out[:, sel] = tiles[i][:, sel - x0]

    band = 48
    for a, b in ((0, 1), (1, 2)):
        boundary = int((centers[a] + centers[b]) / 2)
        lo, hi = boundary - band, boundary + band
        ta = tiles[a][:, lo - starts[a] : hi - starts[a]]
        tb = tiles[b][:, lo - starts[b] : hi - starts[b]]
        out[:, lo:hi] = np.maximum(ta, tb)
    return out


# ----------------------------------------------------------------- 2. matte
def matte(region_rgb: np.ndarray, soft: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Refina o alfa só numa faixa estreita da borda e estima a cor "limpa"
    do primeiro plano (sem o cinza da parede misturado nos fios)."""
    from pymatting import estimate_alpha_cf, estimate_foreground_ml

    img = region_rgb.astype(np.float64) / 255.0
    sure_fg = cv2.erode((soft > 0.92).astype(np.uint8), np.ones((5, 5), np.uint8))
    sure_bg = cv2.erode((soft < 0.08).astype(np.uint8), np.ones((5, 5), np.uint8))
    trimap = np.full(soft.shape, 0.5)
    trimap[sure_fg == 1] = 1.0
    trimap[sure_bg == 1] = 0.0

    # Matting em blocos: na imagem inteira (~5 MP) a matriz do closed-form
    # passaria de 6 GB de RAM. Só processamos blocos que têm borda (unknown),
    # com margem de contexto; fora deles vale a máscara do BiRefNet.
    alpha = soft.astype(np.float64).copy()
    tile, margin = 384, 32
    h, w = soft.shape
    unknown = trimap == 0.5
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            if not unknown[y : y + tile, x : x + tile].any():
                continue
            y0, x0 = max(y - margin, 0), max(x - margin, 0)
            y1, x1 = min(y + tile + margin, h), min(x + tile + margin, w)
            t = trimap[y0:y1, x0:x1]
            if not ((t == 1).any() and (t == 0).any()):
                continue  # sem referência de frente E fundo, o CF não resolve
            a = estimate_alpha_cf(img[y0:y1, x0:x1], t)
            cy, cx = y - y0, x - x0
            alpha[y : y + tile, x : x + tile] = a[cy : cy + tile, cx : cx + tile]

    # O matting às vezes "come" partes sólidas de mesma cor da parede (camisas
    # escuras x sombra). O alfa final nunca fica abaixo da máscara confiante.
    alpha = np.clip(np.maximum(alpha, (soft > 0.92) * soft), 0, 1)
    fg = estimate_foreground_ml(img, alpha)
    return alpha.astype(np.float32), np.clip(fg * 255, 0, 255).astype(np.uint8)


# --------------------------------------------------------------- 3. inpaint
def lama_tiles(img: np.ndarray, mask: np.ndarray, session) -> np.ndarray:
    """Aplica o LaMa (entrada fixa 512x512) em janelas sobrepostas ao longo da
    largura. `img` já deve ter 512 px de altura."""
    h, w = img.shape[:2]
    assert h == 512
    stride = 384
    starts = list(range(0, max(w - 512, 0) + 1, stride))
    if starts[-1] != w - 512:
        starts.append(w - 512)

    acc = np.zeros((h, w, 3), np.float32)
    weight = np.zeros((h, w, 1), np.float32)
    feather = np.minimum(np.linspace(0, 1, 512) * 4, 1) * np.minimum(np.linspace(1, 0, 512) * 4, 1)
    feather = np.maximum(feather, 1e-3)[None, :, None]
    for x in starts:
        tile = img[:, x : x + 512].astype(np.float32) / 255.0
        tmask = (mask[:, x : x + 512] > 0).astype(np.float32)
        out = session.run(
            None,
            {
                "image": tile.transpose(2, 0, 1)[None],
                "mask": tmask[None, None],
            },
        )[0][0].transpose(1, 2, 0)
        # Este export (Carve/LaMa-ONNX) recebe imagem em 0..1 e devolve 0..255.
        acc[:, x : x + 512] += out * feather
        weight[:, x : x + 512] += feather
    return np.clip(acc / weight, 0, 255).astype(np.uint8)


def inpaint(scene_rgb: np.ndarray, hole: np.ndarray) -> np.ndarray:
    """`hole`: 1 onde preencher, 0 onde manter o original."""
    import onnxruntime as ort

    hole = (hole > 0).astype(np.uint8)

    session = ort.InferenceSession(str(MODELS_DIR / "lama_fp32.onnx"), providers=["CPUExecutionProvider"])
    h, w = scene_rgb.shape[:2]
    s = 512 / h
    small = cv2.resize(scene_rgb, (round(w * s), 512), interpolation=cv2.INTER_AREA)
    small_hole = cv2.resize(hole, (round(w * s), 512), interpolation=cv2.INTER_NEAREST)
    filled = lama_tiles(small, small_hole, session)
    filled = cv2.resize(filled, (w, h), interpolation=cv2.INTER_CUBIC)
    # Pixels fora do buraco continuam sendo os originais (nítidos); a borda do
    # buraco recebe uma transição suave para não marcar emenda.
    blend = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 3)[..., None]
    return (scene_rgb * (1 - blend) + filled * blend).astype(np.uint8)


# ----------------------------------------------------------------- driver
def scaled(r: dict, s: float) -> dict:
    return {k: round(v * s) for k, v in r.items()}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--model", default="birefnet-general")
    ap.add_argument("--from-stage", default="segment", choices=["segment", "matte", "inpaint", "export"])
    args = ap.parse_args()
    work: Path = args.work
    work.mkdir(parents=True, exist_ok=True)
    stages = ["segment", "matte", "inpaint", "export"]
    run = stages[stages.index(args.from_stage) :]

    original = load_rgb(args.input)
    sh, sw = round(original.shape[0] * WORK_SCALE), round(original.shape[1] * WORK_SCALE)
    work_img = cv2.resize(original, (sw, sh), interpolation=cv2.INTER_AREA)
    seg = scaled(SEG_REGION, WORK_SCALE)
    frame = scaled(FRAME, WORK_SCALE)

    if "segment" in run:
        soft_full = segment(original, args.model, work)
        soft = cv2.resize(soft_full, (seg["right"] - seg["left"], seg["bottom"] - seg["top"]), interpolation=cv2.INTER_AREA)
        np.save(work / f"soft_{args.model}.npy", soft)
        save((soft * 255).astype(np.uint8), work / f"soft_{args.model}.png")
    soft = np.load(work / f"soft_{args.model}.npy")
    region = crop(work_img, seg)

    if "matte" in run:
        alpha, fg = matte(region, soft)
        np.save(work / "alpha.npy", alpha)
        save(fg, work / "fg.png")
    alpha = np.load(work / "alpha.npy")
    fg = load_rgb(work / "fg.png")

    # Recorte da moldura em coordenadas da região segmentada.
    fx0, fy0 = frame["left"] - seg["left"], frame["top"] - seg["top"]
    fx1, fy1 = frame["right"] - seg["left"], frame["bottom"] - seg["top"]

    if "inpaint" in run:
        # Contexto extra acima da moldura ajuda o LaMa a continuar a parede e
        # as placas de horário; depois recortamos só a moldura.
        ctx_top = 0
        scene_ctx = region[ctx_top:fy1, fx0:fx1]
        hole = (alpha[ctx_top:fy1, fx0:fx1] > 0.03).astype(np.uint8)
        hole = cv2.dilate(hole, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19)))
        filled = inpaint(scene_ctx, hole)
        save(filled[fy0 - ctx_top :], work / "scene.png")

    if "export" in run:
        scene = load_rgb(work / "scene.png")
        foot = round(FOOTROOM * WORK_SCALE)
        ys = np.where(alpha[:, fx0:fx1].max(axis=1) > 0.03)[0]
        top = max(int(ys.min()) - 8, 0)
        bottom = min(fy1 + foot, alpha.shape[0])
        people = np.dstack([fg[top:bottom, fx0:fx1], (alpha[top:bottom, fx0:fx1] * 255).round().astype(np.uint8)])

        args.out.mkdir(parents=True, exist_ok=True)
        Image.fromarray(people, "RGBA").save(args.out / "students.png", optimize=True)
        Image.fromarray(scene).save(args.out / "scene.png", optimize=True)
        geometry = {
            "_comment": "Gerado por scripts/media/photo_pipeline.py. Não editar à mão.",
            "frame": {"width": int(scene.shape[1]), "height": int(scene.shape[0])},
            "students": {
                "width": int(people.shape[1]),
                "height": int(people.shape[0]),
                # Distância (px da imagem) entre o topo da camada dos estudantes
                # e o topo da moldura: o quanto as cabeças "invadem" o branco.
                "offsetTop": int(fy0 - top),
            },
        }
        (args.out / "geometry.json").write_text(json.dumps(geometry, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(geometry, indent=2))


if __name__ == "__main__":
    main()
