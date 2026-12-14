const fs = require('node:fs/promises');
const path = require('node:path');

async function listFiles(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const stats = await fs.stat(path.join(directory, entry.name));
        return { name: entry.name, size: stats.size };
      })
  );

  return files.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

module.exports = { listFiles };
