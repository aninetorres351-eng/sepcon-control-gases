import { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  BarChart3,
  Boxes,
  CheckCircle2,
  DatabaseBackup,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  KeyRound,
  Layers,
  Loader2,
  LogOut,
  Package,
  Plus,
  Search,
  Send,
  Truck,
  Upload,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_PROVIDERS,
  ESTADO_OPTIONS,
  EstadoCargaType,
  FolderTab,
  GAS_OPTIONS,
  GasType,
  MovementType,
  PROPIETARIO_OPTIONS,
  PropietarioType,
  UbicacionType,
  UserRole,
  type AdjuntoFileType,
  type BackupPayload,
  type BottleAdjuntoRecord,
  type BottleFormInput,
  type BottleRecord,
  type DispatchInput,
  type ImportRowCandidate,
  type ManagedUserRecord,
  type MovementRecord,
} from './types';
import { auth, googleProvider } from './lib/firebase';
import {
  buildSampleWarehouseEntries,
  checkIsAdminRecord,
  createBottlesInMalvinas,
  dispatchBottles,
  getNextItemNumber,
  importBottlesFromExcelRows,
  loadCustomProviders,
  removeBottle,
  returnBottleToMalvinas,
  saveCustomProvider,
  subscribeBottles,
  updateBottleDetails,
} from './lib/bottleService';
import { exportFolderToExcel } from './lib/excelService';
import { LoginView } from './components/LoginView';
import { SummaryDashboard } from './components/SummaryDashboard';
import { BottleTable } from './components/BottleTable';
import { BottleModal } from './components/BottleModal';
import { DispatchModal } from './components/DispatchModal';
import { ImportExcelModal } from './components/ImportExcelModal';
import { ConfirmModal } from './components/ConfirmModal';
import { InstitutionalHeader } from './components/InstitutionalHeader';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { ExecutivePdfModal } from './components/ExecutivePdfModal';
import { MovementHistoryPanel } from './components/MovementHistoryPanel';
import { RestoreBackupModal } from './components/RestoreBackupModal';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { UserManagementView } from './components/UserManagementView';
import { BottleAttachmentsModal } from './components/BottleAttachmentsModal';
import { estimateDataUrlBytes, saveBottleAdjunto } from './lib/adjuntoService';
import {
  getAuthLoginErrorMessage,
  getMyManagedProfile,
  isPrimaryAdminEmail,
} from './lib/userManagementService';
import {
  downloadJsonBackup,
  recordMovement,
  restoreJsonBackup,
  subscribeMovements,
  updateMovementAttachments,
} from './lib/movementAndBackupService';

interface ToastState {
  type: 'success' | 'error';
  text: string;
}

const FOLDER_META: Record<
  FolderTab,
  { title: string; shortLabel: string; subtitle: string }
