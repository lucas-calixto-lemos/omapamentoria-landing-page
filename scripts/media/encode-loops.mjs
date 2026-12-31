#!/usr/bin/env node
/**
 * Gera as versões web das duas animações da seção "Cursinho ≠ Mentoria".
 *
 *   npm run media:loops -- "<animacao_cursinho.mp4>" "<animacao_mentoria.mp4>"
 *
 * Saídas (src/assets/cursinho-mentoria/), para cada animação <n>:
 *   <n>.av1.mp4 / <n>.h264.mp4         (1120 px) → telas ≥ 768 px
 *   <n>-sm.av1.mp4 / <n>-sm.h264.mp4   (720 px)  → celular
 *   <n>-start.png  primeiro quadro (capa enquanto o vídeo carrega)
 *   <n>-end.png    último quadro (imagem fixa para "reduzir movimento")
 *
 * Por quê:
 * - As duas tocam lado a lado, começando e terminando JUNTAS. Os originais
 *   têm 9 s (cursinho) e 10 s (mentoria): a mais curta ganha o último quadro
 *   repetido até a duração da mais longa. A cena final já está parada nos
 *   últimos segundos, então a pausa extra não aparece.
 * - AV1 é o menor arquivo; H.264 é o fallback universal. Sem áudio, sem
 *   metadados e com `faststart` (toca antes de terminar de baixar).
 * - Os originais ficam intocados (fora do projeto).
 *
 * Requer ffmpeg (com libsvtav1 e libx264) no PATH ou em FFMPEG_PATH.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const inputs = { cursinho: process.argv[2], mentoria: process.argv[3] };
if (!Object.values(inputs).every((f) => f && existsSync(f))) {
  console.error('Uso: npm run media:loops -- "<animacao_cursinho.mp4>" "<animacao_mentoria.mp4>"');
  process.exit(1);
}

const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
const ffprobe = process.env.FFPROBE_PATH ?? ffmpeg.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
const outDir = resolve('src/assets/cursinho-mentoria');
mkdirSync(outDir, { recursive: true });

const run = (bin, args) => {
  const r = spawnSync(bin, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  if (r.status !== 0) process.exit(r.status ?? 1);
  return r.stdout.trim();
};
const duration = (file) =>
  Number(run(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));

const durations = Object.fromEntries(Object.entries(inputs).map(([n, f]) => [n, duration(f)]));
const target = Math.max(...Object.values(durations));
console.log('durações:', durations, '→ todas com', target, 's');

// Desenho de traço com fundo branco: comprime muito bem com qualidade
// constante (crf). Um quadro-chave por segundo ajuda o recomeço do loop.
const av1 = ['-c:v', 'libsvtav1', '-preset', '5', '-crf', '40', '-g', '24', '-pix_fmt', 'yuv420p'];
const h264 = [
  '-c:v',
  'libx264',
  '-preset',
  'slow',
  '-crf',
  '24',
  '-g',
  '24',
  '-profile:v',
  'high',
  '-pix_fmt',
  'yuv420p',
];

for (const [name, input] of Object.entries(inputs)) {
  const pad = target - durations[name];
  const padFilter = pad > 0.01 ? `tpad=stop_mode=clone:stop_duration=${pad.toFixed(3)},` : '';
  const jobs = [
    { out: `${name}.av1.mp4`, width: 1120, codec: av1 },
    { out: `${name}.h264.mp4`, width: 1120, codec: h264 },
    { out: `${name}-sm.av1.mp4`, width: 720, codec: av1 },
    { out: `${name}-sm.h264.mp4`, width: 720, codec: h264 },
  ];
  for (const job of jobs) {
    const dest = resolve(outDir, job.out);
    run(ffmpeg, [
      '-hide_banner',
      '-v',
      'error',
      '-y',
      '-i',
      input,
      '-an',
      '-map_metadata',
      '-1',
      '-movflags',
      '+faststart',
      '-vf',
      `${padFilter}scale=${job.width}:-2:flags=lanczos`,
      '-t',
      String(target),
      ...job.codec,
      dest,
    ]);
    console.log(`→ ${job.out}  ${(statSync(dest).size / 1024).toFixed(0)} KB`);
  }
  // Capas em PNG (sem perdas); o Astro converte para WebP no build.
  run(ffmpeg, [
    '-hide_banner',
    '-v',
    'error',
    '-y',
    '-i',
    input,
    '-frames:v',
    '1',
    resolve(outDir, `${name}-start.png`),
  ]);
  run(ffmpeg, [
    '-hide_banner',
    '-v',
    'error',
    '-y',
    '-sseof',
    '-0.1',
    '-i',
    input,
    '-update',
    '1',
    '-frames:v',
    '1',
    resolve(outDir, `${name}-end.png`),
  ]);
  console.log(`→ ${name}-start.png, ${name}-end.png`);
}
