import imageCompression from 'browser-image-compression';

export async function compressComplianceFile(file) {
  if (!file) return null;
  if (file.type === 'application/pdf') return file;
  if (!file.type.startsWith('image/')) return file;

  const options = {
    maxSizeMB: 0.2,
    maxWidthOrHeight: 1600,
    useWebWorker: true,
    fileType: 'image/jpeg',
  };

  try {
    return await imageCompression(file, options);
  } catch (err) {
    console.warn('Image compression failed, uploading original:', err);
    return file;
  }
}
