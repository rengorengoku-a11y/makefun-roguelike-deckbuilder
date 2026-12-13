// Emberline: Chainfire — make.fun entrypoint.
// Copies the playable game and its screenshots into the output directory,
// then writes dossier.json describing the entry. Deterministic: the same
// repo always produces byte-identical output.

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoDir: string = dirname(fileURLToPath(import.meta.url));
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function copyTreeSorted(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  const entries: string[] = readdirSync(sourceDir).sort();
  for (const entry of entries) {
    const sourcePath: string = join(sourceDir, entry);
    const targetPath: string = join(targetDir, entry);
    if (statSync(sourcePath).isDirectory()) {
      copyTreeSorted(sourcePath, targetPath);
    } else {
      copyFileSync(sourcePath, targetPath);
    }
  }
}

function copyEntryTree(name: string): void {
  const sourceDir: string = join(repoDir, name);
  if (!existsSync(sourceDir)) {
    throw new Error("missing required directory: " + name);
  }
  copyTreeSorted(sourceDir, join(outputDir, name));
}

mkdirSync(outputDir, { recursive: true });
copyEntryTree("game");
copyEntryTree("screenshots");

const dossierBytes: Uint8Array = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, "dossier.json"), dossierBytes);

console.log("Emberline: Chainfire copied to " + outputDir + " with dossier.json");
