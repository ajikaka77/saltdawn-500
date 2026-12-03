// main.ts — assemble a make.fun dossier entry.
// Node 22, stdlib only, erasable TypeScript. Copies game/ and screenshots/ into
// MAKEFUN_OUTPUT_DIR (default /output), runs vendored buildDossier, writes dossier.json.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Bounty's caps. buildDossier reads only these keys; text_max_bytes shapes output bytes.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  mkdirSync(OUT, { recursive: true });

  for (const sub of ['game', 'screenshots'] as const) {
    const src = join(HERE, sub);
    if (existsSync(src)) cpSync(src, join(OUT, sub), { recursive: true });
  }

  const dossier = buildDossier(OUT, CAPS);
  writeFileSync(join(OUT, 'dossier.json'), dossier);
  console.log(`wrote dossier.json (${dossier.length} bytes)`);
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
