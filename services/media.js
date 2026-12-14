const fs = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { getRegularFile } = require('./paths');

const CHUNK_SIZE = 1024 * 1024;
const MIME_TYPES = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg'
};

function parseRange(header, fileSize) {
  const match = /^bytes=(\d+)-(\d*)$/.exec(header);

  if (!match) {
    return null;
  }

  const start = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : start + CHUNK_SIZE - 1;
  const end = Math.min(requestedEnd, fileSize - 1);

  if (!Number.isSafeInteger(start) || start >= fileSize || start > end) {
    return null;
  }

  return { start, end };
}

async function streamMedia(req, res, next, mediaDirectory) {
  try {
    const { fullPath, stats } = await getRegularFile(mediaDirectory, req.params.filename);
    const contentType = MIME_TYPES[path.extname(fullPath).toLowerCase()] || 'application/octet-stream';
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', contentType);

    if (!range) {
      res.writeHead(200, { 'Content-Length': stats.size });
      await pipeline(fs.createReadStream(fullPath), res);
      return;
    }

    const bounds = parseRange(range, stats.size);

    if (!bounds) {
      res.status(416).set('Content-Range', `bytes */${stats.size}`).end();
      return;
    }

    const { start, end } = bounds;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stats.size}`,
      'Content-Length': end - start + 1
    });

    await pipeline(fs.createReadStream(fullPath, { start, end }), res);
  } catch (error) {
    if (res.headersSent || res.destroyed) {
      if (!res.destroyed) {
        res.destroy();
      }
      return;
    }

    next(error);
  }
}

module.exports = { CHUNK_SIZE, parseRange, streamMedia };
