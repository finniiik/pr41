const { ZipArchive } = require('archiver');
const { getRegularFile } = require('./paths');

function selectedNames(value) {
  const names = Array.isArray(value) ? value : [value];
  return [...new Set(names.filter((name) => typeof name === 'string' && name.length > 0))];
}

function createManifest(files) {
  const lines = files.map(({ name, size }) => `${name} (${size} байт)`);
  return [`Дата сборки: ${new Date().toISOString()}`, '', 'Файлы:', ...lines, ''].join('\n');
}

async function sendArchive(req, res, next, filesDirectory) {
  try {
    const names = selectedNames(req.query.files);

    if (names.length === 0) {
      res.status(400).json({ error: 'Выберите хотя бы один файл' });
      return;
    }

    const files = await Promise.all(
      names.map(async (name) => {
        const { fullPath, stats } = await getRegularFile(filesDirectory, name);
        return { name, fullPath, size: stats.size };
      })
    );

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="bundle.zip"');

    const archive = new ZipArchive({ zlib: { level: 9 } });

    res.once('close', () => {
      if (!res.writableEnded) {
        archive.abort();
      }
    });

    archive.on('error', () => {
      if (!res.destroyed) {
        res.destroy();
      }
    });

    archive.pipe(res);

    for (const file of files) {
      archive.file(file.fullPath, { name: file.name });
    }

    archive.append(createManifest(files), { name: 'manifest.txt' });
    await archive.finalize();
  } catch (error) {
    if (res.headersSent) {
      if (!res.destroyed) {
        res.destroy();
      }
      return;
    }

    next(error);
  }
}

module.exports = { createManifest, selectedNames, sendArchive };
