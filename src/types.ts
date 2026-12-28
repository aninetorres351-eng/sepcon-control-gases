import type { Timestamp } from 'firebase/firestore';

export enum GasType {
  ARGON = 'ARGON',
  NITROGENO = 'NITROGENO',
  ACETILENO = 'ACETILENO',
  OXIGENO = 'OXIGENO',
}

export enum PropietarioType {
  ALQUILADO = 'ALQUILADO',
  PRESTADO = 'PRESTADO',
  SEPCON = 'SEPCON',
}

export enum EstadoCargaType {
  LLENO = 'LLENO',
  VACIO = 'VACÍO',
}

export enum UbicacionType {
  MALVINAS = 'MALVINAS',
  LIMA = 'LIMA',
  PUCALLPA = 'PUCALLPA',
}

export enum FolderTab {
  MALVINAS = 'MALVINAS',
  LIMA = 'LIMA',
  PUCALLPA = 'PUCALLPA',
  CONSOLIDADO = 'CONSOLIDADO',
  GERENCIAL = 'GERENCIAL',
  USUARIOS = 'USUARIOS',
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export const GAS_OPTIONS: GasType[] = [
  GasType.ARGON,
  GasType.NITROGENO,
  GasType.ACETILENO,
  GasType.OXIGENO,
];

export const PROPIETARIO_OPTIONS: PropietarioType[] = [
  PropietarioType.ALQUILADO,
  PropietarioType.PRESTADO,
  PropietarioType.SEPCON,
];

export const ESTADO_OPTIONS: EstadoCargaType[] = [
  EstadoCargaType.LLENO,
  EstadoCargaType.VACIO,
];

export const UBICACION_OPTIONS: UbicacionType[] = [
  UbicacionType.MALVINAS,
  UbicacionType.LIMA,
  UbicacionType.PUCALLPA,
];

export const DEFAULT_PROVIDERS: string[] = [
  'AIR PRODUCTS',
  'LINDE',
  'AID',
  'SEPCON',
];

export const GAS_DISPLAY: Record<
  GasType,
  {
    label: string;
    formula: string;
    accent: string;
    softBg: string;
    cardClass: string;
    activeCardClass: string;
    textClass: string;
    formulaClass: string;
    subtextClass: string;
    dividerClass: string;
    badgeClass: string;
  }
> = {
  [GasType.ARGON]: {
    label: 'Argón',
    formula: 'Ar',
    accent: '#92400E',
    softBg: '#F5EFEA',
    cardClass: 'bg-amber-900/10 border-amber-800/40 border-t-4 border-t-amber-800 hover:border-amber-800/70',
    activeCardClass: 'bg-amber-900 border-amber-900 border-t-4 border-t-amber-950 text-white',
    textClass: 'text-amber-950',
    formulaClass: 'text-amber-900',
    subtextClass: 'text-amber-950/80',
    dividerClass: 'border-amber-800/25',
    badgeClass: 'bg-amber-900/10 text-amber-950 border border-amber-800/70',
  },
  [GasType.NITROGENO]: {
    label: 'Nitrógeno',
    formula: 'N₂',
    accent: '#EAB308',
    softBg: '#FEFCE8',
    cardClass: 'bg-yellow-50 border-yellow-500/50 border-t-4 border-t-yellow-500 hover:border-yellow-600',
    activeCardClass: 'bg-yellow-600 border-yellow-600 border-t-4 border-t-yellow-800 text-white',
    textClass: 'text-yellow-900',
    formulaClass: 'text-yellow-800',
    subtextClass: 'text-yellow-900/80',
    dividerClass: 'border-yellow-400/50',
    badgeClass: 'bg-yellow-50 text-yellow-900 border border-yellow-500',
  },
  [GasType.ACETILENO]: {
    label: 'Acetileno',
    formula: 'C₂H₂',
    accent: '#DC2626',
    softBg: '#FEF2F2',
    cardClass: 'bg-red-50 border-red-600/40 border-t-4 border-t-red-600 hover:border-red-600/70',
    activeCardClass: 'bg-red-700 border-red-700 border-t-4 border-t-red-950 text-white',
    textClass: 'text-red-900',
    formulaClass: 'text-red-700',
    subtextClass: 'text-red-900/80',
    dividerClass: 'border-red-200',
    badgeClass: 'bg-red-50 text-red-900 border border-red-600/70',
  },
  [GasType.OXIGENO]: {
    label: 'Oxígeno',
    formula: 'O₂',
    accent: '#059669',
    softBg: '#ECFDF5',
    cardClass: 'bg-emerald-50 border-emerald-600/40 border-t-4 border-t-emerald-600 hover:border-emerald-600/70',
    activeCardClass: 'bg-emerald-700 border-emerald-700 border-t-4 border-t-emerald-950 text-white',
    textClass: 'text-emerald-900',
    formulaClass: 'text-emerald-700',
    subtextClass: 'text-emerald-900/80',
    dividerClass: 'border-emerald-200',
    badgeClass: 'bg-emerald-50 text-emerald-900 border border-emerald-600/70',
  },
};

export const UBICACION_DISPLAY: Record<
  UbicacionType,
  { badgeClass: string; cardClass: string; titleClass: string; valueClass: string }
> = {
  [UbicacionType.MALVINAS]: {
    badgeClass: 'bg-sky-50 text-sky-900 border border-sky-600/70',
    cardClass: 'bg-sky-50 border border-sky-600/40 border-t-4 border-t-sky-600',
    titleClass: 'text-sky-900',
    valueClass: 'text-sky-950',
  },
  [UbicacionType.LIMA]: {
    badgeClass: 'bg-orange-50 text-orange-900 border border-orange-500/80',
    cardClass: 'bg-orange-50 border border-orange-500/40 border-t-4 border-t-orange-500',
    titleClass: 'text-orange-900',
    valueClass: 'text-orange-950',
  },
  [UbicacionType.PUCALLPA]: {
    badgeClass: 'bg-purple-50 text-purple-900 border border-purple-600/70',
    cardClass: 'bg-purple-50 border border-purple-600/40 border-t-4 border-t-purple-600',
    titleClass: 'text-purple-900',
    valueClass: 'text-purple-950',
  },
};

export const BLUEPRINT_LIMITS = {
  grIngresoProveedor: 60,
  fechaIngresoObra: 10,
  grIngresoObra: 60,
  centroCosto: 40,
  pedido: 60,
  numBot: 50,
  condicionProveedor: 60,
  grSalidaMalvinas: 60,
  observaciones: 300,
  customProvidersMax: 20,
} as const;

export const BLUEPRINT_PATTERNS = {
  fechaIngresoObra: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  numBot: /^[a-zA-Z0-9\-_./ ]+$/,
  id: /^[a-zA-Z0-9_-]+$/,
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'aninetorres351@gmail.com';
export const PRIMARY_ADMIN_EMAILS = [
  'aninetorres351@gmail.com',
  'ltorresvargas41@gmail.com',
] as const;

export enum UserRole {
  ADMINISTRADOR = 'ADMINISTRADOR',
  ALMACENERO = 'ALMACENERO',
}

export interface ManagedUserRecord {
  uid: string;
  fullName: string;
  cargo: string;
  sede: UbicacionType;
  email: string;
  role: UserRole;
  active: boolean;
  authMethod: 'PASSWORD' | 'GOOGLE';
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CreateManagedUserInput {
  fullName: string;
  cargo: string;
  sede: UbicacionType;
  email: string;
  initialPassword: string;
  role: UserRole;
}

export interface BottleRecord {
  id: string;
  item: number;
  grIngresoProveedor: string;
  fechaIngresoObra: string;
  grIngresoObra: string;
  centroCosto: string;
  pedido: string;
  descripcionGas: GasType;
  numBot: string;
  propietario: PropietarioType;
  condicionProveedor: string;
  estadoCarga: EstadoCargaType;
  ubicacion: UbicacionType;
  grSalidaMalvinas: string;
  fechaDespacho: Timestamp | null;
  observaciones: string;
  ownerId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface BottleFormInput {
  grIngresoProveedor: string;
  fechaIngresoObra: string;
  grIngresoObra: string;
  centroCosto: string;
  pedido: string;
  descripcionGas: GasType;
  numBot: string;
  propietario: PropietarioType;
  condicionProveedor: string;
  estadoCarga: EstadoCargaType;
  observaciones: string;
}

export interface DispatchInput {
  destino: UbicacionType.LIMA | UbicacionType.PUCALLPA;
  grSalidaMalvinas: string;
  estadoCarga: EstadoCargaType;
  observaciones?: string;
}

export interface ImportRowCandidate {
  rowNumber: number;
  grIngresoProveedor: string;
  fechaIngresoObra: string;
  grIngresoObra: string;
  centroCosto: string;
  pedido: string;
  descripcionGas: GasType;
  numBot: string;
  propietario: PropietarioType;
  condicionProveedor: string;
  estadoCarga: EstadoCargaType;
  ubicacion: UbicacionType;
  grSalidaMalvinas: string;
  observaciones: string;
  isDuplicateInStock?: boolean;
}

export interface ImportValidationIssue {
  rowNumber: number;
  numBot?: string;
  reason: string;
}

export enum MovementType {
  INGRESO = 'INGRESO',
  DESPACHO = 'DESPACHO',
  REINGRESO = 'REINGRESO',
  EDICION = 'EDICION',
  ADJUNTOS = 'ADJUNTOS',
}

export const MOVEMENT_LIMITS = {
  documentoUrl: 500,
  fotoData: 170000,
  grNumero: 60,
  observaciones: 300,
} as const;

export const ADJUNTO_LIMITS = {
  maxImageWidth: 1000,
  defaultImageQuality: 0.65,
  maxImageBytes: 120 * 1024, // 120 KB (122,880 bytes)
  maxPdfBytes: 800 * 1024, // 800 KB (819,200 bytes)
  inlinePdfBase64Max: 700000, // ~512 KB raw PDF fits cleanly in single Firestore doc
  chunkBase64Size: 550000, // ~400 KB raw per chunk doc (safe under 1 MiB limit)
  nombreArchivo: 160,
  documentoUrl: 500,
  grNumero: 60,
  observaciones: 300,
} as const;

export type AdjuntoFileType = 'IMAGE' | 'PDF' | 'URL';

export interface BottleAdjuntoRecord {
  id: string;
  bottleId: string;
  numBot: string;
  tipoArchivo: AdjuntoFileType;
  nombreArchivo: string;
  mimeType: string;
  sizeBytes: number;
  grNumero: string;
  documentoUrl: string;
  contenidoBase64: string;
  chunkCount: number;
  observaciones: string;
  ownerId: string;
  createdAt: Timestamp | null;
}

export interface MovementRecord {
  id: string;
  bottleId: string;
  numBot: string;
  descripcionGas: GasType;
  tipo: MovementType;
  ubicacionOrigen: string;
  ubicacionDestino: UbicacionType;
  estadoCarga: EstadoCargaType;
  grNumero: string;
  documentoUrl: string;
  fotoData: string;
  observaciones: string;
  ownerId: string;
  createdAt: Timestamp | null;
}

export interface BackupBottleItem {
  item: number;
  grIngresoProveedor: string;
  fechaIngresoObra: string;
  grIngresoObra: string;
  centroCosto: string;
  pedido: string;
  descripcionGas: GasType;
  numBot: string;
  propietario: PropietarioType;
  condicionProveedor: string;
  estadoCarga: EstadoCargaType;
  ubicacion: UbicacionType;
  grSalidaMalvinas: string;
  observaciones: string;
}

export interface BackupMovementItem {
  bottleId?: string;
  numBot: string;
  descripcionGas: GasType;
  tipo: MovementType;
  ubicacionOrigen: string;
  ubicacionDestino: UbicacionType;
  estadoCarga: EstadoCargaType;
  grNumero: string;
  documentoUrl: string;
  fotoData: string;
  observaciones: string;
}

export interface BackupPayload {
  app: string;
  version: number;
  exportedAt: string;
  customProviders: string[];
  bottles: BackupBottleItem[];
  movements: BackupMovementItem[];
}
