import { existsSync } from "node:fs";
import { join, dirname } from "node:path";

/**
 * Recursively searches upwards from the starting directory to find the project root 
 * (defined by the presence of the .pi directory).
 */
export function findProjectRoot(startDir: string): string | null {
  let currentDir = startDir;
  while (true) {
    if (existsSync(join(currentDir, ".pi"))) {
      return currentDir;
    }
    const parentDir = dirname(currentDir);
    if (parentDir === currentDir) {
      // Reached the filesystem root
      break;
    }
    currentDir = parentDir;
  }
  return null;
}
