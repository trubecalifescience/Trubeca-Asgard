import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../firebase';
import { compressImage } from '../utils/compressImage';

export const DOC_TYPES = [
  { key: 'gst', label: 'GST Certificate', short: 'GST' },
  { key: 'dl', label: 'Drug License (DL)', short: 'DL' },
  { key: 'fssai', label: 'FSSAI License', short: 'FSSAI' },
  { key: 'pan', label: 'PAN Card', short: 'PAN' },
  { key: 'aadhaar', label: 'Aadhaar Card', short: 'Aadhaar' },
];

export async function uploadCustomerDoc(companyId, customerId, docType, file) {
  const processed = await compressImage(file);
  const safeName = `${docType}_${Date.now()}_${processed.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  // Matches storage.rules: /companies/{companyId}/customers/{customerId}/{fileName}
  const path = `companies/${companyId}/customers/${customerId}/${safeName}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, processed, { contentType: processed.type || 'application/octet-stream' });
  const url = await getDownloadURL(storageRef);
  return {
    url,
    path,
    name: processed.name,
    type: processed.type,
    uploadedAt: new Date().toISOString(),
  };
}

export async function deleteCustomerDoc(path) {
  if (!path) return;
  try {
    await deleteObject(ref(storage, path));
  } catch {
    // Ignore if already removed
  }
}
