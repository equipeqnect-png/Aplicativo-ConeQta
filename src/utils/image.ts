export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  maxDataUrlLength?: number;
}

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Não foi possível ler o arquivo de imagem.'));
      }
    };
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo de imagem.'));
    reader.readAsDataURL(file);
  });

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Formato de imagem inválido ou não suportado.'));
    img.src = src;
  });

/**
 * Redimensiona e comprime uma foto enviada pelo dispositivo usando Canvas
 * para evitar estourar o limite de armazenamento local (~5MB) e acelerar
 * o envio ao banco de dados.
 */
export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<string> {
  const {
    maxWidth = 960,
    maxHeight = 960,
    quality = 0.78,
    maxDataUrlLength = 350_000,
  } = options;

  const rawDataUrl = await readFileAsDataUrl(file);

  // Imagens já pequenas (< 120KB) não precisam de recompressão pesada
  if (rawDataUrl.length <= 120_000) {
    return rawDataUrl;
  }

  try {
    const img = await loadImage(rawDataUrl);
    let { width, height } = img;
    if (!width || !height) return rawDataUrl;

    const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
    const targetWidth = Math.max(1, Math.round(width * ratio));
    const targetHeight = Math.max(1, Math.round(height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    let currentQuality = quality;
    let compressed = canvas.toDataURL('image/jpeg', currentQuality);

    // Garante que a imagem fique compacta mesmo para fotos de alta resolução
    while (compressed.length > maxDataUrlLength && currentQuality > 0.42) {
      currentQuality -= 0.12;
      compressed = canvas.toDataURL('image/jpeg', currentQuality);
    }

    return compressed.length < rawDataUrl.length ? compressed : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}
