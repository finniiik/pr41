const mediaList = document.querySelector('#media-list');
const fileList = document.querySelector('#file-list');
const player = document.querySelector('#player');
const summary = document.querySelector('#selection-summary');
const submitButton = document.querySelector('button[type="submit"]');

function formatSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} КБ`;
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

function showError(container, message) {
  const paragraph = document.createElement('p');
  paragraph.className = 'empty';
  paragraph.textContent = message;
  container.replaceChildren(paragraph);
}

function selectMedia(file, button) {
  document.querySelectorAll('.media-button').forEach((item) => {
    item.classList.toggle('selected', item === button);
  });

  const extension = file.name.split('.').pop().toLowerCase();
  const element = document.createElement(extension === 'mp3' ? 'audio' : 'video');
  element.controls = true;
  element.preload = 'metadata';
  element.src = `/api/stream/${encodeURIComponent(file.name)}`;
  element.setAttribute('aria-label', file.name);
  player.replaceChildren(element);
}

async function loadMedia() {
  try {
    const response = await fetch('/api/media');
    if (!response.ok) {
      throw new Error('Не удалось загрузить список медиа');
    }

    const files = await response.json();
    mediaList.replaceChildren();

    for (const file of files) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'media-button';
      button.textContent = `${file.name} · ${formatSize(file.size)}`;
      button.addEventListener('click', () => selectMedia(file, button));
      mediaList.append(button);
    }

    if (files.length === 0) {
      showError(mediaList, 'Добавьте MP3, MP4 или WebM в папку media.');
    }
  } catch (error) {
    showError(mediaList, error.message);
  }
}

function updateSelection() {
  const count = fileList.querySelectorAll('input:checked').length;
  summary.textContent = count === 0 ? 'Выберите один или несколько файлов' : `Выбрано файлов: ${count}`;
  submitButton.disabled = count === 0;
}

async function loadFiles() {
  try {
    const response = await fetch('/api/files');
    if (!response.ok) {
      throw new Error('Не удалось загрузить список файлов');
    }

    const files = await response.json();
    fileList.replaceChildren();

    for (const file of files) {
      const label = document.createElement('label');
      label.className = 'file-option';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.name = 'files';
      checkbox.value = file.name;
      checkbox.addEventListener('change', updateSelection);

      const name = document.createElement('span');
      name.className = 'file-name';
      name.textContent = file.name;

      const size = document.createElement('span');
      size.className = 'file-size';
      size.textContent = formatSize(file.size);

      label.append(checkbox, name, size);
      fileList.append(label);
    }
  } catch (error) {
    showError(fileList, error.message);
  }

  updateSelection();
}

loadMedia();
loadFiles();
