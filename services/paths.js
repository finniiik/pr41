const fs = require('node:fs/promises');
const path = require('node:path');

function fileError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function resolveInside(directory, filename) {
  if (
    typeof filename !== 'string' ||
    filename.length === 0 ||
    filename.includes('\0') ||
    filename !== path.basename(filename)
  ) {
    throw fileError(400, 'Некорректное имя файла');
  }

  const root = path.resolve(directory);
  const fullPath = path.resolve(root, filename);

  if (path.dirname(fullPath) !== root) {
    throw fileError(400, 'Выход за пределы разрешённой папки запрещён');
  }

  return fullPath;
}

async function getRegularFile(directory, filename) {
  const fullPath = resolveInside(directory, filename);
  let stats;

  try {
    stats = await fs.stat(fullPath);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
      throw fileError(404, `Файл не найден: ${filename}`);
    }

    throw error;
  }

  if (!stats.isFile()) {
    throw fileError(404, `Файл не найден: ${filename}`);
  }

  return { fullPath, stats };
}

module.exports = { getRegularFile, resolveInside };
