import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
  DEFAULT_PROVIDERS,
  EstadoCargaType,
  GasType,
  OperationType,
  PropietarioType,
  UbicacionType,
  type BottleFormInput,
  type BottleRecord,
  type DispatchInput,
  type ImportRowCandidate,
} from '../types';
import { db, handleFirestoreError } from './firebase';

const BOTTLES_COLLECTION = 'bottles';
const SETTINGS_COLLECTION = 'settings';
const ADMINS_COLLECTION = 'admins';
const MAX_BOTTLES_QUERY = 500;

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateDaysOnSite(fechaIngresoObra: string): number {
  if (!BLUEPRINT_PATTERNS.fechaIngresoObra.test(fechaIngresoObra)) return 0;
  const [y, m, d] = fechaIngresoObra.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - start.getTime();
  return Math.max(0, Math.floor(diffMs / 86400000));
}

export function formatIsoDateDisplay(isoDate: string): string {
  if (!isoDate || !BLUEPRINT_PATTERNS.fechaIngresoObra.test(isoDate)) return '—';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function formatTimestampDisplay(ts: Timestamp | null | undefined): string {
  if (!ts) return '—';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(String(ts));
    if (Number.isNaN(date.getTime())) return '—';
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${d}/${m}/${y} ${hh}:${mm}`;
  } catch {
    return '—';
  }
}

function clampString(value: string, maxLen: number, uppercase = false): string {
  const cleaned = value.trim().replace(/\s+/g, ' ');
  const normalized = uppercase ? cleaned.toUpperCase() : cleaned;
  return normalized.slice(0, maxLen);
}

export function buildValidDocId(prefix = 'bot'): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 18);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

export function sanitizeNumBot(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\-_./ ]/g, '')
    .slice(0, BLUEPRINT_LIMITS.numBot);
}

export function checkIsAdminRecord(uid: string): Promise<boolean> {
  const path = `${ADMINS_COLLECTION}/${uid}`;
  return getDoc(doc(db, ADMINS_COLLECTION, uid))
    .then((snap) => snap.exists() && snap.data()?.active === true)
    .catch((err) => {
      if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
        return false;
      }
      console.warn('No se pudo verificar rol administrador en', path, err);
      return false;
    });
}

export function subscribeBottles(
  uid: string,
  isAdmin: boolean,
  onData: (bottles: BottleRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, BOTTLES_COLLECTION), limit(MAX_BOTTLES_QUERY))
    : query(
        collection(db, BOTTLES_COLLECTION),
        where('ownerId', '==', uid),
        limit(MAX_BOTTLES_QUERY),
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const records: BottleRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          item: typeof data.item === 'number' ? data.item : 0,
          grIngresoProveedor: String(data.grIngresoProveedor ?? ''),
          fechaIngresoObra: String(data.fechaIngresoObra ?? getTodayIsoDate()),
          grIngresoObra: String(data.grIngresoObra ?? ''),
          centroCosto: String(data.centroCosto ?? ''),
          pedido: String(data.pedido ?? ''),
          descripcionGas: data.descripcionGas as GasType,
          numBot: String(data.numBot ?? ''),
          propietario: data.propietario as PropietarioType,
          condicionProveedor: String(data.condicionProveedor ?? 'SEPCON'),
          estadoCarga: data.estadoCarga as EstadoCargaType,
          ubicacion: data.ubicacion as UbicacionType,
          grSalidaMalvinas: String(data.grSalidaMalvinas ?? ''),
          fechaDespacho: (data.fechaDespacho as Timestamp | null) ?? null,
          observaciones: String(data.observaciones ?? ''),
          ownerId: String(data.ownerId ?? ''),
          createdAt: (data.createdAt as Timestamp | null) ?? null,
          updatedAt: (data.updatedAt as Timestamp | null) ?? null,
        };
      });
      records.sort((a, b) => a.item - b.item);
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, BOTTLES_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function getNextItemNumber(bottles: BottleRecord[]): number {
  if (bottles.length === 0) return 1;
  return bottles.reduce((max, b) => (b.item > max ? b.item : max), 0) + 1;
}

export async function createBottlesInMalvinas(
  ownerId: string,
  entries: BottleFormInput[],
  startItemNumber: number,
): Promise<number> {
  if (entries.length === 0) return 0;

  const chunkSize = 400;
  let createdCount = 0;

  for (let i = 0; i < entries.length; i += chunkSize) {
    const chunk = entries.slice(i, i + chunkSize);
    const batch = writeBatch(db);

    chunk.forEach((entry, idx) => {
      const id = buildValidDocId('bot');
      const ref = doc(db, BOTTLES_COLLECTION, id);
      const fecha = BLUEPRINT_PATTERNS.fechaIngresoObra.test(entry.fechaIngresoObra)
        ? entry.fechaIngresoObra
        : getTodayIsoDate();
      const numBot = sanitizeNumBot(entry.numBot);
      const provider =
        clampString(entry.condicionProveedor, BLUEPRINT_LIMITS.condicionProveedor, true) ||
        'SEPCON';

      batch.set(ref, {
        item: startItemNumber + createdCount + idx,
        grIngresoProveedor: clampString(
          entry.grIngresoProveedor,
          BLUEPRINT_LIMITS.grIngresoProveedor,
          true,
        ),
        fechaIngresoObra: fecha,
        grIngresoObra: clampString(entry.grIngresoObra, BLUEPRINT_LIMITS.grIngresoObra, true),
        centroCosto: clampString(entry.centroCosto, BLUEPRINT_LIMITS.centroCosto, true),
        pedido: clampString(entry.pedido, BLUEPRINT_LIMITS.pedido, true),
        descripcionGas: entry.descripcionGas,
        numBot,
        propietario: entry.propietario,
        condicionProveedor: provider,
        estadoCarga: entry.estadoCarga,
        ubicacion: UbicacionType.MALVINAS,
        grSalidaMalvinas: '',
        fechaDespacho: null,
        observaciones: clampString(entry.observaciones, BLUEPRINT_LIMITS.observaciones),
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
      createdCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, BOTTLES_COLLECTION);
    }
  }

  return createdCount;
}

export async function importBottlesFromExcelRows(
  ownerId: string,
  rows: ImportRowCandidate[],
  startItemNumber: number,
): Promise<number> {
  if (rows.length === 0) return 0;

  const chunkSize = 400;
  let importedCount = 0;

  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const batch = writeBatch(db);

    chunk.forEach((row, idx) => {
      const id = buildValidDocId('imp');
      const ref = doc(db, BOTTLES_COLLECTION, id);
      const isDispatched =
        (row.ubicacion === UbicacionType.LIMA || row.ubicacion === UbicacionType.PUCALLPA) &&
        row.grSalidaMalvinas.trim().length > 0;
      const finalUbicacion = isDispatched ? row.ubicacion : UbicacionType.MALVINAS;
      const finalGrSalida = isDispatched
        ? clampString(row.grSalidaMalvinas, BLUEPRINT_LIMITS.grSalidaMalvinas, true)
        : '';

      batch.set(ref, {
        item: startItemNumber + importedCount + idx,
        grIngresoProveedor: clampString(
          row.grIngresoProveedor,
          BLUEPRINT_LIMITS.grIngresoProveedor,
          true,
        ),
        fechaIngresoObra: row.fechaIngresoObra,
        grIngresoObra: clampString(row.grIngresoObra, BLUEPRINT_LIMITS.grIngresoObra, true),
        centroCosto: clampString(row.centroCosto, BLUEPRINT_LIMITS.centroCosto, true),
        pedido: clampString(row.pedido, BLUEPRINT_LIMITS.pedido, true),
        descripcionGas: row.descripcionGas,
        numBot: sanitizeNumBot(row.numBot),
        propietario: row.propietario,
        condicionProveedor:
          clampString(row.condicionProveedor, BLUEPRINT_LIMITS.condicionProveedor, true) ||
          'SEPCON',
        estadoCarga: row.estadoCarga,
        ubicacion: finalUbicacion,
        grSalidaMalvinas: finalGrSalida,
        fechaDespacho: isDispatched ? serverTimestamp() : null,
        observaciones: clampString(row.observaciones, BLUEPRINT_LIMITS.observaciones),
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
      importedCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, BOTTLES_COLLECTION);
    }
  }

  return importedCount;
}

export async function dispatchBottles(
  bottles: BottleRecord[],
  payload: DispatchInput,
): Promise<void> {
  if (bottles.length === 0) return;

  const grSalida = clampString(
    payload.grSalidaMalvinas,
    BLUEPRINT_LIMITS.grSalidaMalvinas,
    true,
  );
  if (!grSalida) {
    throw new Error('Debes indicar la Guía de Remisión de Salida (GR Salida).');
  }

  const chunkSize = 400;
  for (let i = 0; i < bottles.length; i += chunkSize) {
    const chunk = bottles.slice(i, i + chunkSize);
    const batch = writeBatch(db);

    chunk.forEach((bottle) => {
      const ref = doc(db, BOTTLES_COLLECTION, bottle.id);
      const nextObs =
        payload.observaciones !== undefined && payload.observaciones.trim().length > 0
          ? clampString(payload.observaciones, BLUEPRINT_LIMITS.observaciones)
          : bottle.observaciones;

      batch.update(ref, {
        ubicacion: payload.destino,
        grSalidaMalvinas: grSalida,
        estadoCarga: payload.estadoCarga,
        fechaDespacho: serverTimestamp(),
        observaciones: nextObs,
        updatedAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, BOTTLES_COLLECTION);
    }
  }
}

export async function returnBottleToMalvinas(
  bottle: BottleRecord,
  estadoCarga: EstadoCargaType,
): Promise<void> {
  const path = `${BOTTLES_COLLECTION}/${bottle.id}`;
  try {
    await updateDoc(doc(db, BOTTLES_COLLECTION, bottle.id), {
      ubicacion: UbicacionType.MALVINAS,
      grSalidaMalvinas: '',
      estadoCarga,
      fechaDespacho: null,
      observaciones: clampString(bottle.observaciones, BLUEPRINT_LIMITS.observaciones),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBottleDetails(
  bottle: BottleRecord,
  updates: Partial<BottleFormInput> & { grSalidaMalvinas?: string },
): Promise<void> {
  const path = `${BOTTLES_COLLECTION}/${bottle.id}`;
  const isDispatched =
    bottle.ubicacion === UbicacionType.LIMA || bottle.ubicacion === UbicacionType.PUCALLPA;
  const nextGrSalida =
    updates.grSalidaMalvinas !== undefined
      ? clampString(updates.grSalidaMalvinas, BLUEPRINT_LIMITS.grSalidaMalvinas, true)
      : bottle.grSalidaMalvinas;

  const finalGrSalida = isDispatched && !nextGrSalida ? bottle.grSalidaMalvinas : nextGrSalida;

  try {
    await updateDoc(doc(db, BOTTLES_COLLECTION, bottle.id), {
      grIngresoProveedor: clampString(
        updates.grIngresoProveedor ?? bottle.grIngresoProveedor,
        BLUEPRINT_LIMITS.grIngresoProveedor,
        true,
      ),
      fechaIngresoObra:
        updates.fechaIngresoObra && BLUEPRINT_PATTERNS.fechaIngresoObra.test(updates.fechaIngresoObra)
          ? updates.fechaIngresoObra
          : bottle.fechaIngresoObra,
      grIngresoObra: clampString(
        updates.grIngresoObra ?? bottle.grIngresoObra,
        BLUEPRINT_LIMITS.grIngresoObra,
        true,
      ),
      centroCosto: clampString(
        updates.centroCosto ?? bottle.centroCosto,
        BLUEPRINT_LIMITS.centroCosto,
        true,
      ),
      pedido: clampString(updates.pedido ?? bottle.pedido, BLUEPRINT_LIMITS.pedido, true),
      descripcionGas: updates.descripcionGas ?? bottle.descripcionGas,
      numBot: sanitizeNumBot(updates.numBot ?? bottle.numBot) || bottle.numBot,
      propietario: updates.propietario ?? bottle.propietario,
      condicionProveedor:
        clampString(
          updates.condicionProveedor ?? bottle.condicionProveedor,
          BLUEPRINT_LIMITS.condicionProveedor,
          true,
        ) || bottle.condicionProveedor,
      estadoCarga: updates.estadoCarga ?? bottle.estadoCarga,
      grSalidaMalvinas: isDispatched ? finalGrSalida : '',
      observaciones: clampString(
        updates.observaciones ?? bottle.observaciones,
        BLUEPRINT_LIMITS.observaciones,
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeBottle(bottleId: string): Promise<void> {
  const path = `${BOTTLES_COLLECTION}/${bottleId}`;
  try {
    await deleteDoc(doc(db, BOTTLES_COLLECTION, bottleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCustomProviders(uid: string): Promise<string[]> {
  const path = `${SETTINGS_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, SETTINGS_COLLECTION, uid));
    if (!snap.exists()) return [];
    const list = snap.data()?.customProviders;
    if (!Array.isArray(list)) return [];
    return list
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, BLUEPRINT_LIMITS.customProvidersMax);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCustomProvider(
  uid: string,
  existingProviders: string[],
  rawProvider: string,
): Promise<string[]> {
  const clean = clampString(rawProvider, BLUEPRINT_LIMITS.condicionProveedor, true);
  if (!clean) return existingProviders;
  if (DEFAULT_PROVIDERS.includes(clean) || existingProviders.includes(clean)) {
    return existingProviders;
  }

  const next = [...existingProviders, clean].slice(0, BLUEPRINT_LIMITS.customProvidersMax);
  const path = `${SETTINGS_COLLECTION}/${uid}`;
  const ref = doc(db, SETTINGS_COLLECTION, uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        customProviders: next,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        customProviders: next,
        updatedAt: serverTimestamp(),
      });
    }
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function buildSampleWarehouseEntries(): ImportRowCandidate[] {
  const daysAgo = (days: number): string => {
    const dt = new Date();
    dt.setDate(dt.getDate() - days);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  return [
    {
      rowNumber: 1,
      grIngresoProveedor: 'T001-004821',
      fechaIngresoObra: daysAgo(12),
      grIngresoObra: 'GR-MLV-0102',
      centroCosto: '4000',
      pedido: 'OC-2026-0814',
      descripcionGas: GasType.ARGON,
      numBot: 'KC12UU6',
      propietario: PropietarioType.ALQUILADO,
      condicionProveedor: 'AIR PRODUCTS',
      estadoCarga: EstadoCargaType.LLENO,
      ubicacion: UbicacionType.MALVINAS,
      grSalidaMalvinas: '',
      observaciones: 'Ingreso regular frente mecánico',
    },
    {
      rowNumber: 2,
      grIngresoProveedor: 'T001-004821',
      fechaIngresoObra: daysAgo(18),
      grIngresoObra: 'GR-MLV-0102',
      centroCosto: '4000.03',
      pedido: 'OC-2026-0814',
      descripcionGas: GasType.OXIGENO,
      numBot: 'JW15TQZ',
      propietario: PropietarioType.ALQUILADO,
      condicionProveedor: 'LINDE',
      estadoCarga: EstadoCargaType.LLENO,
      ubicacion: UbicacionType.MALVINAS,
      grSalidaMalvinas: '',
      observaciones: 'Oxígeno industrial corte',
    },
    {
      rowNumber: 3,
      grIngresoProveedor: 'T002-009110',
      fechaIngresoObra: daysAgo(34),
      grIngresoObra: 'GR-MLV-0095',
      centroCosto: '4000.04',
      pedido: 'OC-2026-0790',
      descripcionGas: GasType.NITROGENO,
      numBot: 'NT88PL4',
      propietario: PropietarioType.PRESTADO,
      condicionProveedor: 'AID',
      estadoCarga: EstadoCargaType.VACIO,
      ubicacion: UbicacionType.MALVINAS,
      grSalidaMalvinas: '',
      observaciones: 'Pendiente devolución a proveedor',
    },
    {
      rowNumber: 4,
      grIngresoProveedor: 'T003-001204',
      fechaIngresoObra: daysAgo(9),
      grIngresoObra: 'GR-MLV-0118',
      centroCosto: '4000',
      pedido: 'OC-2026-0833',
      descripcionGas: GasType.ACETILENO,
      numBot: 'AC44MX2',
      propietario: PropietarioType.SEPCON,
      condicionProveedor: 'SEPCON',
      estadoCarga: EstadoCargaType.LLENO,
      ubicacion: UbicacionType.MALVINAS,
      grSalidaMalvinas: '',
      observaciones: 'Botella propia de reserva',
    },
    {
      rowNumber: 5,
      grIngresoProveedor: 'T001-004650',
      fechaIngresoObra: daysAgo(45),
      grIngresoObra: 'GR-MLV-0081',
      centroCosto: '4000.03',
      pedido: 'OC-2026-0745',
      descripcionGas: GasType.ARGON,
      numBot: 'AR71VB9',
      propietario: PropietarioType.ALQUILADO,
      condicionProveedor: 'AIR PRODUCTS',
      estadoCarga: EstadoCargaType.VACIO,
      ubicacion: UbicacionType.LIMA,
      grSalidaMalvinas: 'GR-SAL-0512',
      observaciones: 'Enviado vacío para recarga Lima',
    },
    {
      rowNumber: 6,
      grIngresoProveedor: 'T002-008944',
      fechaIngresoObra: daysAgo(27),
      grIngresoObra: 'GR-MLV-0088',
      centroCosto: '4000.04',
      pedido: 'OC-2026-0771',
      descripcionGas: GasType.OXIGENO,
      numBot: 'OX39RK1',
      propietario: PropietarioType.PRESTADO,
      condicionProveedor: 'LINDE',
      estadoCarga: EstadoCargaType.VACIO,
      ubicacion: UbicacionType.LIMA,
      grSalidaMalvinas: 'GR-SAL-0519',
      observaciones: 'Devolución programada',
    },
    {
      rowNumber: 7,
      grIngresoProveedor: 'T001-004789',
      fechaIngresoObra: daysAgo(21),
      grIngresoObra: 'GR-MLV-0099',
      centroCosto: '4000',
      pedido: 'OC-2026-0802',
      descripcionGas: GasType.NITROGENO,
      numBot: 'NT52HG7',
      propietario: PropietarioType.SEPCON,
      condicionProveedor: 'SEPCON',
      estadoCarga: EstadoCargaType.LLENO,
      ubicacion: UbicacionType.PUCALLPA,
      grSalidaMalvinas: 'GR-SAL-0524',
      observaciones: 'Transferencia a base Pucallpa',
    },
    {
      rowNumber: 8,
      grIngresoProveedor: 'T002-009020',
      fechaIngresoObra: daysAgo(63),
      grIngresoObra: 'GR-MLV-0067',
      centroCosto: '4000.03',
      pedido: 'OC-2026-0710',
      descripcionGas: GasType.ACETILENO,
      numBot: 'AC19TR5',
      propietario: PropietarioType.ALQUILADO,
      condicionProveedor: 'AID',
      estadoCarga: EstadoCargaType.VACIO,
      ubicacion: UbicacionType.PUCALLPA,
      grSalidaMalvinas: 'GR-SAL-0501',
      observaciones: 'Retorno operativo Pucallpa',
    },
  ];
}
