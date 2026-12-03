import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Remove old files from a directory. This covers files left behind after a
 * server restart, when the in-memory upload index no longer knows about them.
 */
export async function sweepDirectory(directory, ttlMs, now = Date.now()) {
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch {
    return 0;
  }

  let removed = 0;
  await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const filePath = path.join(directory, entry.name);
        try {
          const stats = await fs.stat(filePath);
          if (now - stats.mtimeMs >= ttlMs) {
            await fs.rm(filePath, { force: true });
            removed += 1;
          }
        } catch {
          // A file may disappear while we sweep; that is fine.
        }
      })
  );

  return removed;
}