> = {
  [FolderTab.MALVINAS]: {
    title: 'Almacén Malvinas',
    shortLabel: 'Malvinas',
    subtitle: 'Stock actual disponible en almacén central',
  },
  [FolderTab.LIMA]: {
    title: 'Despachados a Lima',
    shortLabel: 'Lima',
    subtitle: 'Botellas trasladadas o devueltas hacia base Lima',
  },
  [FolderTab.PUCALLPA]: {
    title: 'Despachados a Pucallpa',
    shortLabel: 'Pucallpa',
    subtitle: 'Botellas enviadas hacia operación Pucallpa',
  },
  [FolderTab.CONSOLIDADO]: {
    title: 'Consolidado General',
    shortLabel: 'Consolidado',
    subtitle: 'Vista maestra de todas las sedes, gases y propietarios',
  },
  [FolderTab.GERENCIAL]: {
    title: 'Dashboard Gerencial',
    shortLabel: 'Gerencial',
    subtitle: 'Indicadores ejecutivos, gráficos y alertas de permanencia',
  },
  [FolderTab.USUARIOS]: {
    title: 'Gestión de Usuarios',
    shortLabel: 'Usuarios',
    subtitle: 'Administración de cuentas, roles y accesos de almacén',
  },
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [managedProfile, setManagedProfile] = useState<ManagedUserRecord | null>(null);
  const [profileResolved, setProfileResolved] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [bottles, setBottles] = useState<BottleRecord[]>([]);
  const [movements, setMovements] = useState<MovementRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [customProviders, setCustomProviders] = useState<string[]>([]);

  const [activeFolder, setActiveFolder] = useState<FolderTab>(FolderTab.MALVINAS);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [gasFilter, setGasFilter] = useState<GasType | 'ALL'>('ALL');
  const [ownerFilter, setOwnerFilter] = useState<PropietarioType | 'ALL'>('ALL');
  const [stateFilter, setStateFilter] = useState<EstadoCargaType | 'ALL'>('ALL');

  // Selection & modals
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bottleModalOpen, setBottleModalOpen] = useState(false);
  const [editingBottle, setEditingBottle] = useState<BottleRecord | null>(null);
  const [dispatchTargets, setDispatchTargets] = useState<BottleRecord[]>([]);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [returnTarget, setReturnTarget] = useState<BottleRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BottleRecord | null>(null);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [attachmentsTarget, setAttachmentsTarget] = useState<BottleRecord | null>(null);
  const [movementsActivated, setMovementsActivated] = useState(false);
  const adjuntosCacheRef = useRef<Map<string, BottleAdjuntoRecord[]>>(new Map());
  const [exporting, setExporting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setIsAdmin(false);
        setManagedProfile(null);
        setProfileResolved(true);
        setChangePasswordOpen(false);
        setAttachmentsTarget(null);
        setMovementsActivated(false);
        adjuntosCacheRef.current.clear();
        setBottles([]);
        setMovements([]);
        setCustomProviders([]);
        setSelectedIds(new Set());
      } else {
        setProfileResolved(false);
      }
    });
    return unsub;
  }, []);

  const isPrimaryAdmin = isPrimaryAdminEmail(user?.email, Boolean(user?.emailVerified));

  // Resolve managed profile, active flag, admin status & user settings
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;

    const primaryMatch = isPrimaryAdminEmail(user.email, user.emailVerified);

    void (async () => {
      const profile = await getMyManagedProfile(user.uid);
      if (!active) return;

      // Block deactivated accounts immediately (never lock out primary admins)
      if (profile && !profile.active && !primaryMatch) {
        setAuthError(
          'Tu cuenta ha sido desactivada por el administrador. Comunícate con el jefe de almacén.',
        );
        await signOut(auth);
        return;
      }

      setManagedProfile(profile);

      let adminFlag = primaryMatch || profile?.role === UserRole.ADMINISTRADOR;
      if (!adminFlag && user.emailVerified) {
        adminFlag = await checkIsAdminRecord(user.uid);
      }
      if (!active) return;

      setIsAdmin(adminFlag);
      setProfileResolved(true);

      const canLoadSettings = user.emailVerified || Boolean(profile?.active);
      if (canLoadSettings) {
        try {
          const provs = await loadCustomProviders(user.uid);
          if (active) setCustomProviders(provs);
        } catch (err) {
          console.warn('No se pudieron cargar proveedores personalizados:', err);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [authReady, user]);

  // Keep non-primary admins off the user management view
  useEffect(() => {
    if (!isPrimaryAdmin && activeFolder === FolderTab.USUARIOS) {
      setActiveFolder(FolderTab.MALVINAS);
    }
  }, [isPrimaryAdmin, activeFolder]);

  // Live Firestore subscription
  const uid = user?.uid ?? null;
  const emailVerified = user?.emailVerified ?? false;
  const isActiveManaged = managedProfile?.active === true;
  const canAccessWarehouse = emailVerified || isActiveManaged;
  const hasSharedWarehouseAccess = isAdmin || isActiveManaged;

  useEffect(() => {
    if (!authReady || !uid || !profileResolved || !canAccessWarehouse) return;

    setDataLoading(true);
    setDataError(null);

    const unsubscribe = subscribeBottles(
      uid,
      hasSharedWarehouseAccess,
      (records) => {
        setBottles(records);
        setDataLoading(false);
        setSelectedIds((prev) => {
          const validIds = new Set(
            records.filter((r) => r.ubicacion === UbicacionType.MALVINAS).map((r) => r.id),
          );
          const next = new Set<string>();
          prev.forEach((id) => {
            if (validIds.has(id)) next.add(id);
          });
          return next;
        });
      },
      (err) => {
        setDataLoading(false);
        setDataError(
          err.message.toLowerCase().includes('quota')
            ? 'Se alcanzó la cuota diaria de Firestore. Se restablece a medianoche.'
            : 'No se pudo sincronizar el inventario con Firestore.',
        );
      },
    );

    return unsubscribe;
  }, [authReady, uid, profileResolved, canAccessWarehouse, hasSharedWarehouseAccess]);

  // Activate movements history subscription lazily only when user opens Consolidado General
  useEffect(() => {
    if (activeFolder === FolderTab.CONSOLIDADO && !movementsActivated) {
      setMovementsActivated(true);
    }
  }, [activeFolder, movementsActivated]);

  // Live Firestore movements history subscription (single persistent-cache backed listener)
  useEffect(() => {
    if (!authReady || !uid || !profileResolved || !canAccessWarehouse || !movementsActivated) {
      return;
    }
    const unsub = subscribeMovements(
      uid,
      hasSharedWarehouseAccess,
      (records) => setMovements(records),
      (err) => console.warn('No se pudo cargar historial de movimientos:', err),
    );
    return unsub;
  }, [authReady, uid, profileResolved, canAccessWarehouse, hasSharedWarehouseAccess, movementsActivated]);

  const providerOptions = useMemo(() => {
    const merged = new Set<string>([...DEFAULT_PROVIDERS, ...customProviders]);
    bottles.forEach((b) => {
      if (b.condicionProveedor) merged.add(b.condicionProveedor);
    });
    return Array.from(merged);
  }, [customProviders, bottles]);

  const existingSerials = useMemo(
    () => new Set(bottles.map((b) => b.numBot.toUpperCase())),
    [bottles],
  );

  const folderCounts = useMemo(
    () => ({
      [FolderTab.MALVINAS]: bottles.filter((b) => b.ubicacion === UbicacionType.MALVINAS).length,
      [FolderTab.LIMA]: bottles.filter((b) => b.ubicacion === UbicacionType.LIMA).length,
      [FolderTab.PUCALLPA]: bottles.filter((b) => b.ubicacion === UbicacionType.PUCALLPA).length,
      [FolderTab.CONSOLIDADO]: bottles.length,
      [FolderTab.GERENCIAL]: bottles.length,
      [FolderTab.USUARIOS]: 0,
    }),
    [bottles],
  );

  const filteredBottles = useMemo(() => {
    const term = searchTerm.trim().toUpperCase();
    return bottles.filter((b) => {
      if (
        activeFolder !== FolderTab.CONSOLIDADO &&
        activeFolder !== FolderTab.GERENCIAL &&
        activeFolder !== FolderTab.USUARIOS &&
        b.ubicacion !== (activeFolder as unknown as UbicacionType)
      ) {
        return false;
      }
      if (gasFilter !== 'ALL' && b.descripcionGas !== gasFilter) return false;
      if (ownerFilter !== 'ALL' && b.propietario !== ownerFilter) return false;
      if (stateFilter !== 'ALL' && b.estadoCarga !== stateFilter) return false;

      if (term) {
        const haystack = [
          b.numBot,
          b.grIngresoProveedor,
          b.grIngresoObra,
          b.grSalidaMalvinas,
          b.pedido,
          b.centroCosto,
          b.condicionProveedor,
          b.descripcionGas,
        ]
          .join(' ')
          .toUpperCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [bottles, activeFolder, gasFilter, ownerFilter, stateFilter, searchTerm]);

  const hasActiveFilters =
    searchTerm.trim().length > 0 ||
    gasFilter !== 'ALL' ||
    ownerFilter !== 'ALL' ||
    stateFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchTerm('');
    setGasFilter('ALL');
    setOwnerFilter('ALL');
    setStateFilter('ALL');
  };

  const handleSignInGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) return;
      setAuthError('No se pudo completar el inicio de sesión con Google. Inténtalo nuevamente.');
    }
  };

  const handleSignInEmail = async (emailInput: string, passwordInput: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, emailInput, passwordInput);
    } catch (err) {
      setAuthError(getAuthLoginErrorMessage(err));
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const handleAddProvider = async (name: string) => {
    if (!user) return;
    const next = await saveCustomProvider(user.uid, customProviders, name);
    setCustomProviders(next);
    showToast('success', `Proveedor "${name}" agregado al selector.`);
  };

  const handleCreateBatch = async (entries: BottleFormInput[]) => {
    if (!user) return;
    const startItem = getNextItemNumber(bottles);
    const count = await createBottlesInMalvinas(user.uid, entries, startItem);
    // Log movement history records (up to first 20 to keep batch responsive)
    for (const entry of entries.slice(0, 20)) {
      void recordMovement(user.uid, {
        bottleId: `num_${entry.numBot.replace(/[^a-zA-Z0-9_-]/g, '')}`,
        numBot: entry.numBot,
        descripcionGas: entry.descripcionGas,
        tipo: MovementType.INGRESO,
        ubicacionOrigen: entry.condicionProveedor || 'PROVEEDOR',
        ubicacionDestino: UbicacionType.MALVINAS,
        estadoCarga: entry.estadoCarga,
        grNumero: entry.grIngresoObra || entry.grIngresoProveedor,
        observaciones: entry.observaciones || 'Ingreso a Almacén Malvinas',
      });
    }
    setActiveFolder(FolderTab.MALVINAS);
    showToast(
      'success',
      count === 1
        ? `Botella ${entries[0].numBot} registrada en Almacén Malvinas.`
        : `${count} botellas registradas en Almacén Malvinas.`,
    );
  };

  const handleUpdateBottle = async (
    bottle: BottleRecord,
    updates: Partial<BottleFormInput> & { grSalidaMalvinas?: string },
  ) => {
    await updateBottleDetails(bottle, updates);
    if (user) {
      void recordMovement(user.uid, {
        bottleId: bottle.id,
        numBot: updates.numBot ?? bottle.numBot,
        descripcionGas: updates.descripcionGas ?? bottle.descripcionGas,
        tipo: MovementType.EDICION,
        ubicacionOrigen: bottle.ubicacion,
        ubicacionDestino: bottle.ubicacion,
        estadoCarga: updates.estadoCarga ?? bottle.estadoCarga,
        grNumero:
          updates.grSalidaMalvinas ||
          updates.grIngresoObra ||
          bottle.grSalidaMalvinas ||
          bottle.grIngresoObra,
        observaciones: updates.observaciones ?? bottle.observaciones,
      });
    }
    showToast('success', `Botella ${bottle.numBot} actualizada correctamente.`);
  };

  const handleConfirmDispatch = async (targets: BottleRecord[], payload: DispatchInput) => {
    await dispatchBottles(targets, payload);
    if (user) {
      for (const b of targets.slice(0, 25)) {
        void recordMovement(user.uid, {
          bottleId: b.id,
          numBot: b.numBot,
          descripcionGas: b.descripcionGas,
          tipo: MovementType.DESPACHO,
          ubicacionOrigen: UbicacionType.MALVINAS,
          ubicacionDestino: payload.destino,
          estadoCarga: payload.estadoCarga,
          grNumero: payload.grSalidaMalvinas,
          observaciones: payload.observaciones || `Despachado a ${payload.destino}`,
        });
      }
    }
    setSelectedIds(new Set());
    showToast(
      'success',
      targets.length === 1
        ? `Botella ${targets[0].numBot} despachada a ${payload.destino} (${payload.grSalidaMalvinas}).`
        : `${targets.length} botellas despachadas a ${payload.destino} (${payload.grSalidaMalvinas}).`,
    );
  };

  const handleConfirmReturn = async (estado?: EstadoCargaType) => {
    if (!returnTarget) return;
    const target = returnTarget;
    const nextEstado = estado ?? EstadoCargaType.LLENO;
    await returnBottleToMalvinas(target, nextEstado);
    if (user) {
      void recordMovement(user.uid, {
        bottleId: target.id,
        numBot: target.numBot,
        descripcionGas: target.descripcionGas,
        tipo: MovementType.REINGRESO,
        ubicacionOrigen: target.ubicacion,
        ubicacionDestino: UbicacionType.MALVINAS,
        estadoCarga: nextEstado,
        grNumero: target.grSalidaMalvinas,
        observaciones: `Reingreso desde ${target.ubicacion} a Almacén Malvinas`,
      });
    }
    showToast('success', `Botella ${target.numBot} reingresada a Almacén Malvinas.`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    await removeBottle(target.id);
    showToast('success', `Registro ${target.numBot} eliminado del inventario.`);
  };

  const handleConfirmImport = async (rows: ImportRowCandidate[]) => {
    if (!user) return;
    const startItem = getNextItemNumber(bottles);
    const count = await importBottlesFromExcelRows(user.uid, rows, startItem);
    showToast('success', `${count} registro(s) importados desde Excel correctamente.`);
  };

  const handleLoadSampleData = async () => {
    if (!user || seeding) return;
    setSeeding(true);
    try {
      const sample = buildSampleWarehouseEntries();
      const startItem = getNextItemNumber(bottles);
      await importBottlesFromExcelRows(user.uid, sample, startItem);
      showToast('success', 'Se cargaron 8 botellas de ejemplo en Malvinas, Lima y Pucallpa.');
    } catch {
      showToast('error', 'No se pudieron cargar los datos de ejemplo.');
    } finally {
      setSeeding(false);
    }
  };

  const handleExport = async (scope: FolderTab) => {
    setExporting(true);
    try {
      await exportFolderToExcel(bottles, scope, movements);
      showToast('success', `Reporte Excel generado (${FOLDER_META[scope].title}).`);
    } catch {
      showToast('error', 'Ocurrió un error al generar el archivo Excel.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadBackup = () => {
    downloadJsonBackup(bottles, movements, customProviders);
    showToast('success', 'Respaldo JSON descargado correctamente.');
  };

  const handleConfirmRestore = async (payload: BackupPayload, skipDuplicates: boolean) => {
    if (!user) return { bottlesRestored: 0, movementsRestored: 0 };
    const result = await restoreJsonBackup(user.uid, payload, bottles, skipDuplicates);
    showToast(
      'success',
      `Respaldo restaurado: ${result.bottlesRestored} botella(s) y ${result.movementsRestored} movimiento(s).`,
    );
    return result;
  };

  const handleCreateAttachmentRecord = async (
    bottle: BottleRecord,
    data: { grNumero: string; documentoUrl: string; fotoData: string; observaciones: string },
  ) => {
    if (!user) return;
    // Save heavy photo/PDF/link inside dedicated on-demand subcollection (/bottles/{id}/adjuntos)
    const isImage = Boolean(data.fotoData);
    await saveBottleAdjunto(user.uid, {
      bottleId: bottle.id,
      numBot: bottle.numBot,
      tipoArchivo: isImage ? 'IMAGE' : 'URL',
      nombreArchivo: isImage ? `foto_${bottle.numBot.toLowerCase()}.jpg` : 'enlace_drive',
      mimeType: isImage ? 'image/jpeg' : 'text/uri-list',
      sizeBytes: isImage ? estimateDataUrlBytes(data.fotoData) : 0,
      grNumero: data.grNumero,
      documentoUrl: data.documentoUrl,
      dataUrl: data.fotoData,
      observaciones: data.observaciones,
    });
    adjuntosCacheRef.current.delete(bottle.id);

    // Log lightweight movement entry without embedding heavy base64 image data
    await recordMovement(user.uid, {
      bottleId: bottle.id,
      numBot: bottle.numBot,
      descripcionGas: bottle.descripcionGas,
      tipo: MovementType.ADJUNTOS,
      ubicacionOrigen: bottle.ubicacion,
      ubicacionDestino: bottle.ubicacion,
      estadoCarga: bottle.estadoCarga,
      grNumero: data.grNumero,
      documentoUrl: data.documentoUrl,
      fotoData: '',
      observaciones: data.observaciones || 'Adjunto guardado en subcolección bajo demanda',
    });
    showToast('success', `Guía / foto guardada para ${bottle.numBot}.`);
  };

  const handleAdjuntoSavedFromModal = async (
    bottle: BottleRecord,
    info: { grNumero: string; tipoArchivo: AdjuntoFileType; documentoUrl: string; nombreArchivo: string },
  ) => {
    if (!user) return;
    // Lightweight metadata record only — zero base64 payload in main movements list
    await recordMovement(user.uid, {
      bottleId: bottle.id,
      numBot: bottle.numBot,
      descripcionGas: bottle.descripcionGas,
      tipo: MovementType.ADJUNTOS,
      ubicacionOrigen: bottle.ubicacion,
      ubicacionDestino: bottle.ubicacion,
      estadoCarga: bottle.estadoCarga,
      grNumero: info.grNumero,
      documentoUrl: info.documentoUrl,
      fotoData: '',
      observaciones:
        info.tipoArchivo === 'URL'
          ? 'Enlace externo de Guía registrado'
          : info.tipoArchivo === 'PDF'
            ? `PDF adjunto: ${info.nombreArchivo}`
            : `Foto comprimida adjunta: ${info.nombreArchivo}`,
    });
  };

  const handleUpdateMovementAttachments = async (
    movementId: string,
    data: { grNumero: string; documentoUrl: string; fotoData: string; observaciones: string },
  ) => {
    await updateMovementAttachments(movementId, data);
    showToast('success', 'Adjuntos actualizados correctamente.');
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAll = (ids: string[]) => {
    setSelectedIds((prev) => {
      const allSelected = ids.length > 0 && ids.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allSelected) {
        ids.forEach((id) => next.delete(id));
      } else {
        ids.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const selectedBottles = useMemo(
    () =>
      bottles.filter(
        (b) => selectedIds.has(b.id) && b.ubicacion === UbicacionType.MALVINAS,
      ),
    [bottles, selectedIds],
  );

  // Loading auth gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-[#0B2545]">
          <Loader2 className="w-5 h-5 animate-spin" />
          Iniciando SEPCON Control de Botellas...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onSignInGoogle={handleSignInGoogle}
        onSignInEmail={handleSignInEmail}
        errorMessage={authError}
      />
    );
  }

  if (!profileResolved) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-[#0B2545]">
          <Loader2 className="w-5 h-5 animate-spin" />
          Validando perfil y permisos de acceso...
        </div>
      </div>
    );
  }

  if (!canAccessWarehouse) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <AlertCircle className="w-8 h-8 text-amber-600 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-[#0B2545] mb-2">
            Cuenta sin acceso autorizado
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Tu correo aún no está verificado ni vinculado a una cuenta activa del almacén. Ingresa
            con Google o solicita al administrador que habilite tu usuario.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] cursor-pointer"
          >
            Cambiar de cuenta
          </button>
        </div>
      </div>
    );
  }

  const navItems: {
    tab: FolderTab;
    label: string;
    icon: typeof Package;
    count: number;
  }[] = [
    {
      tab: FolderTab.MALVINAS,
      label: 'Almacén Malvinas',
      icon: Package,
      count: folderCounts[FolderTab.MALVINAS],
    },
    {
      tab: FolderTab.LIMA,
      label: 'Despachados a Lima',
      icon: Truck,
      count: folderCounts[FolderTab.LIMA],
    },
    {
      tab: FolderTab.PUCALLPA,
      label: 'Despachados a Pucallpa',
      icon: FolderOpen,
      count: folderCounts[FolderTab.PUCALLPA],
    },
    {
      tab: FolderTab.CONSOLIDADO,
      label: 'Consolidado General',
      icon: Layers,
      count: folderCounts[FolderTab.CONSOLIDADO],
    },
    {
      tab: FolderTab.GERENCIAL,
      label: 'Dashboard Gerencial',
      icon: BarChart3,
      count: folderCounts[FolderTab.GERENCIAL],
    },
  ];

  const activeFilterSummary = [
    FOLDER_META[activeFolder].title,
    gasFilter !== 'ALL' ? `Gas: ${gasFilter}` : null,
    ownerFilter !== 'ALL' ? `Prop.: ${ownerFilter}` : null,
    stateFilter !== 'ALL' ? `Estado: ${stateFilter}` : null,
    searchTerm.trim() ? `Búsqueda: "${searchTerm.trim()}"` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const displayUserName =
    managedProfile?.fullName || user.displayName || 'Operador SEPCON';
  const userInitial = (displayUserName || user.email || 'S').charAt(0).toUpperCase();

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden pdf-no-print"
        />
      )}

      {/* Persistent Dark Navy Sidebar */}
      <aside
        className={`pdf-no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-[#0B2545] text-white flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* Brand block */}
          <div className="flex items-center justify-between px-5 h-16 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-white text-[#0B2545] flex items-center justify-center shrink-0">
                <Boxes className="w-4 h-4" />
              </div>
              <span className="font-display font-bold text-base tracking-tight whitespace-nowrap truncate">
                SEPCON
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Cerrar menú"
              className="lg:hidden p-1 text-white/75 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Folder Navigation */}
          <div className="px-3 py-5">
            <div className="px-3 mb-2 text-[11px] font-medium text-sky-200/80">
              Carpetas de Almacén
            </div>
            <nav className="space-y-1">
              {navItems.map(({ tab, label, icon: Icon, count }) => {
                const active = activeFolder === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setActiveFolder(tab);
                      setSelectedIds(new Set());
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#0B2545]'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    <span
                      className={`font-mono text-[11px] tabular-nums shrink-0 ${
                        active ? 'text-[#0B2545]' : 'text-sky-200'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-6 pt-5 border-t border-white/10 px-1 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setImportModalOpen(true);
                  setSidebarOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>Importar Excel</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPdfModalOpen(true);
                  setSidebarOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Emitir Informe PDF</span>
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExport(FolderTab.CONSOLIDADO)}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span>Reporte Excel General</span>
              </button>

              <div className="pt-2 mt-2 border-t border-white/10 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    handleDownloadBackup();
                    setSidebarOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-emerald-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <DatabaseBackup className="w-4 h-4 shrink-0" />
                  <span>Respaldo JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRestoreModalOpen(true);
                    setSidebarOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-sky-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4 shrink-0" />
                  <span>Restaurar Respaldo</span>
                </button>
              </div>

              {isPrimaryAdmin && (
                <div className="pt-2 mt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFolder(FolderTab.USUARIOS);
                      setSelectedIds(new Set());
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      activeFolder === FolderTab.USUARIOS
                        ? 'bg-white text-[#0B2545]'
                        : 'text-amber-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Users className="w-4 h-4 shrink-0" />
                    <span>Gestión de Usuarios</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* User Footer */}
        <div className="p-4 border-t border-white/10 space-y-2.5">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white/15 text-white text-xs font-bold flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {displayUserName}
              </div>
              <div className="text-[11px] text-sky-200/80 truncate">{user.email}</div>
              {managedProfile && (
                <div className="text-[10px] text-amber-200/90 truncate">
                  {managedProfile.cargo} · {managedProfile.sede}
                </div>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => setChangePasswordOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-sky-900/60 border border-white/15 hover:bg-sky-800/70 text-xs font-medium text-sky-100 transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Cambiar Contraseña
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Institutional Top Bar & Banner */}
        <InstitutionalHeader
          activeFolder={activeFolder}
          folderCounts={folderCounts}
          exporting={exporting}
          onOpenMobileMenu={() => setSidebarOpen(true)}
          onExport={handleExport}
          onOpenPdfPreview={() => setPdfModalOpen(true)}
          onNewEntry={() => {
            setEditingBottle(null);
            setBottleModalOpen(true);
          }}
        />

        {/* Main Viewport */}
        <main className="pdf-no-print flex-1 p-4 sm:p-6 space-y-5 max-w-[1600px] w-full mx-auto">
          {dataError && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{dataError}</span>
            </div>
          )}

          {activeFolder === FolderTab.USUARIOS && isPrimaryAdmin ? (
            <UserManagementView
              currentAdminUid={user.uid}
              onNotify={showToast}
            />
          ) : (
            <>
              {/* Real-Time Summary Dashboard (shown on operational folders) */}
              {activeFolder !== FolderTab.GERENCIAL && (
                <SummaryDashboard
                  bottles={bottles}
                  activeGasFilter={gasFilter}
                  onSelectGasFilter={setGasFilter}
                />
              )}

              {/* Folder Tabs (Mobile & Quick Switch) */}
              <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto">
                {navItems.map(({ tab, label, count }) => {
                  const active = activeFolder === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setActiveFolder(tab);
                        setSelectedIds(new Set());
                      }}
                      className={`flex-1 min-w-fit inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#0B2545] text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B2545]'
                      }`}
                    >
                      <span>{label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-sky-200' : 'text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search & Quick Filters Toolbar */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col xl:flex-row xl:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por N° Botella (NUM_BOT), GR ingreso/salida, pedido o centro de costo..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/15 focus:border-[#0B2545]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrar por gas"
                value={gasFilter}
                onChange={(e) => setGasFilter(e.target.value as GasType | 'ALL')}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B2545]"
              >
                <option value="ALL">Todos los gases</option>
                {GAS_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por propietario"
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value as PropietarioType | 'ALL')}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B2545]"
              >
                <option value="ALL">Todos propietarios</option>
                {PROPIETARIO_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por estado de carga"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value as EstadoCargaType | 'ALL')}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B2545]"
              >
                <option value="ALL">Todos los estados</option>
                {ESTADO_OPTIONS.map((est) => (
                  <option key={est} value={est}>
                    {est}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-[#0B2545] hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Importar
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-500 hover:text-[#0B2545] cursor-pointer whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  Limpiar
                </button>
              )}
            </div>
          </div>

          {/* Multi-select batch dispatch bar */}
          {selectedBottles.length > 0 && (
            <div className="bg-[#0B2545] text-white rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-medium tabular-nums">
                <span className="font-bold">{selectedBottles.length}</span>{' '}
                {selectedBottles.length === 1
                  ? 'botella seleccionada en Malvinas'
                  : 'botellas seleccionadas en Malvinas'}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-sky-200 hover:text-white cursor-pointer"
                >
                  Cancelar selección
                </button>
                <button
                  type="button"
                  onClick={() => setDispatchTargets(selectedBottles)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-white text-[#0B2545] text-xs font-bold hover:bg-sky-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Despachar seleccionadas
                </button>
              </div>
            </div>
          )}

          {/* Data States: Executive Dashboard / Loading / Empty / Populated Table */}
          {activeFolder === FolderTab.GERENCIAL ? (
            <ExecutiveDashboard
              bottles={filteredBottles}
              onDispatchSingle={(bottle) => setDispatchTargets([bottle])}
              onEdit={(bottle) => {
                setEditingBottle(bottle);
                setBottleModalOpen(true);
              }}
            />
          ) : dataLoading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-9 bg-slate-100 rounded-md animate-pulse" />
              ))}
            </div>
          ) : bottles.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#F2F5FA] text-[#0B2545] flex items-center justify-center mx-auto mb-4">
                <Boxes className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#0B2545] mb-1.5">
                Tu inventario está vacío
              </h2>
              <p className="text-xs text-slate-600 max-w-md mx-auto mb-6 leading-relaxed">
                Registra tu primer ingreso a Almacén Malvinas, importa tu plantilla Excel actual o
                carga un conjunto de ejemplo para explorar el flujo de despachos.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditingBottle(null);
                    setBottleModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#13315C] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Nuevo Ingreso a Malvinas
                </button>
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-[#0B2545] text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Importar Excel
                </button>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleLoadSampleData()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#F2F5FA] border border-slate-200 text-[#13315C] text-xs font-semibold hover:bg-[#E6EDF6] disabled:opacity-60 cursor-pointer"
                >
                  {seeding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Cargar 8 registros de ejemplo
                </button>
              </div>
            </div>
          ) : filteredBottles.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
              <p className="text-sm font-semibold text-[#0B2545] mb-1">
                Sin resultados en {FOLDER_META[activeFolder].title}
              </p>
              <p className="text-xs text-slate-500 mb-4">
                {hasActiveFilters
                  ? 'Prueba limpiando los filtros o cambiando el término de búsqueda.'
                  : 'Actualmente no hay botellas asignadas a esta carpeta.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#13315C] cursor-pointer"
                >
                  Limpiar filtros
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                <span className="tabular-nums">
                  Mostrando <strong className="text-[#0B2545]">{filteredBottles.length}</strong>{' '}
                  {filteredBottles.length === 1 ? 'botella' : 'botellas'} en{' '}
                  {FOLDER_META[activeFolder].title}
                </span>
                <span className="hidden sm:inline">{FOLDER_META[activeFolder].subtitle}</span>
              </div>

              <BottleTable
                bottles={filteredBottles}
                activeFolder={activeFolder}
                selectedIds={selectedIds}
                onToggleSelect={handleToggleSelect}
                onToggleSelectAll={handleToggleSelectAll}
                onDispatchSingle={(bottle) => setDispatchTargets([bottle])}
                onReturnToMalvinas={(bottle) => setReturnTarget(bottle)}
                onOpenAttachments={(bottle) => setAttachmentsTarget(bottle)}
                onEdit={(bottle) => {
                  setEditingBottle(bottle);
                  setBottleModalOpen(true);
                }}
                onDelete={(bottle) => setDeleteTarget(bottle)}
              />

              {activeFolder === FolderTab.CONSOLIDADO && (
                <div className="pt-4">
                  <MovementHistoryPanel
                    bottles={bottles}
                    movements={movements}
                    onOpenBottleAttachments={(bottle) => setAttachmentsTarget(bottle)}
                    onCreateAttachmentRecord={handleCreateAttachmentRecord}
                    onUpdateMovementAttachments={handleUpdateMovementAttachments}
                  />
                </div>
              )}
            </div>
          )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <BottleModal
        open={bottleModalOpen}
        editingBottle={editingBottle}
        providerOptions={providerOptions}
        existingSerials={existingSerials}
        onClose={() => {
          setBottleModalOpen(false);
          setEditingBottle(null);
        }}
        onAddProvider={handleAddProvider}
        onCreateBatch={handleCreateBatch}
        onUpdateBottle={handleUpdateBottle}
      />

      <DispatchModal
        bottles={dispatchTargets}
        onClose={() => setDispatchTargets([])}
        onConfirm={handleConfirmDispatch}
      />

      <ImportExcelModal
        open={importModalOpen}
        existingSerials={existingSerials}
        onClose={() => setImportModalOpen(false)}
        onConfirmImport={handleConfirmImport}
      />

      <RestoreBackupModal
        open={restoreModalOpen}
        existingBottles={bottles}
        onClose={() => setRestoreModalOpen(false)}
        onConfirmRestore={handleConfirmRestore}
      />

      <ConfirmModal
        open={returnTarget !== null}
        title={`Reingresar ${returnTarget?.numBot ?? ''} a Malvinas`}
        description="La botella volverá a figurar en stock en Almacén Malvinas y se limpiará su guía de salida actual."
        confirmLabel="Confirmar reingreso"
        showReturnStateSelector
        onClose={() => setReturnTarget(null)}
        onConfirm={handleConfirmReturn}
      />

      <ExecutivePdfModal
        open={pdfModalOpen}
        filteredBottles={filteredBottles}
        allBottles={bottles}
        activeFolder={activeFolder}
        filterSummary={activeFilterSummary}
        onClose={() => setPdfModalOpen(false)}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        title={`Eliminar registro ${deleteTarget?.numBot ?? ''}`}
        description="Esta acción eliminará permanentemente la botella del inventario. ¿Deseas continuar?"
        confirmLabel="Eliminar"
        danger
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await handleConfirmDelete();
        }}
      />

      <ChangePasswordModal
        open={changePasswordOpen}
        user={user}
        onClose={() => setChangePasswordOpen(false)}
        onSuccess={(message) => showToast('success', message)}
      />

      <BottleAttachmentsModal
        bottle={attachmentsTarget}
        currentUserId={user.uid}
        cacheRef={adjuntosCacheRef}
        onClose={() => setAttachmentsTarget(null)}
        onNotify={showToast}
        onAttachmentSaved={handleAdjuntoSavedFromModal}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold border ${
            toast.type === 'success'
              ? 'bg-[#0B2545] text-white border-[#13315C]'
              : 'bg-red-700 text-white border-red-800'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-200 shrink-0" />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Cerrar notificación"
            className="ml-1 text-white/70 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
