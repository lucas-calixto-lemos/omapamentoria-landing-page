"""
Curvas de zoom das animações de "O que é" (2026-12-31, ideia do cliente).

No começo das animações o desenho ocupa a tela toda (close); no fim, ele se
fecha no centro e sobra muito branco. Este script mede, quadro a quadro,
a caixa do desenho (tudo o que não é branco) e grava em
src/sections/cursinho-mentoria/zoom-curves.ts uma curva SUAVE de:
  s = escala do vídeo (menor no close, maior quando o desenho encolhe),
  x, y = centro do desenho (0–1), para o zoom mirar nele.
A página (zoom.ts) segue a curva conforme o tempo do vídeo.

Uso (roda local, nada sai da máquina):
  python -I scripts/media/zoom_curves.py <animacao_cursinho.mp4> <animacao_mentoria.mp4>
Requer opencv-python-headless e numpy (venv de mídia do projeto).
"""

import sys
from pathlib import Path

import cv2
import numpy as np

# Quanto do quadro o desenho deve ocupar depois do zoom, e os limites do zoom
# (não encolher nem aproximar demais: o efeito tem de ser quase invisível).
TARGET_FILL = 0.92
MIN_SCALE, MAX_SCALE = 0.86, 1.38
STEP_S = 0.25  # um ponto da curva a cada 0,25 s
SMOOTH_S = 2.2  # janela da suavização (s): mudanças lentas, sem tranco
WHITE = 240  # acima disto (nos 3 canais) é fundo


def measure(path: Path):
    cap = cv2.VideoCapture(str(path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    fills, cxs, cys = [], [], []
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        h, w = frame.shape[:2]
        ink = (frame < WHITE).any(axis=2)
        ys, xs = np.nonzero(ink)
        if len(xs) == 0:
            fills.append(fills[-1] if fills else 1.0)
            cxs.append(0.5)
            cys.append(0.5)
            continue
        # Percentis em vez de mín/máx: ignora pontinhos soltos.
        x0, x1 = np.percentile(xs, [0.5, 99.5])
        y0, y1 = np.percentile(ys, [0.5, 99.5])
        fills.append(max((x1 - x0) / w, (y1 - y0) / h))
        cxs.append((x0 + x1) / 2 / w)
        cys.append((y0 + y1) / 2 / h)
    return fps, np.array(fills), np.array(cxs), np.array(cys)


def smooth(values: np.ndarray, fps: float) -> np.ndarray:
    n = max(1, int(SMOOTH_S * fps))
    kernel = np.hanning(n * 2 + 1)
    kernel /= kernel.sum()
    padded = np.pad(values, n, mode="edge")
    return np.convolve(padded, kernel, mode="valid")


def curve(path: Path, pad_to_s: float):
    fps, fills, cxs, cys = measure(path)
    # A versão web repete o último quadro até a duração da mais longa.
    total = int(round(pad_to_s * fps))
    if len(fills) < total:
        extra = total - len(fills)
        fills = np.concatenate([fills, np.repeat(fills[-1], extra)])
        cxs = np.concatenate([cxs, np.repeat(cxs[-1], extra)])
        cys = np.concatenate([cys, np.repeat(cys[-1], extra)])
    scale = np.clip(TARGET_FILL / np.maximum(fills, 0.05), MIN_SCALE, MAX_SCALE)
    scale, cxs, cys = smooth(scale, fps), smooth(cxs, fps), smooth(cys, fps)
    idx = [min(len(scale) - 1, int(round(t * fps))) for t in np.arange(0, pad_to_s + 1e-6, STEP_S)]
    return {
        "s": [round(float(scale[i]), 3) for i in idx],
        "x": [round(float(cxs[i]), 3) for i in idx],
        "y": [round(float(cys[i]), 3) for i in idx],
    }


def main() -> None:
    paths = {"cursinho": Path(sys.argv[1]), "mentoria": Path(sys.argv[2])}
    durations = {}
    for name, p in paths.items():
        cap = cv2.VideoCapture(str(p))
        durations[name] = cap.get(cv2.CAP_PROP_FRAME_COUNT) / (cap.get(cv2.CAP_PROP_FPS) or 24)
    longest = max(durations.values())
    curves = {name: curve(p, longest) for name, p in paths.items()}

    out = Path("src/sections/cursinho-mentoria/zoom-curves.ts")
    lines = [
        "/**",
        " * GERADO por scripts/media/zoom_curves.py (não edite à mão).",
        " * Por animação: escala (s) e centro do desenho (x, y, 0–1) a cada",
        f" * {STEP_S} s, já suavizados. Lidos por zoom.ts.",
        " */",
        f"export const ZOOM_STEP_S = {STEP_S};",
        "",
        "export interface ZoomCurve {",
        "  s: readonly number[];",
        "  x: readonly number[];",
        "  y: readonly number[];",
        "}",
        "",
        "export const ZOOM_CURVES: Record<'cursinho' | 'mentoria', ZoomCurve> = {",
    ]
    for name in ("cursinho", "mentoria"):
        c = curves[name]
        lines.append(f"  {name}: {{")
        for k in ("s", "x", "y"):
            lines.append(f"    {k}: [{', '.join(str(v) for v in c[k])}],")
        lines.append("  },")
    lines.append("};")
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    for name, c in curves.items():
        print(name, "escala", min(c["s"]), "->", max(c["s"]), "| início", c["s"][0], "fim", c["s"][-1])


if __name__ == "__main__":
    main()
