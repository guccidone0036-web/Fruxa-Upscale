const imageInput = document.getElementById('imageInput');
const fileNameDisplay = document.getElementById('fileName');
const resolutionSelect = document.getElementById('resolutionSelect');
const sharpenSelect = document.getElementById('sharpenSelect');
const upscaleBtn = document.getElementById('upscaleBtn');
const btnText = document.getElementById('btnText');
const statusBox = document.getElementById('statusBox');
const statusText = document.getElementById('statusText');
const previewContainer = document.getElementById('previewContainer');
const previewImg = document.getElementById('previewImg');
const downloadBtn = document.getElementById('downloadBtn');
const downloadText = document.getElementById('downloadText');
const resetBtn = document.getElementById('resetBtn');
const canvas = document.getElementById('processCanvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

let loadedImage = null;
let originalFileName = 'upscaled_image';
let finalBlobUrl = null;

// Update button labels when resolution changes
resolutionSelect.addEventListener('change', () => {
  const label = resolutionSelect.value === '7680' ? '8K' : resolutionSelect.value === '3840' ? '4K' : '2K';
  btnText.textContent = `Upscale to ${label} HD Now`;
  downloadText.textContent = `Download ${label} PNG Image`;
});

// Handle Image Selection
imageInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  fileNameDisplay.textContent = file.name;
  originalFileName = file.name.replace(/\.[^/.]+$/, "");
  statusBox.classList.add('hidden');
  previewContainer.classList.add('hidden');

  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      loadedImage = img;
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
});

// Apply Convolution Sharpen Filter
function applySharpen(context, width, height, intensity) {
  if (intensity === 'none') return;

  const imgData = context.getImageData(0, 0, width, height);
  const data = imgData.data;
  const copy = new Uint8ClampedArray(data);

  // Sharpening strength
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

// Upscale Process
upscaleBtn.addEventListener('click', () => {
  if (!loadedImage) {
    alert('Please choose an image file first!');
    return;
  }

  upscaleBtn.disabled = true;
  btnText.textContent = 'Processing Ultra-HD...';

  // Use setTimeout to let UI update before heavy canvas work
  setTimeout(() => {
    try {
      const targetWidth = parseInt(resolutionSelect.value, 10);
      const aspectRatio = loadedImage.height / loadedImage.width;
      const targetHeight = Math.round(targetWidth * aspectRatio);

      canvas.width = targetWidth;
      canvas.height = targetHeight;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(loadedImage, 0, 0, targetWidth, targetHeight);

      // Apply Detail Boost / Sharpening
      applySharpen(ctx, targetWidth, targetHeight, sharpenSelect.value);

      // Create Lightweight Preview for Screen
      const previewCanvas = document.createElement('canvas');
      const pWidth = 800;
      const pHeight = Math.round(pWidth * aspectRatio);
      previewCanvas.width = pWidth;
      previewCanvas.height = pHeight;
      previewCanvas.getContext('2d').drawImage(canvas, 0, 0, pWidth, pHeight);
      previewImg.src = previewCanvas.toDataURL('image/jpeg', 0.9);

      // Generate Full-Res PNG Blob for Download
      canvas.toBlob((blob) => {
        if (finalBlobUrl) URL.revokeObjectURL(finalBlobUrl);
        finalBlobUrl = URL.createObjectURL(blob);

        const resTag = targetWidth === 7680 ? '8K Ultra-HD' : targetWidth === 3840 ? '4K Ultra-HD' : '2K QHD';
        statusText.textContent = `Ready! Upscaled to ${targetWidth}×${targetHeight} (${resTag})`;
        statusBox.classList.remove('hidden');
        previewContainer.classList.remove('hidden');

        upscaleBtn.disabled = false;
        const label = targetWidth === 7680 ? '8K' : targetWidth === 3840 ? '4K' : '2K';
        btnText.textContent = `Upscale to ${label} HD Now`;
      }, 'image/png');

    } catch (err) {
      alert('Device memory limit reached for 8K. Try 4K resolution on mobile.');
      upscaleBtn.disabled = false;
      btnText.textContent = 'Upscale to 8K HD Now';
    }
  }, 80);
});

// Download Handler
downloadBtn.addEventListener('click', () => {
  if (!finalBlobUrl) return;
  const link = document.createElement('a');
  const tag = resolutionSelect.value === '7680' ? '8K' : resolutionSelect.value === '3840' ? '4K' : '2K';
  link.download = `${originalFileName}_${tag}_UltraHD.png`;
  link.href = finalBlobUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
});

// Reset Handler
resetBtn.addEventListener('click', () => {
  imageInput.value = '';
  fileNameDisplay.textContent = 'No file chosen';
  loadedImage = null;
  statusBox.classList.add('hidden');
  previewContainer.classList.add('hidden');
  if (finalBlobUrl) {
    URL.revokeObjectURL(finalBlobUrl);
    finalBlobUrl = null;
  }
});
