const imageInput = document.getElementById('imageInput');
const fileNameDisplay = document.getElementById('fileName');
const resolutionSelect = document.getElementById('resolutionSelect');
const sharpenSelect = document.getElementById('sharpenSelect');
const upscaleBtn = document.getElementById('upscaleBtn');
const btnText = document.getElementById('btnText');
const progressWrap = document.getElementById('progressWrap');
const progressLabel = document.getElementById('progressLabel');
const progressPercent = document.getElementById('progressPercent');
const progressFill = document.getElementById('progressFill');
const statusBox = document.getElementById('statusBox');
const statusText = document.getElementById('statusText');
const previewContainer = document.getElementById('previewContainer');
const thumbStrip = document.getElementById('thumbStrip');
const beforeImg = document.getElementById('beforeImg');
const afterImg = document.getElementById('afterImg');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const downloadAllText = document.getElementById('downloadAllText');
const downloadSingleBtn = document.getElementById('downloadSingleBtn');
const downloadSingleText = document.getElementById('downloadSingleText');
const resetBtn = document.getElementById('resetBtn');
const canvas = document.getElementById('processCanvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

// Zoom & Slider Elements
const compareViewport = document.getElementById('compareViewport');
const zoomStage = document.getElementById('zoomStage');
const sliderLine = document.getElementById('sliderLine');
const zoomInBtn = document.getElementById('zoomInBtn');
const zoomOutBtn = document.getElementById('zoomOutBtn');
const zoomResetBtn = document.getElementById('zoomResetBtn');
const zoomLevelText = document.getElementById('zoomLevelText');

let selectedFiles = [];
let processedItems = [];
let activeIndex = 0;

// Zoom & Pan State
let scale = 1;
let panX = 0;
let panY = 0;
let isPanning = false;
let isSliding = false;
let startX = 0;
let startY = 0;
let sliderPercent = 50;

function updateTransform() {
  zoomStage.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
  zoomLevelText.textContent = `Zoom: ${Math.round(scale * 100)}%`;
  updateClipPath();
}

function updateClipPath() {
  const rect = compareViewport.getBoundingClientRect();
  if (!rect.width) return;
  const sliderPx = (sliderPercent / 100) * rect.width;
  const stageLeft = (rect.width - rect.width * scale) / 2 + panX;
  const relX = (sliderPx - stageLeft) / scale;
  const clampedPercent = Math.max(0, Math.min(100, (relX / rect.width) * 100));
  beforeImg.style.clipPath = `inset(0 ${100 - clampedPercent}% 0 0)`;
}

function resetZoomAndSlider() {
  scale = 1;
  panX = 0;
  panY = 0;
  sliderPercent = 50;
  sliderLine.style.left = '50%';
  updateTransform();
}

zoomInBtn.addEventListener('click', () => {
  scale = Math.min(6, scale + 0.5);
  updateTransform();
});

zoomOutBtn.addEventListener('click', () => {
  scale = Math.max(1, scale - 0.5);
  if (scale === 1) { panX = 0; panY = 0; }
  updateTransform();
});

zoomResetBtn.addEventListener('click', resetZoomAndSlider);

// Slider Dragging
sliderLine.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  isSliding = true;
  sliderLine.setPointerCapture(e.pointerId);
});

sliderLine.addEventListener('pointermove', (e) => {
  if (!isSliding) return;
  const rect = compareViewport.getBoundingClientRect();
  const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
  sliderPercent = (x / rect.width) * 100;
  sliderLine.style.left = `${sliderPercent}%`;
  updateClipPath();
});

sliderLine.addEventListener('pointerup', () => { isSliding = false; });

// Viewport Panning
compareViewport.addEventListener('pointerdown', (e) => {
  if (scale <= 1) return;
  isPanning = true;
  startX = e.clientX - panX;
  startY = e.clientY - panY;
  compareViewport.setPointerCapture(e.pointerId);
});

compareViewport.addEventListener('pointermove', (e) => {
  if (!isPanning) return;
  panX = e.clientX - startX;
  panY = e.clientY - startY;
  updateTransform();
});

compareViewport.addEventListener('pointerup', () => { isPanning = false; });

compareViewport.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.3 : -0.3;
  scale = Math.max(1, Math.min(6, scale + delta));
  if (scale === 1) { panX = 0; panY = 0; }
  updateTransform();
}, { passive: false });

// Update labels when resolution changes
resolutionSelect.addEventListener('change', () => {
  const label = resolutionSelect.value === '7680' ? '8K' : resolutionSelect.value === '3840' ? '4K' : '2K';
  btnText.textContent = selectedFiles.length > 1
    ? `Upscale All (${selectedFiles.length}) to ${label} HD`
    : `Upscale to ${label} HD Now`;
  document.querySelector('.badge-after').textContent = `${label} Upscaled`;
});

