import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Plus, X, AlertCircle } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  BLUEPRINT_PATTERNS,
  ESTADO_OPTIONS,
  EstadoCargaType,
  GAS_DISPLAY,
  GAS_OPTIONS,
  GasType,
  PROPIETARIO_OPTIONS,
  PropietarioType,
  UbicacionType,
  type BottleFormInput,
  type BottleRecord,
} from '../types';
import { getTodayIsoDate, sanitizeNumBot } from '../lib/bottleService';

interface BottleModalProps {
  open: boolean;
  editingBottle: BottleRecord | null;
  providerOptions: string[];
  existingSerials: Set<string>;
  onClose: () => void;
  onAddProvider: (name: string) => Promise<void>;
  onCreateBatch: (entries: BottleFormInput[]) => Promise<void>;
  onUpdateBottle: (
    bottle: BottleRecord,
    updates: Partial<BottleFormInput> & { grSalidaMalvinas?: string },
  ) => Promise<void>;
}

export function BottleModal({
  open,
  editingBottle,
  providerOptions,
  existingSerials,
  onClose,
  onAddProvider,
  onCreateBatch,
  onUpdateBottle,
}: BottleModalProps) {
  const isEditing = editingBottle !== null;

  const [grIngresoProveedor, setGrIngresoProveedor] = useState('');
  const [fechaIngresoObra, setFechaIngresoObra] = useState(getTodayIsoDate());
  const [grIngresoObra, setGrIngresoObra] = useState('');
  const [centroCosto, setCentroCosto] = useState('4000');
  const [pedido, setPedido] = useState('');
  const [descripcionGas, setDescripcionGas] = useState<GasType>(GasType.ARGON);
  const [numBotSingle, setNumBotSingle] = useState('');
  const [numBotMulti, setNumBotMulti] = useState('');
  const [multiMode, setMultiMode] = useState(false);
  const [propietario, setPropietario] = useState<PropietarioType>(PropietarioType.ALQUILADO);
  const [condicionProveedor, setCondicionProveedor] = useState(providerOptions[0] ?? 'AIR PRODUCTS');
  const [estadoCarga, setEstadoCarga] = useState<EstadoCargaType>(EstadoCargaType.LLENO);
  const [grSalidaMalvinas, setGrSalidaMalvinas] = useState('');
  const [observaciones, setObservaciones] = useState('');

  const [addingProvider, setAddingProvider] = useState(false);
  const [newProviderName, setNewProviderName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAddingProvider(false);
    setNewProviderName('');

    if (editingBottle) {
      setMultiMode(false);
      setGrIngresoProveedor(editingBottle.grIngresoProveedor);
      setFechaIngresoObra(editingBottle.fechaIngresoObra);
      setGrIngresoObra(editingBottle.grIngresoObra);
      setCentroCosto(editingBottle.centroCosto);
      setPedido(editingBottle.pedido);
      setDescripcionGas(editingBottle.descripcionGas);
      setNumBotSingle(editingBottle.numBot);
      setNumBotMulti('');
      setPropietario(editingBottle.propietario);
      setCondicionProveedor(editingBottle.condicionProveedor);
      setEstadoCarga(editingBottle.estadoCarga);
      setGrSalidaMalvinas(editingBottle.grSalidaMalvinas);
      setObservaciones(editingBottle.observaciones);
    } else {
      setMultiMode(false);
      setGrIngresoProveedor('');
      setFechaIngresoObra(getTodayIsoDate());
      setGrIngresoObra('');
      setCentroCosto('4000');
      setPedido('');
      setDescripcionGas(GasType.ARGON);
      setNumBotSingle('');
      setNumBotMulti('');
      setPropietario(PropietarioType.ALQUILADO);
      setCondicionProveedor(providerOptions[0] ?? 'AIR PRODUCTS');
      setEstadoCarga(EstadoCargaType.LLENO);
      setGrSalidaMalvinas('');
      setObservaciones('');
    }
  }, [open, editingBottle, providerOptions]);

  if (!open) return null;

  const parsedMultiSerials = numBotMulti
    .split(/[\n,;]+/)
    .map((s) => sanitizeNumBot(s))
    .filter((s) => s.length > 0);

  const uniqueMultiSerials = Array.from(new Set(parsedMultiSerials));

  const handleSaveNewProvider = async () => {
    const clean = newProviderName.trim().toUpperCase().slice(0, BLUEPRINT_LIMITS.condicionProveedor);
    if (!clean) return;
    try {
      await onAddProvider(clean);
      setCondicionProveedor(clean);
      setNewProviderName('');
      setAddingProvider(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el proveedor.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!BLUEPRINT_PATTERNS.fechaIngresoObra.test(fechaIngresoObra)) {
      setError('Selecciona una fecha de ingreso válida.');
      return;
    }

    if (!condicionProveedor.trim()) {
      setError('Selecciona o agrega un proveedor.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing && editingBottle) {
        const cleanSerial = sanitizeNumBot(numBotSingle);
        if (!cleanSerial) {
          setError('El N° Botella (NUM_BOT) es obligatorio.');
          return;
        }
        if (
          cleanSerial !== editingBottle.numBot &&
          existingSerials.has(cleanSerial)
        ) {
          setError(`Ya existe otra botella con el código ${cleanSerial}.`);
          return;
        }
        if (
          (editingBottle.ubicacion === UbicacionType.LIMA ||
            editingBottle.ubicacion === UbicacionType.PUCALLPA) &&
          !grSalidaMalvinas.trim()
        ) {
          setError('Las botellas despachadas requieren GR Salida Malvinas.');
          return;
        }

        await onUpdateBottle(editingBottle, {
          grIngresoProveedor,
          fechaIngresoObra,
          grIngresoObra,
          centroCosto,
          pedido,
          descripcionGas,
          numBot: cleanSerial,
          propietario,
          condicionProveedor,
          estadoCarga,
          grSalidaMalvinas,
          observaciones,
        });
        onClose();
        return;
      }

      // Creation mode (single or multi-bottle)
      const serialList = multiMode
        ? uniqueMultiSerials
        : [sanitizeNumBot(numBotSingle)].filter(Boolean);

      if (serialList.length === 0) {
        setError('Ingresa al menos un código N° Botella (NUM_BOT).');
        return;
      }

      const duplicate = serialList.find((s) => existingSerials.has(s));
      if (duplicate) {
        setError(`El código ${duplicate} ya existe en el inventario. Verifica antes de guardar.`);
        return;
      }

      const entries: BottleFormInput[] = serialList.map((serial) => ({
        grIngresoProveedor,
        fechaIngresoObra,
        grIngresoObra,
        centroCosto,
        pedido,
        descripcionGas,
        numBot: serial,
        propietario,
        condicionProveedor,
        estadoCarga,
        observaciones,
      }));

      await onCreateBatch(entries);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error al guardar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bottle-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0B2545] text-white shrink-0">
          <div>
            <h2 id="bottle-modal-title" className="text-base font-bold tracking-tight">
              {isEditing
                ? `Editar Botella · ${editingBottle.numBot}`
                : 'Nuevo Ingreso a Almacén Malvinas'}
            </h2>
            <p className="text-xs text-sky-200 mt-0.5">
              {isEditing
                ? `Ubicación actual: ${editingBottle.ubicacion} · Item #${String(editingBottle.item).padStart(3, '0')}`
                : 'Los registros ingresan por defecto a la carpeta Almacén Malvinas.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={(e) => void handleSubmit(e)} className="overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Mode toggle when creating */}
          {!isEditing && (
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
              <span className="text-xs font-medium text-slate-600">Modalidad de registro</span>
              <div className="inline-flex p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setMultiMode(false)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    !multiMode
                      ? 'bg-white text-[#0B2545] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B2545]'
                  }`}
                >
                  Una botella
                </button>
                <button
                  type="button"
                  onClick={() => setMultiMode(true)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    multiMode
                      ? 'bg-white text-[#0B2545] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B2545]'
                  }`}
                >
                  Varias botellas (lote)
                </button>
              </div>
            </div>
          )}

          {/* Serial number(s) */}
          <div>
            <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
              {multiMode
                ? 'Códigos N° Botella (NUM_BOT) — uno por línea o separados por coma *'
                : 'N° Botella (NUM_BOT) *'}
            </label>
            {multiMode ? (
              <>
                <textarea
                  rows={3}
                  required
                  value={numBotMulti}
                  onChange={(e) => setNumBotMulti(e.target.value)}
                  placeholder={'KC12UU6\nJW15TQZ\nAR90KL2'}
                  className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
                />
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  {uniqueMultiSerials.length}{' '}
                  {uniqueMultiSerials.length === 1 ? 'botella detectada' : 'botellas detectadas'} en
                  este lote.
                </p>
              </>
            ) : (
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.numBot}
                value={numBotSingle}
                onChange={(e) => setNumBotSingle(e.target.value.toUpperCase())}
                placeholder="Ej. KC12UU6"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
              />
            )}
          </div>

          {/* Gas + Estado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
                Descripción (Gas) *
              </label>
              <select
                required
                value={descripcionGas}
                onChange={(e) => setDescripcionGas(e.target.value as GasType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
              >
                {GAS_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g} ({GAS_DISPLAY[g].formula})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
                Estado de Carga *
              </label>
              <div className="grid grid-cols-2 gap-2">
                {ESTADO_OPTIONS.map((est) => {
                  const selected = estadoCarga === est;
                  const isFull = est === EstadoCargaType.LLENO;
                  return (
                    <button
                      key={est}
                      type="button"
                      onClick={() => setEstadoCarga(est)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        selected
                          ? isFull
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-red-600 text-white border-red-600'
                          : isFull
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100'
                      }`}
                    >
                      {est}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Propietario + Proveedor editable */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
                Propietario *
              </label>
              <select
                required
                value={propietario}
                onChange={(e) => setPropietario(e.target.value as PropietarioType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
              >
                {PROPIETARIO_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#0B2545]">
                  Condición / Proveedor *
                </label>
                <button
                  type="button"
                  onClick={() => setAddingProvider((v) => !v)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#2563A8] hover:underline cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Nuevo proveedor
                </button>
              </div>
              {addingProvider ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.condicionProveedor}
                    value={newProviderName}
                    onChange={(e) => setNewProviderName(e.target.value.toUpperCase())}
                    placeholder="Nombre proveedor"
                    className="flex-1 min-w-0 px-3 py-2 text-sm uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveNewProvider()}
                    className="px-3 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] cursor-pointer whitespace-nowrap"
                  >
                    Añadir
                  </button>
                </div>
              ) : (
                <select
                  required
                  value={condicionProveedor}
                  onChange={(e) => setCondicionProveedor(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
                >
                  {providerOptions.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                  {!providerOptions.includes(condicionProveedor) && (
                    <option value={condicionProveedor}>{condicionProveedor}</option>
                  )}
                </select>
              )}
            </div>
          </div>

          {/* Dates & GRs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
                Fecha Ingreso a Obra *
              </label>
              <input
                type="date"
                required
                value={fechaIngresoObra}
                onChange={(e) => setFechaIngresoObra(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
                GR Ingreso Proveedor
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.grIngresoProveedor}
                value={grIngresoProveedor}
                onChange={(e) => setGrIngresoProveedor(e.target.value.toUpperCase())}
                placeholder="Ej. T001-004821"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
                GR Ingreso a Obra
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.grIngresoObra}
                value={grIngresoObra}
                onChange={(e) => setGrIngresoObra(e.target.value.toUpperCase())}
                placeholder="Ej. GR-MLV-0102"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
              />
            </div>
          </div>

          {/* Cost center + Pedido */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
                Centro de Costo
              </label>
              <input
                type="text"
                list="sepcon-cc-options"
                maxLength={BLUEPRINT_LIMITS.centroCosto}
                value={centroCosto}
                onChange={(e) => setCentroCosto(e.target.value.toUpperCase())}
                placeholder="Ej. 4000, 4000.03, 4000.04"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
              />
              <datalist id="sepcon-cc-options">
                <option value="4000" />
                <option value="4000.03" />
                <option value="4000.04" />
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">Pedido</label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.pedido}
                value={pedido}
                onChange={(e) => setPedido(e.target.value.toUpperCase())}
                placeholder="Ej. OC-2026-0814"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
              />
            </div>
          </div>

          {isEditing &&
            (editingBottle.ubicacion === UbicacionType.LIMA ||
              editingBottle.ubicacion === UbicacionType.PUCALLPA) && (
              <div>
                <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
                  GR Salida Malvinas *
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.grSalidaMalvinas}
                  value={grSalidaMalvinas}
                  onChange={(e) => setGrSalidaMalvinas(e.target.value.toUpperCase())}
                  placeholder="Ej. GR-SAL-0512"
                  className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
                />
              </div>
            )}

          <div>
            <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
              Observaciones (opcional)
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.observaciones}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Ej. Ingreso regular frente mecánico"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
            />
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isEditing
                ? 'Guardar cambios'
                : multiMode && uniqueMultiSerials.length > 1
                  ? `Registrar ${uniqueMultiSerials.length} botellas`
                  : 'Registrar ingreso'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
