#!/usr/bin/env node
/**
 * Gera as versões web do vídeo da seção 3 a partir do arquivo original.
 *
 *   npm run media:video -- "<caminho do vídeo original>"
 *
 * Saídas (src/assets/video/):
 *   desktop.av1.mp4 (1600 px) / desktop.h264.mp4 (1280 px) → telas ≥ 768 px
 *   mobile.av1.mp4  / mobile.h264.mp4  (960 px)             → celular
 *   poster.jpg                                 → imagem enquanto carrega
 *
 * Por quê: o original é HEVC (H.265) com 48 MB, que vários navegadores não
 * tocam. AV1 é o menor arquivo com boa qualidade; H.264 é o fallback universal.
 * Sem trilha de áudio (o vídeo é mudo no site), sem metadados (data, aparelho)
 * e com `faststart`: o início do vídeo toca antes de o arquivo terminar de baixar.
 *
 * Requer ffmpeg (com libsvtav1 e libx264) no PATH ou em FFMPEG_PATH.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const input = process.argv[2];
if (!input || !existsSync(input)) {
  console.error('Uso: npm run media:video -- "<vídeo original>"');
  process.exit(1);
}

const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
const outDir = resolve('src/assets/video');
mkdirSync(outDir, { recursive: true });

// Instante usado como capa (segundos). Escolhido por mostrar a turma de frente.
const POSTER_AT = 1;

const common = ['-hide_banner', '-y', '-i', input, '-an', '-map_metadata', '-1', '-movflags', '+faststart'];

// Redução leve de ruído antes de comprimir: vídeo de celular tem granulado
// que custa muitos bytes e não acrescenta nada visualmente.
const DENOISE = 'hqdn3d=1.5:1.5:4:4';

// Bitrates-alvo escolhidos para ~6 MB no desktop (AV1). O H.264 é só fallback
// para navegadores sem AV1 (ex.: iPhones antigos), por isso é menor em resolução.
const av1 = (width, kbps) => [
  '-vf',
  `${DENOISE},scale=${width}:-2`,
  '-c:v',
  'libsvtav1',
  '-preset',
  '5',
  '-b:v',
  `${kbps}k`,
  '-g',
  '150',
  '-pix_fmt',
  'yuv420p',
];
const h264 = (width, kbps) => [
  '-vf',
  `${DENOISE},scale=${width}:-2`,
  '-c:v',
  'libx264',
  '-preset',
  'slow',
  '-b:v',
  `${kbps}k`,
  '-maxrate',
  `${Math.round(kbps * 1.5)}k`,
  '-bufsize',
  `${kbps * 2}k`,
  '-profile:v',
  'high',
  '-pix_fmt',
  'yuv420p',
];

const jobs = [
  { out: 'desktop.av1.mp4', args: av1(1600, 850) },
  { out: 'desktop.h264.mp4', args: h264(1280, 1300) },
  { out: 'mobile.av1.mp4', args: av1(960, 420) },
  { out: 'mobile.h264.mp4', args: h264(960, 750) },
];

for (const job of jobs) {
  const dest = resolve(outDir, job.out);
  console.log(`→ ${job.out}`);
  const r = spawnSync(ffmpeg, [...common, ...job.args, dest], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status !== 0) process.exit(r.status ?? 1);
  console.log(`  ${(statSync(dest).size / 1024 / 1024).toFixed(2)} MB`);
}

const poster = resolve(outDir, 'poster.jpg');
const p = spawnSync(
  ffmpeg,
  [
    '-hide_banner',
    '-y',
    '-ss',
    String(POSTER_AT),
    '-i',
    input,
    '-frames:v',
    '1',
    '-map_metadata',
    '-1',
    '-q:v',
    '2',
    poster,
  ],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);
if (p.status !== 0) process.exit(p.status ?? 1);
console.log('→ poster.jpg');
