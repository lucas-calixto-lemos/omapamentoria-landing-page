# Pipeline de mídia

Tudo roda **localmente**. A foto e o vídeo nunca são enviados a serviços externos. Só os pesos dos modelos de IA são baixados, uma única vez.

Os arquivos **originais** (foto, vídeo, prints do Canva) ficam **fora do git**, na pasta do projeto acima deste repositório (`../assets`, `../referencias`, vídeo na raiz). No repositório entram só as versões otimizadas, em `src/assets/`.

## Foto do Hero: `photo_pipeline.py`

Gera as duas camadas do efeito de profundidade:

| Saída (`src/assets/hero/`) | O que é                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `students.png`             | estudantes com fundo transparente (RGBA); `remove_person.py` gera dele o `students-hero.png` usado na página |
| `scene.png`                | cenário **sem** os estudantes, recortado na moldura                                                          |
| `geometry.json`            | tamanhos e deslocamentos usados pelo `Hero.astro` (não editar à mão)                                         |

Etapas: **segment** (BiRefNet via rembg, em blocos sobrepostos para mais detalhe em cabelos e dedos) → **matte** (refino da borda + remoção da cor do fundo antigo nos fios) → **inpaint** (LaMa preenche o cenário onde estavam as pessoas) → **export**.

### Instalação (uma vez)

```bash
# Python 3.11. O ambiente fica FORA do OneDrive para não sincronizar ~1 GB.
python -m venv %USERPROFILE%\.venvs\omapa-media
%USERPROFILE%\.venvs\omapa-media\Scripts\python -m pip install "rembg[cpu]" opencv-python-headless

# Modelo LaMa (Apache-2.0), conferindo o hash:
mkdir %USERPROFILE%\.cache\omapa-media
curl -L -o %USERPROFILE%\.cache\omapa-media\lama_fp32.onnx https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx
# SHA-256 esperado: 1faef5301d78db7dda502fe59966957ec4b79dd64e16f03ed96913c7a4eb68d6
```

O BiRefNet (licença MIT, ~970 MB) é baixado automaticamente pelo rembg na primeira execução, em `%USERPROFILE%\.rembg`.
**Não use o modelo `bria-rmbg`:** a licença dele (CC BY-NC) proíbe uso comercial.

### Rodar

```bash
%USERPROFILE%\.venvs\omapa-media\Scripts\python scripts/media/photo_pipeline.py ^
  --input "../assets/WhatsApp Image 2026-12-22 at 19.46.44.jpeg" ^
  --out src/assets/hero --work %TEMP%\omapa-photo
# Para refazer só uma etapa (as anteriores ficam em cache na pasta --work):
#   --from-stage matte | inpaint | export
```

Só CPU: a segmentação leva alguns minutos.

**Trocar a foto:** a posição da moldura (`FRAME`) foi medida comparando o print do Canva com a foto original. Com outra foto, ajuste `FRAME`/`SEG_REGION` no topo do script. Os testes (`tests/unit/hero-motion.test.ts`) conferem se a sobra abaixo da moldura (`FOOTROOM`) continua maior que a subida máxima dos estudantes.

## Vídeo da seção 3: `encode-video.mjs`

```bash
# Requer ffmpeg (winget install Gyan.FFmpeg) no PATH ou em FFMPEG_PATH
npm run media:video -- "../Video landing page mapa.mp4"
```

Gera AV1 (menor) e H.264 (fallback universal) para desktop e celular, mais um `poster.jpg`. Remove o áudio e os metadados (data, aparelho) e aplica `faststart`.
