import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  BLUEPRINT_PATTERNS,
  EstadoCargaType,
  GAS_OPTIONS,
  GasType,
  MOVEMENT_LIMITS,
  MovementType,
  OperationType,
  PROPIETARIO_OPTIONS,
  PropietarioType,
  UBICACION_OPTIONS,
  UbicacionType,
  type BackupBottleItem,
  type BackupMovementItem,
  type BackupPayload,
  type BottleRecord,
  type MovementRecord,
} from '../types';
import { buildValidDocId, getTodayIsoDate, sanitizeNumBot } from './bottleService';
import { db, handleFirestoreError } from './firebase';

const MOVEMENTS_COLLECTION = 'movements';
const BOTTLES_COLLECTION = 'bottles';
const SETTINGS_COLLECTION = 'settings';
const MAX_MOVEMENTS_QUERY = 250;

function clamp(val: string, maxLen: number, upper = false): string {
  const clean = (val ?? '').toString().trim();
  const norm = upper ? clean.toUpperCase() : clean;
  return norm.slice(0, maxLen);
}

export function sanitizeHttpUrl(raw: string): string {
  const trimmed = (raw ?? '').trim().slice(0, MOVEMENT_LIMITS.documentoUrl);
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`.slice(0, MOVEMENT_LIMITS.documentoUrl);
}

export function isValidUrlOrEmpty(raw: string): boolean {
  if (!raw) return true;
  return /^https?:\/\/.+/i.test(raw) && raw.length <= MOVEMENT_LIMITS.documentoUrl;
}

export async function compressImageFileToDataUrl(file: File): Promise<string> {
  const readerDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('No se pudo leer la imagen.'));
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Formato de imagen no válido.'));
    el.src = readerDataUrl;
  });

  const maxDim = 760;
  let width = img.width;
  let height = img.height;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo procesar la imagen.');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Try progressive compression until safely under Firestore rules limit (140,000 chars)
  for (const quality of [0.72, 0.56, 0.42, 0.3]) {
    const out = canvas.toDataURL('image/jpeg', quality);
    if (out.length <= MOVEMENT_LIMITS.fotoData) {
      return out;
    }
  }

  throw new Error(
    'La imagen sigue siendo demasiado pesada. Intenta con una foto más pequeña o pega un enlace URL.',
  );
}

export function subscribeMovements(
  uid: string,
  isAdmin: boolean,
  onData: (movements: MovementRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, MOVEMENTS_COLLECTION), limit(MAX_MOVEMENTS_QUERY))
    : query(
        collection(db, MOVEMENTS_COLLECTION),
        where('ownerId', '==', uid),
        limit(MAX_MOVEMENTS_QUERY),
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const records: MovementRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          bottleId: String(data.bottleId ?? ''),
          numBot: String(data.numBot ?? ''),
          descripcionGas: (data.descripcionGas as GasType) ?? GasType.ARGON,
          tipo: (data.tipo as MovementType) ?? MovementType.INGRESO,
          ubicacionOrigen: String(data.ubicacionOrigen ?? ''),
          ubicacionDestino: (data.ubicacionDestino as UbicacionType) ?? UbicacionType.MALVINAS,
          estadoCarga: (data.estadoCarga as EstadoCargaType) ?? EstadoCargaType.LLENO,
          grNumero: String(data.grNumero ?? ''),
          documentoUrl: String(data.documentoUrl ?? ''),
          fotoData: String(data.fotoData ?? ''),
          observaciones: String(data.observaciones ?? ''),
          ownerId: String(data.ownerId ?? ''),
          createdAt: (data.createdAt as Timestamp | null) ?? null,
        };
      });

      records.sort((a, b) => {
        const ta = a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, MOVEMENTS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export interface CreateMovementInput {
  bottleId: string;
  numBot: string;
  descripcionGas: GasType;
  tipo: MovementType;
  ubicacionOrigen: string;
  ubicacionDestino: UbicacionType;
  estadoCarga: EstadoCargaType;
  grNumero: string;
  documentoUrl?: string;
  fotoData?: string;
  observaciones?: string;
}

export async function recordMovement(
  ownerId: string,
  input: CreateMovementInput,
): Promise<string> {
  const id = buildValidDocId('mov');
  const path = `${MOVEMENTS_COLLECTION}/${id}`;
  const cleanUrl = sanitizeHttpUrl(input.documentoUrl ?? '');
  const cleanFoto = (input.fotoData ?? '').trim();
  const validFoto =
    cleanFoto.length <= MOVEMENT_LIMITS.fotoData &&
    (cleanFoto === '' ||
      /^https?:\/\//i.test(cleanFoto) ||
      /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(cleanFoto))
      ? cleanFoto
      : '';

  try {
    await setDoc(doc(db, MOVEMENTS_COLLECTION, id), {
      bottleId: input.bottleId,
      numBot: sanitizeNumBot(input.numBot) || input.numBot.slice(0, 50),
      descripcionGas: input.descripcionGas,
      tipo: input.tipo,
      ubicacionOrigen: clamp(input.ubicacionOrigen, 20),
      ubicacionDestino: input.ubicacionDestino,
      estadoCarga: input.estadoCarga,
      grNumero: clamp(input.grNumero, MOVEMENT_LIMITS.grNumero, true),
      documentoUrl: isValidUrlOrEmpty(cleanUrl) ? cleanUrl : '',
      fotoData: validFoto,
      observaciones: clamp(input.observaciones ?? '', MOVEMENT_LIMITS.observaciones),
      ownerId,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateMovementAttachments(
  movementId: string,
  updates: {
    grNumero: string;
    documentoUrl: string;
    fotoData: string;
    observaciones: string;
  },
): Promise<void> {
  const path = `${MOVEMENTS_COLLECTION}/${movementId}`;
  const cleanUrl = sanitizeHttpUrl(updates.documentoUrl);
  const cleanFoto = updates.fotoData.trim();
  if (cleanFoto.length > MOVEMENT_LIMITS.fotoData) {
    throw new Error('La foto excede el tamaño permitido.');
  }

  try {
    await updateDoc(doc(db, MOVEMENTS_COLLECTION, movementId), {
      grNumero: clamp(updates.grNumero, MOVEMENT_LIMITS.grNumero, true),
      documentoUrl: isValidUrlOrEmpty(cleanUrl) ? cleanUrl : '',
      fotoData: cleanFoto,
      observaciones: clamp(updates.observaciones, MOVEMENT_LIMITS.observaciones),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function downloadJsonBackup(
  bottles: BottleRecord[],
  movements: MovementRecord[],
  customProviders: string[],
): void {
  const payload: BackupPayload = {
    app: 'SEPCON Control de Botellas de Gases',
    version: 1,
    exportedAt: new Date().toISOString(),
    customProviders,
    bottles: bottles.map((b) => ({
      item: b.item,
      grIngresoProveedor: b.grIngresoProveedor,
      fechaIngresoObra: b.fechaIngresoObra,
      grIngresoObra: b.grIngresoObra,
      centroCosto: b.centroCosto,
      pedido: b.pedido,
      descripcionGas: b.descripcionGas,
      numBot: b.numBot,
      propietario: b.propietario,
      condicionProveedor: b.condicionProveedor,
      estadoCarga: b.estadoCarga,
      ubicacion: b.ubicacion,
      grSalidaMalvinas: b.grSalidaMalvinas,
      observaciones: b.observaciones,
    })),
    movements: movements.map((m) => ({
      bottleId: m.bottleId,
      numBot: m.numBot,
      descripcionGas: m.descripcionGas,
      tipo: m.tipo,
      ubicacionOrigen: m.ubicacionOrigen,
      ubicacionDestino: m.ubicacionDestino,
      estadoCarga: m.estadoCarga,
      grNumero: m.grNumero,
      documentoUrl: m.documentoUrl,
      fotoData: m.fotoData,
      observaciones: m.observaciones,
    })),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SEPCON_Respaldo_Botellas_${getTodayIsoDate()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function parseJsonBackupFile(file: File): Promise<BackupPayload> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo seleccionado no es un JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Estructura de respaldo inválida.');
  }

  const obj = parsed as Partial<BackupPayload>;
  if (!Array.isArray(obj.bottles)) {
    throw new Error('El archivo de respaldo no contiene la lista de "bottles".');
  }

  const validBottles: BackupBottleItem[] = obj.bottles
    .filter((b): b is BackupBottleItem => !!b && typeof b === 'object' && !!b.numBot)
    .map((b, idx) => ({
      item: typeof b.item === 'number' && b.item >= 1 ? Math.floor(b.item) : idx + 1,
      grIngresoProveedor: clamp(b.grIngresoProveedor ?? '', BLUEPRINT_LIMITS.grIngresoProveedor, true),
      fechaIngresoObra:
        typeof b.fechaIngresoObra === 'string' &&
        BLUEPRINT_PATTERNS.fechaIngresoObra.test(b.fechaIngresoObra)
          ? b.fechaIngresoObra
          : getTodayIsoDate(),
      grIngresoObra: clamp(b.grIngresoObra ?? '', BLUEPRINT_LIMITS.grIngresoObra, true),
      centroCosto: clamp(b.centroCosto ?? '', BLUEPRINT_LIMITS.centroCosto, true),
      pedido: clamp(b.pedido ?? '', BLUEPRINT_LIMITS.pedido, true),
      descripcionGas: GAS_OPTIONS.includes(b.descripcionGas) ? b.descripcionGas : GasType.ARGON,
      numBot: sanitizeNumBot(b.numBot),
      propietario: PROPIETARIO_OPTIONS.includes(b.propietario)
        ? b.propietario
        : PropietarioType.ALQUILADO,
      condicionProveedor:
        clamp(b.condicionProveedor ?? 'SEPCON', BLUEPRINT_LIMITS.condicionProveedor, true) ||
        'SEPCON',
      estadoCarga:
        b.estadoCarga === EstadoCargaType.VACIO ? EstadoCargaType.VACIO : EstadoCargaType.LLENO,
      ubicacion: UBICACION_OPTIONS.includes(b.ubicacion) ? b.ubicacion : UbicacionType.MALVINAS,
      grSalidaMalvinas: clamp(b.grSalidaMalvinas ?? '', BLUEPRINT_LIMITS.grSalidaMalvinas, true),
      observaciones: clamp(b.observaciones ?? '', BLUEPRINT_LIMITS.observaciones),
    }))
    .filter((b) => b.numBot.length > 0);

  const validMovements: BackupMovementItem[] = Array.isArray(obj.movements)
    ? obj.movements
        .filter((m): m is BackupMovementItem => !!m && typeof m === 'object' && !!m.numBot)
        .map((m) => ({
          bottleId: typeof m.bottleId === 'string' ? m.bottleId : '',
          numBot: sanitizeNumBot(m.numBot),
          descripcionGas: GAS_OPTIONS.includes(m.descripcionGas) ? m.descripcionGas : GasType.ARGON,
          tipo: Object.values(MovementType).includes(m.tipo) ? m.tipo : MovementType.INGRESO,
          ubicacionOrigen: clamp(m.ubicacionOrigen ?? '', 20),
          ubicacionDestino: UBICACION_OPTIONS.includes(m.ubicacionDestino)
            ? m.ubicacionDestino
            : UbicacionType.MALVINAS,
          estadoCarga:
            m.estadoCarga === EstadoCargaType.VACIO ? EstadoCargaType.VACIO : EstadoCargaType.LLENO,
          grNumero: clamp(m.grNumero ?? '', MOVEMENT_LIMITS.grNumero, true),
          documentoUrl: isValidUrlOrEmpty(m.documentoUrl ?? '') ? (m.documentoUrl ?? '') : '',
          fotoData:
            typeof m.fotoData === 'string' && m.fotoData.length <= MOVEMENT_LIMITS.fotoData
              ? m.fotoData
              : '',
          observaciones: clamp(m.observaciones ?? '', MOVEMENT_LIMITS.observaciones),
        }))
        .filter((m) => m.numBot.length > 0)
    : [];

  const validProviders = Array.isArray(obj.customProviders)
    ? obj.customProviders
        .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        .map((p) => clamp(p, BLUEPRINT_LIMITS.condicionProveedor, true))
        .slice(0, BLUEPRINT_LIMITS.customProvidersMax)
    : [];

  return {
    app: typeof obj.app === 'string' ? obj.app : 'SEPCON Control de Botellas de Gases',
    version: typeof obj.version === 'number' ? obj.version : 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    customProviders: validProviders,
    bottles: validBottles,
    movements: validMovements,
  };
}

export async function restoreJsonBackup(
  ownerId: string,
  payload: BackupPayload,
  existingBottles: BottleRecord[],
  skipDuplicates: boolean,
): Promise<{ bottlesRestored: number; movementsRestored: number }> {
  const existingBySerial = new Map<string, string>();
  existingBottles.forEach((b) => existingBySerial.set(b.numBot.toUpperCase(), b.id));

  let nextItem = existingBottles.reduce((max, b) => (b.item > max ? b.item : max), 0) + 1;
  const serialToBottleId = new Map<string, string>(existingBySerial);

  const bottlesToWrite = skipDuplicates
    ? payload.bottles.filter((b) => !existingBySerial.has(b.numBot.toUpperCase()))
    : payload.bottles;

  let bottlesRestored = 0;
  const chunkSize = 350;

  for (let i = 0; i < bottlesToWrite.length; i += chunkSize) {
    const chunk = bottlesToWrite.slice(i, i + chunkSize);
    const batch = writeBatch(db);

    chunk.forEach((b) => {
      const id = buildValidDocId('rst');
      serialToBottleId.set(b.numBot.toUpperCase(), id);

      const isDispatched =
        (b.ubicacion === UbicacionType.LIMA || b.ubicacion === UbicacionType.PUCALLPA) &&
        b.grSalidaMalvinas.trim().length > 0;

      batch.set(doc(db, BOTTLES_COLLECTION, id), {
        item: nextItem,
        grIngresoProveedor: b.grIngresoProveedor,
        fechaIngresoObra: b.fechaIngresoObra,
        grIngresoObra: b.grIngresoObra,
        centroCosto: b.centroCosto,
        pedido: b.pedido,
        descripcionGas: b.descripcionGas,
        numBot: b.numBot,
        propietario: b.propietario,
        condicionProveedor: b.condicionProveedor,
        estadoCarga: b.estadoCarga,
        ubicacion: isDispatched ? b.ubicacion : UbicacionType.MALVINAS,
        grSalidaMalvinas: isDispatched ? b.grSalidaMalvinas : '',
        fechaDespacho: isDispatched ? serverTimestamp() : null,
        observaciones: b.observaciones,
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      nextItem += 1;
    });

    try {
      await batch.commit();
      bottlesRestored += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, BOTTLES_COLLECTION);
    }
  }

  let movementsRestored = 0;
  if (payload.movements.length > 0) {
    for (let i = 0; i < payload.movements.length; i += chunkSize) {
      const chunk = payload.movements.slice(i, i + chunkSize);
      const batch = writeBatch(db);

      chunk.forEach((m) => {
        const movId = buildValidDocId('mvr');
        const resolvedBottleId =
          serialToBottleId.get(m.numBot.toUpperCase()) ||
          (m.bottleId && BLUEPRINT_PATTERNS.id.test(m.bottleId) ? m.bottleId : 'respaldo');

        batch.set(doc(db, MOVEMENTS_COLLECTION, movId), {
          bottleId: resolvedBottleId,
          numBot: m.numBot,
          descripcionGas: m.descripcionGas,
          tipo: m.tipo,
          ubicacionOrigen: m.ubicacionOrigen,
          ubicacionDestino: m.ubicacionDestino,
          estadoCarga: m.estadoCarga,
          grNumero: m.grNumero,
          documentoUrl: m.documentoUrl,
          fotoData: m.fotoData,
          observaciones: m.observaciones,
          ownerId,
          createdAt: serverTimestamp(),
        });
      });

      try {
        await batch.commit();
        movementsRestored += chunk.length;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, MOVEMENTS_COLLECTION);
      }
    }
  }

  if (payload.customProviders.length > 0) {
    try {
      await setDoc(
        doc(db, SETTINGS_COLLECTION, ownerId),
        {
          ownerId,
          customProviders: payload.customProviders.slice(0, BLUEPRINT_LIMITS.customProvidersMax),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch {
      // Non-fatal if settings merge isn't needed
    }
  }

  return { bottlesRestored, movementsRestored };
}