// Handle Multiple Files Selection
imageInput.addEventListener('change', (e) => {
  selectedFiles = Array.from(e.target.files);
  if (selectedFiles.length === 0) return;

  processedItems = [];
  statusBox.classList.add('hidden');
  previewContainer.classList.add('hidden');
  progressWrap.classList.add('hidden');

  const label = resolutionSelect.value === '7680' ? '8K' : resolutionSelect.value === '3840' ? '4K' : '2K';

  if (selectedFiles.length === 1) {
    fileNameDisplay.textContent = selectedFiles[0].name;
    btnText.textContent = `Upscale to ${label} HD Now`;
  } else {
    fileNameDisplay.textContent = `${selectedFiles.length} images selected`;
    btnText.textContent = `Upscale All (${selectedFiles.length}) to ${label} HD`;
  }
});

// Apply Sharpen Filter
function applySharpen(context, width, height, intensity) {
  if (intensity === 'none') return;

  const imgData = context.getImageData(0, 0, width, height);
  const data = imgData.data;
  const copy = new Uint8ClampedArray(data);
  const mix = intensity === 'high' ? 0.45 : 0.22;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c] * 5;
        const neighbors =
          copy[((y - 1) * width + x) * 4 + c] +
          copy[((y + 1) * width + x) * 4 + c] +
          copy[(y * width + (x - 1)) * 4 + c] +
          copy[(y * width + (x + 1)) * 4 + c];

        const sharpened = center - neighbors;
        data[idx + c] = copy[idx + c] * (1 - mix) + sharpened * mix;
      }
    }
  }
  context.putImageData(imgData, 0, 0);
}
// Helper: Process a single File into Promise
function processSingleFile(file, targetWidth, sharpenMode, tag) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const originalUrl = event.target.result;
      const img = new Image();
      img.onload = () => {
        try {
          const aspectRatio = img.height / img.width;
          const targetHeight = Math.round(targetWidth * aspectRatio);

          canvas.width = targetWidth;
          canvas.height = targetHeight;

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

          applySharpen(ctx, targetWidth, targetHeight, sharpenMode);

          // Generate 1600px Preview for Slider
          const previewCanvas = document.createElement('canvas');
          const pWidth = Math.min(1600, targetWidth);
          const pHeight = Math.round(pWidth * aspectRatio);
          previewCanvas.width = pWidth;
          previewCanvas.height = pHeight;
          previewCanvas.getContext('2d').drawImage(canvas, 0, 0, pWidth, pHeight);
          const previewUrl = previewCanvas.toDataURL('image/jpeg', 0.92);

          const baseName = file.name.replace(/\.[^/.]+$/, "");
          const outputName = `${baseName}_${tag}_UltraHD.png`;

          canvas.toBlob((blob) => {
            canvas.width = 1;
            canvas.height = 1;
            resolve({
              name: outputName,
              originalUrl,
              previewUrl,
              blob
            });
          }, 'image/png');
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = reject;
      img.src = originalUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Display Selected Thumbnail in Compare Viewport
function showPreviewAtIndex(index) {
  activeIndex = index;
  const item = processedItems[index];
  if (!item) return;

  beforeImg.src = item.originalUrl;
  afterImg.src = item.previewUrl;
  resetZoomAndSlider();

  const thumbs = thumbStrip.querySelectorAll('.thumb-item');
  thumbs.forEach((el, i) => {
    el.classList.toggle('active', i === index);
  });

  downloadSingleText.textContent = `Download This Image (${item.name})`;
}

// Render Thumbnail Strip
function renderThumbnails() {
  thumbStrip.innerHTML = '';
  if (processedItems.length <= 1) {
    thumbStrip.classList.add('hidden');
    downloadSingleBtn.classList.add('hidden');
    return;
  }

  thumbStrip.classList.remove('hidden');
  downloadSingleBtn.classList.remove('hidden');

  processedItems.forEach((item, index) => {
    const div = document.createElement('div');
    div.className = `thumb-item ${index === 0 ? 'active' : ''}`;
    const img = document.createElement('img');
    img.src = item.previewUrl;
    div.appendChild(img);
    div.addEventListener('click', () => showPreviewAtIndex(index));
    thumbStrip.appendChild(div);
  });
}

// Batch Upscale Execution
upscaleBtn.addEventListener('click', async () => {
  if (selectedFiles.length === 0) {
    alert('Please choose one or more image files first!');
    return;
  }

  upscaleBtn.disabled = true;
  statusBox.classList.add('hidden');
  previewContainer.classList.add('hidden');
  progressWrap.classList.remove('hidden');

  processedItems = [];
  const targetWidth = parseInt(resolutionSelect.value, 10);
  const sharpenMode = sharpenSelect.value;
  const tag = targetWidth === 7680 ? '8K' : targetWidth === 3840 ? '4K' : '2K';

  try {
    for (let i = 0; i < selectedFiles.length; i++) {
      const pct = Math.round((i / selectedFiles.length) * 100);
      progressLabel.textContent = `Upscaling ${i + 1} of ${selectedFiles.length}: ${selectedFiles[i].name}`;
      progressPercent.textContent = `${pct}%`;
      progressFill.style.width = `${pct}%`;

      await new Promise(r => setTimeout(r, 60));

      const result = await processSingleFile(selectedFiles[i], targetWidth, sharpenMode, tag);
      processedItems.push(result);
    }

    progressFill.style.width = '100%';
    progressPercent.textContent = '100%';

    setTimeout(() => {
      progressWrap.classList.add('hidden');
      statusBox.classList.remove('hidden');
      previewContainer.classList.remove('hidden');

      if (processedItems.length === 1) {
        statusText.textContent = `Ready! Upscaled to ${tag} Ultra-HD`;
        downloadAllText.textContent = `Download ${tag} PNG Image`;
      } else {
        statusText.textContent = `Ready! ${processedItems.length} Images Upscaled to ${tag} Ultra-HD`;
        downloadAllText.textContent = `Download All ${processedItems.length} Images (ZIP)`;
      }

      renderThumbnails();
      showPreviewAtIndex(0);
    }, 200);

  } catch (err) {
    alert('Memory limit reached on mobile for 8K batch. Try 4K resolution or fewer images at once.');
    progressWrap.classList.add('hidden');
  } finally {
    upscaleBtn.disabled = false;
    btnText.textContent = selectedFiles.length > 1
      ? `Upscale All (${selectedFiles.length}) to ${tag} HD`
      : `Upscale to ${tag} HD Now`;
  }
});

// Download All (Single PNG if 1 file, ZIP Bundle if multiple files)
downloadAllBtn.addEventListener('click', async () => {
  if (processedItems.length === 0) return;

  if (processedItems.length === 1) {
    const item = processedItems[0];
    const url = URL.createObjectURL(item.blob);
    const link = document.createElement('a');
    link.download = item.name;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return;
  }

  downloadAllBtn.disabled = true;
  const origText = downloadAllText.textContent;
  downloadAllText.textContent = 'Packing ZIP file... Please wait';

  try {
    const zip = new JSZip();
    processedItems.forEach((item) => {
      zip.file(item.name, item.blob);
    });

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const tag = resolutionSelect.value === '7680' ? '8K' : resolutionSelect.value === '3840' ? '4K' : '2K';
    const url = URL.createObjectURL(zipBlob);
    const link = document.createElement('a');
    link.download = `Fruxa_${tag}_Upscaled_Batch.zip`;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) {
    alert('Error creating ZIP. Please download images individually below.');
  } finally {
    downloadAllBtn.disabled = false;
    downloadAllText.textContent = origText;
  }
});

// Download Currently Selected Single Image
downloadSingleBtn.addEventListener('click', () => {
  const item = processedItems[activeIndex];
  if (!item) return;
  const url = URL.createObjectURL(item.blob);
  const link = document.createElement('a');
  link.download = item.name;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
});

// Reset Handler
resetBtn.addEventListener('click', () => {
  imageInput.value = '';
  selectedFiles = [];
  processedItems = [];
  fileNameDisplay.textContent = 'No files chosen';
  statusBox.classList.add('hidden');
  previewContainer.classList.add('hidden');
  progressWrap.classList.add('hidden');
  resetZoomAndSlider();
});
// Built-in Zero-Dependency ZIP Creator (Replaces External CDN)
class JSZip {
  constructor() { this.files = []; }
  file(name, blob) { this.files.push({ name, blob }); }
  async generateAsync() {
    const encoder = new TextEncoder();
    const parts = [];
    const centralDir = [];
    let offset = 0;

    for (const f of this.files) {
      const nameBytes = encoder.encode(f.name);
      const data = new Uint8Array(await f.blob.arrayBuffer());
      const crc = this.crc32(data);

      const header = new Uint8Array(30 + nameBytes.length);
      const view = new DataView(header.buffer);
      view.setUint32(0, 0x04034b50, true);
      view.setUint16(4, 20, true);
      view.setUint32(14, crc, true);
      view.setUint32(18, data.length, true);
      view.setUint32(22, data.length, true);
      view.setUint16(26, nameBytes.length, true);
      header.set(nameBytes, 30);

      parts.push(header, data);

      const cdir = new Uint8Array(46 + nameBytes.length);
      const cview = new DataView(cdir.buffer);
      cview.setUint32(0, 0x02014b50, true);
      cview.setUint16(4, 20, true);
      cview.setUint16(6, 20, true);
      cview.setUint32(16, crc, true);
      cview.setUint32(20, data.length, true);
      cview.setUint32(24, data.length, true);
      cview.setUint16(28, nameBytes.length, true);
      cview.setUint32(42, offset, true);
      cdir.set(nameBytes, 46);

      centralDir.push(cdir);
      offset += header.length + data.length;
    }

    const cdirSize = centralDir.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const eview = new DataView(eocd.buffer);
    eview.setUint32(0, 0x06054b50, true);
    eview.setUint16(8, this.files.length, true);
    eview.setUint16(10, this.files.length, true);
    eview.setUint32(12, cdirSize, true);
    eview.setUint32(16, offset, true);

    return new Blob([...parts, ...centralDir, eocd], { type: 'application/zip' });
  }
  crc32(buf) {
    let crc = -1;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ -1) >>> 0;
  }
}
