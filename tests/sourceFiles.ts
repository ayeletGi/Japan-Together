import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Every file under a folder, for tests that read the source itself. */
export const filesIn = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
