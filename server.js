const path = require('node:path');
const express = require('express');
const { listFiles } = require('./services/listFiles');
const { streamMedia } = require('./services/media');
const { sendArchive } = require('./services/archive');

const app = express();
const mediaDirectory = path.join(__dirname, 'media');
const filesDirectory = path.join(__dirname, 'files');

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/media', async (req, res, next) => {
  try {
    res.json(await listFiles(mediaDirectory));
  } catch (error) {
    next(error);
  }
});

app.get('/api/files', async (req, res, next) => {
  try {
    res.json(await listFiles(filesDirectory));
  } catch (error) {
    next(error);
  }
});

app.get('/api/stream/:filename', (req, res, next) => {
  streamMedia(req, res, next, mediaDirectory);
});

app.get('/api/archive', (req, res, next) => {
  sendArchive(req, res, next, filesDirectory);
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Маршрут не найден' });
});

app.use((error, req, res, next) => {
  const status = error.status || 500;

  if (status === 500) {
    console.error(error);
  }

  res.status(status).json({ error: status === 500 ? 'Внутренняя ошибка сервера' : error.message });
});

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`Сервер запущен: http://localhost:${port}`);
  });
}

module.exports = app;
