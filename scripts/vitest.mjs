// Starts Vitest from a working directory with an uppercase drive letter.
// On Windows, a lowercase drive (e.g. the VS Code terminal's `c:\`) makes
// Vitest load two copies of itself and every suite fails with
// "failed to find the current suite". No-op on macOS/Linux.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const cwd = process.cwd();
const normalized = cwd.replace(/^[a-z]:/, (drive) => drive.toUpperCase());
if (normalized !== cwd) process.chdir(normalized);

await import(pathToFileURL(join(normalized, 'node_modules', 'vitest', 'vitest.mjs')).href);
