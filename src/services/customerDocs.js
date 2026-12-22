import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../firebase';
import { compressComplianceFile } from '../utils/compressImage';

export async function uploadCustomerComplianceDoc({ companyId, customerId, docType, file }) {
  const processedFile = await compressComplianceFile(file);
  if (!processedFile) throw new Error('Invalid file selected');

  const ext = processedFile.type === 'application/pdf' ? 'pdf' : 'jpg';
  const path = `companies/${companyId}/customers/${customerId}/${docType}.${ext}`;
  const storageRef = ref(storage, path);

  await uploadBytes(storageRef, processedFile, {
    contentType: processedFile.type || 'image/jpeg',
  });

  const url = await getDownloadURL(storageRef);
  return { path, url, docType, updatedAt: new Date().toISOString() };
}

export async function deleteCustomerComplianceDoc(storagePath) {
  if (!storagePath) return;
  await deleteObject(ref(storage, storagePath));
}
