const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const { finished, pipeline } = require('node:stream/promises');
const { performance } = require('node:perf_hooks');

const MINIMUM_FILE_SIZE = 50 * 1024 * 1024;
const tmpDirectory = path.join(__dirname, 'tmp');
const sourcePath = path.join(tmpDirectory, 'big.log');
const bufferOutput = path.join(tmpDirectory, 'big-buffer.gz');
const streamOutput = path.join(tmpDirectory, 'big-stream.gz');

function memoryMb() {
  return process.memoryUsage().rss / 1024 / 1024;
}

async function createBigLog(targetSize = MINIMUM_FILE_SIZE) {
  await fsp.mkdir(tmpDirectory, { recursive: true });
  const output = fs.createWriteStream(sourcePath);
  let written = 0;
  let lineNumber = 0;

  while (written < targetSize) {
    const line = `${new Date().toISOString()} INFO request=${lineNumber} message=Потоковая генерация тестового журнала\n`;
    written += Buffer.byteLength(line);

    if (!output.write(line)) {
      await once(output, 'drain');
    }

    lineNumber += 1;
  }

  output.end();
  await finished(output);
  return written;
}

async function measure(label, operation) {
  const before = memoryMb();
  let peak = before;
  const startedAt = performance.now();
  const timer = setInterval(() => {
    peak = Math.max(peak, memoryMb());
  }, 5);

  try {
    await operation();
  } finally {
    clearInterval(timer);
  }

  const result = {
    Метод: label,
    'Время, мс': Math.round(performance.now() - startedAt),
    'RSS до, МБ': before.toFixed(2),
    'RSS после, МБ': memoryMb().toFixed(2),
    'Пик RSS, МБ': peak.toFixed(2)
  };

  console.table(result);
  return result;
}

async function compressWithBuffer() {
  const input = await fsp.readFile(sourcePath);
  const compressed = zlib.gzipSync(input);
  await fsp.writeFile(bufferOutput, compressed);
}

async function compressWithStream() {
  await pipeline(
    fs.createReadStream(sourcePath),
    zlib.createGzip(),
    fs.createWriteStream(streamOutput)
  );
}

function runIsolated(method) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [__filename, method], { stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Замер ${method} завершился с кодом ${code}`));
      }
    });
  });
}

async function runSingle(method) {
  if (method === 'buffer') {
    await measure('Буферизация', compressWithBuffer);
    return;
  }

  if (method === 'stream') {
    await measure('Поток pipeline', compressWithStream);
    return;
  }

  throw new Error(`Неизвестный метод: ${method}`);
}

async function runBenchmark() {
  const generatedSize = await createBigLog();
  console.log(`Создан файл big.log: ${(generatedSize / 1024 / 1024).toFixed(2)} МБ`);

  await runIsolated('buffer');
  await runIsolated('stream');

  const sizes = await Promise.all([
    fsp.stat(bufferOutput),
    fsp.stat(streamOutput)
  ]);

  if (sizes[0].size !== sizes[1].size) {
    throw new Error('Размеры архивов не совпадают');
  }

  console.log(`Оба архива созданы, размер: ${sizes[0].size} байт`);
}

if (require.main === module) {
  const method = process.argv[2];
  const task = method ? runSingle(method) : runBenchmark();

  task.catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  MINIMUM_FILE_SIZE,
  compressWithBuffer,
  compressWithStream,
  createBigLog,
  runBenchmark
};
