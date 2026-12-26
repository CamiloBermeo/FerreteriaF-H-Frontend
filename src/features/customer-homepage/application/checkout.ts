export const PROOF_MAX_BYTES = 3 * 1024 * 1024;
export const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export interface PaymentProof {
  mimeType: string;
  dataBase64: string;
}

export function detectImageType(base64: string): string | null {
  let head: string;
  try {
    head = atob(base64.slice(0, 16));
  } catch {
    return null;
  }
  if (head.startsWith('\xFF\xD8\xFF')) return 'image/jpeg';
  if (head.startsWith('\x89PNG\r\n\x1A\n')) return 'image/png';
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** Valida tamaño, tipo declarado y firma binaria. El servidor vuelve a validarlo. */
export function readProof(file: File): Promise<PaymentProof> {
  const invalidType = 'El archivo debe ser una foto JPG, PNG o WEBP.';
  if (!(PROOF_TYPES as readonly string[]).includes(file.type)) return Promise.reject(new Error(invalidType));
  if (file.size > PROOF_MAX_BYTES) return Promise.reject(new Error('La foto supera el máximo de 3 MB.'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No fue posible leer el archivo.'));
    reader.onload = () => {
      const dataBase64 = String(reader.result).split(',')[1] ?? '';
      const mimeType = detectImageType(dataBase64);
      if (!mimeType) reject(new Error(invalidType));
      else resolve({ mimeType, dataBase64 });
    };
    reader.readAsDataURL(file);
  });
}
