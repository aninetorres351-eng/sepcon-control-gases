import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  ADJUNTO_LIMITS,
  OperationType,
  type AdjuntoFileType,
  type BottleAdjuntoRecord,
} from '../types';
import { buildValidDocId, sanitizeNumBot } from './bottleService';
import { db, handleFirestoreError } from './firebase';

const BOTTLES_COLLECTION = 'bottles';
const ADJUNTOS_SUBCOLLECTION = 'adjuntos';
const CHUNKS_SUBCOLLECTION = 'chunks';

export interface CompressedImageResult {
  dataUrl: string;
  sizeBytes: number;
  originalBytes: number;
  width: number;
  height: number;
  quality: number;
}

export interface PdfValidationResult {
  dataUrl: string;
  sizeBytes: number;
  nombreArchivo: string;
}

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = (raw ?? '').trim().slice(0, ADJUNTO_LIMITS.documentoUrl);
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`.slice(0, ADJUNTO_LIMITS.documentoUrl);
}

export function isValidExternalUrl(raw: string): boolean {
  if (!raw) return false;
  return /^https?:\/\/.+\..+/i.test(raw) && raw.length <= ADJUNTO_LIMITS.documentoUrl;
}

/**
 * Redimensiona y comprime imágenes en el navegador antes de subir:
 * - Máximo 1000 px de ancho (manteniendo proporción; alto acotado si es muy vertical)
 * - Formato JPEG al 65% de calidad inicial
 * - Reduce progresivamente calidad/resolución solo si aún supera 120 KB reales
 */
export async function compressGuideImage(file: File): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG, WEBP o foto de cámara).');
  }

  const readerDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo de imagen.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('El formato de imagen no es compatible.'));
    el.src = readerDataUrl;
  });

  const maxInitialWidth = ADJUNTO_LIMITS.maxImageWidth;
  let targetWidth = img.width;
  let targetHeight = img.height;

  if (targetWidth > maxInitialWidth) {
    targetHeight = Math.round((targetHeight * maxInitialWidth) / targetWidth);
    targetWidth = maxInitialWidth;
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no pudo inicializar el compresor de imágenes.');

  const attempts: { scale: number; quality: number }[] = [
    { scale: 1.0, quality: ADJUNTO_LIMITS.defaultImageQuality }, // 1000px @ 65%
    { scale: 1.0, quality: 0.55 },
    { scale: 0.85, quality: 0.55 },
    { scale: 0.72, quality: 0.48 },
    { scale: 0.6, quality: 0.42 },
  ];

  for (const attempt of attempts) {
    const w = Math.max(1, Math.round(targetWidth * attempt.scale));
    const h = Math.max(1, Math.round(targetHeight * attempt.scale));
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const out = canvas.toDataURL('image/jpeg', attempt.quality);
    const bytes = estimateDataUrlBytes(out);
    if (bytes <= ADJUNTO_LIMITS.maxImageBytes && out.length <= 170000) {
      return {
        dataUrl: out,
        sizeBytes: bytes,
        originalBytes: file.size,
        width: w,
        height: h,
        quality: Math.round(attempt.quality * 100),
      };
    }
  }

  throw new Error(
    `La imagen es demasiado compleja para comprimirse bajo 120 KB (original: ${formatFileSize(file.size)}). Toma una foto más nítida con menos fondo o pega un enlace de Google Drive.`,
  );
}

/**
 * Valida estrictamente que un PDF directo pese máximo 800 KB antes de codificarlo.
 */
export async function validateAndReadPdfFile(file: File): Promise<PdfValidationResult> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    throw new Error('Selecciona un archivo PDF válido (.pdf).');
  }

  if (file.size > ADJUNTO_LIMITS.maxPdfBytes) {
    throw new Error(
      `Este PDF pesa ${formatFileSize(file.size)} y supera el límite máximo de 800 KB. Comprímelo antes de subirlo o pega un enlace de Google Drive / OneDrive para ahorrar espacio en la base de datos.`,
    );
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('No se pudo leer el archivo PDF.'));
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo PDF.'));
    reader.readAsDataURL(file);
  });

  return {
    dataUrl,
    sizeBytes: file.size,
    nombreArchivo: file.name.trim().slice(0, ADJUNTO_LIMITS.nombreArchivo) || 'guia_remision.pdf',
  };
}

/**
 * Convierte un data URL base64 a Blob URL para previsualizar o descargar PDFs grandes sin bloquear el DOM.
 */
export function dataUrlToBlobUrl(dataUrl: string, mimeType = 'application/pdf'): string {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

/**
 * Descarga bajo demanda los adjuntos de UNA botella específica (0 lecturas en la tabla principal).
 */
export async function fetchBottleAdjuntos(bottleId: string): Promise<BottleAdjuntoRecord[]> {
  const colPath = `${BOTTLES_COLLECTION}/${bottleId}/${ADJUNTOS_SUBCOLLECTION}`;
  try {
    const q = query(
      collection(db, BOTTLES_COLLECTION, bottleId, ADJUNTOS_SUBCOLLECTION),
      limit(30),
    );
    const snap = await getDocs(q);
    const list: BottleAdjuntoRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        bottleId: String(data.bottleId ?? bottleId),
        numBot: String(data.numBot ?? ''),
        tipoArchivo: (data.tipoArchivo as AdjuntoFileType) ?? 'URL',
        nombreArchivo: String(data.nombreArchivo ?? ''),
        mimeType: String(data.mimeType ?? ''),
        sizeBytes: typeof data.sizeBytes === 'number' ? data.sizeBytes : 0,
        grNumero: String(data.grNumero ?? ''),
        documentoUrl: String(data.documentoUrl ?? ''),
        contenidoBase64: String(data.contenidoBase64 ?? ''),
        chunkCount: typeof data.chunkCount === 'number' ? data.chunkCount : 0,
        observaciones: String(data.observaciones ?? ''),
        ownerId: String(data.ownerId ?? ''),
        createdAt: (data.createdAt as Timestamp | null) ?? null,
      };
    });

    list.sort((a, b) => {
      const ta = a.createdAt ? a.createdAt.toMillis() : 0;
      const tb = b.createdAt ? b.createdAt.toMillis() : 0;
      return tb - ta;
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

/**
 * Reconstruye el data URL completo de un adjunto PDF guardado en fragmentos (520–800 KB).
 */
export async function resolveAdjuntoDataUrl(adjunto: BottleAdjuntoRecord): Promise<string> {
  if (adjunto.contenidoBase64) {
    return adjunto.contenidoBase64;
  }
  if (adjunto.chunkCount <= 0) {
    return '';
  }

  const chunksPath = `${BOTTLES_COLLECTION}/${adjunto.bottleId}/${ADJUNTOS_SUBCOLLECTION}/${adjunto.id}/${CHUNKS_SUBCOLLECTION}`;
  try {
    const snap = await getDocs(
      collection(
        db,
        BOTTLES_COLLECTION,
        adjunto.bottleId,
        ADJUNTOS_SUBCOLLECTION,
        adjunto.id,
        CHUNKS_SUBCOLLECTION,
      ),
    );
    const parts = snap.docs
      .map((d) => ({
        index: Number(d.data().index ?? 0),
        data: String(d.data().data ?? ''),
      }))
      .sort((a, b) => a.index - b.index);

    return parts.map((p) => p.data).join('');
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, chunksPath);
  }
}

export interface SaveAdjuntoInput {
  bottleId: string;
  numBot: string;
  tipoArchivo: AdjuntoFileType;
  nombreArchivo: string;
  mimeType: string;
  sizeBytes: number;
  grNumero: string;
  documentoUrl?: string;
  dataUrl?: string;
  observaciones?: string;
}

export async function saveBottleAdjunto(
  ownerId: string,
  input: SaveAdjuntoInput,
): Promise<string> {
  const adjuntoId = buildValidDocId('adj');
  const docPath = `${BOTTLES_COLLECTION}/${input.bottleId}/${ADJUNTOS_SUBCOLLECTION}/${adjuntoId}`;

  const cleanGr = (input.grNumero ?? '').trim().toUpperCase().slice(0, ADJUNTO_LIMITS.grNumero);
  const cleanObs = (input.observaciones ?? '').trim().slice(0, ADJUNTO_LIMITS.observaciones);
  const cleanName = (input.nombreArchivo ?? '').trim().slice(0, ADJUNTO_LIMITS.nombreArchivo);
  const cleanNumBot = sanitizeNumBot(input.numBot) || input.numBot.slice(0, 50);

  let documentoUrl = '';
  let inlineBase64 = '';
  let chunks: string[] = [];

  if (input.tipoArchivo === 'URL') {
    const sanitized = sanitizeExternalUrl(input.documentoUrl ?? '');
    if (!isValidExternalUrl(sanitized)) {
      throw new Error('Ingresa un enlace válido (ejemplo: https://drive.google.com/...).');
    }
    documentoUrl = sanitized;
  } else if (input.tipoArchivo === 'IMAGE') {
    if (!input.dataUrl) {
      throw new Error('Selecciona o toma una foto antes de guardar.');
    }
    if (input.sizeBytes > ADJUNTO_LIMITS.maxImageBytes || input.dataUrl.length > 170000) {
      throw new Error('La imagen comprimida supera el límite de 120 KB.');
    }
    inlineBase64 = input.dataUrl;
  } else if (input.tipoArchivo === 'PDF') {
    if (!input.dataUrl) {
      throw new Error('Selecciona un archivo PDF antes de guardar.');
    }
    if (input.sizeBytes > ADJUNTO_LIMITS.maxPdfBytes) {
      throw new Error(
        'El PDF supera el tamaño máximo permitido de 800 KB. Comprímelo o usa un enlace de Drive.',
      );
    }
    if (input.dataUrl.length <= ADJUNTO_LIMITS.inlinePdfBase64Max) {
      inlineBase64 = input.dataUrl;
    } else {
      for (let i = 0; i < input.dataUrl.length; i += ADJUNTO_LIMITS.chunkBase64Size) {
        chunks.push(input.dataUrl.slice(i, i + ADJUNTO_LIMITS.chunkBase64Size));
      }
    }
  }

  try {
    const adjRef = doc(
      db,
      BOTTLES_COLLECTION,
      input.bottleId,
      ADJUNTOS_SUBCOLLECTION,
      adjuntoId,
    );

    if (chunks.length === 0) {
      await setDoc(adjRef, {
        bottleId: input.bottleId,
        numBot: cleanNumBot,
        tipoArchivo: input.tipoArchivo,
        nombreArchivo: cleanName,
        mimeType: input.mimeType.slice(0, 80),
        sizeBytes: Math.max(0, Math.round(input.sizeBytes)),
        grNumero: cleanGr,
        documentoUrl,
        contenidoBase64: inlineBase64,
        chunkCount: 0,
        observaciones: cleanObs,
        ownerId,
        createdAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.set(adjRef, {
        bottleId: input.bottleId,
        numBot: cleanNumBot,
        tipoArchivo: input.tipoArchivo,
        nombreArchivo: cleanName,
        mimeType: input.mimeType.slice(0, 80),
        sizeBytes: Math.max(0, Math.round(input.sizeBytes)),
        grNumero: cleanGr,
        documentoUrl: '',
        contenidoBase64: '',
        chunkCount: chunks.length,
        observaciones: cleanObs,
        ownerId,
        createdAt: serverTimestamp(),
      });

      chunks.forEach((chunkData, idx) => {
        const chunkRef = doc(
          db,
          BOTTLES_COLLECTION,
          input.bottleId,
          ADJUNTOS_SUBCOLLECTION,
          adjuntoId,
          CHUNKS_SUBCOLLECTION,
          `p_${idx}`,
        );
        batch.set(chunkRef, {
          index: idx,
          data: chunkData,
          ownerId,
          createdAt: serverTimestamp(),
        });
      });

      await batch.commit();
    }

    return adjuntoId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docPath);
  }
}

export async function deleteBottleAdjunto(adjunto: BottleAdjuntoRecord): Promise<void> {
  const docPath = `${BOTTLES_COLLECTION}/${adjunto.bottleId}/${ADJUNTOS_SUBCOLLECTION}/${adjunto.id}`;
  try {
    if (adjunto.chunkCount > 0) {
      const snap = await getDocs(
        collection(
          db,
          BOTTLES_COLLECTION,
          adjunto.bottleId,
          ADJUNTOS_SUBCOLLECTION,
          adjunto.id,
          CHUNKS_SUBCOLLECTION,
        ),
      );
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(
        doc(db, BOTTLES_COLLECTION, adjunto.bottleId, ADJUNTOS_SUBCOLLECTION, adjunto.id),
      );
      await batch.commit();
      return;
    }

    await deleteDoc(
      doc(db, BOTTLES_COLLECTION, adjunto.bottleId, ADJUNTOS_SUBCOLLECTION, adjunto.id),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}
