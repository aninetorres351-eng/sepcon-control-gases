import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  EstadoCargaType,
  GAS_DISPLAY,
  MOVEMENT_LIMITS,
  MovementType,
  UBICACION_DISPLAY,
  type BottleRecord,
  type MovementRecord,
} from '../types';
import { formatTimestampDisplay } from '../lib/bottleService';
import {
  compressImageFileToDataUrl,
  sanitizeHttpUrl,
} from '../lib/movementAndBackupService';

const MOVEMENT_BADGE: Record<MovementType, { label: string; cls: string }> = {
  [MovementType.INGRESO]: {
    label: 'INGRESO',
    cls: 'bg-sky-100 text-sky-900 border border-sky-300',
  },
  [MovementType.DESPACHO]: {
    label: 'DESPACHO',
    cls: 'bg-orange-100 text-orange-900 border border-orange-300',
  },
  [MovementType.REINGRESO]: {
    label: 'REINGRESO',
    cls: 'bg-teal-100 text-teal-900 border border-teal-300',
  },
  [MovementType.EDICION]: {
    label: 'EDICIÓN',
    cls: 'bg-slate-100 text-slate-800 border border-slate-300',
  },
  [MovementType.ADJUNTOS]: {
    label: 'GR / FOTO',
    cls: 'bg-purple-100 text-purple-900 border border-purple-300',
  },
};

interface MovementHistoryPanelProps {
  bottles: BottleRecord[];
  movements: MovementRecord[];
  onOpenBottleAttachments: (bottle: BottleRecord) => void;
  onCreateAttachmentRecord: (
    bottle: BottleRecord,
    data: { grNumero: string; documentoUrl: string; fotoData: string; observaciones: string },
  ) => Promise<void>;
  onUpdateMovementAttachments: (
    movementId: string,
    data: { grNumero: string; documentoUrl: string; fotoData: string; observaciones: string },
  ) => Promise<void>;
}

export function MovementHistoryPanel({
  bottles,
  movements,
  onOpenBottleAttachments,
  onCreateAttachmentRecord,
  onUpdateMovementAttachments,
}: MovementHistoryPanelProps) {
  const [filterType, setFilterType] = useState<MovementType | 'ALL'>('ALL');
  const [filterTerm, setFilterTerm] = useState('');

  const [previewMovement, setPreviewMovement] = useState<MovementRecord | null>(null);
  const [attachModalOpen, setAttachModalOpen] = useState(false);
  const [editingMovement, setEditingMovement] = useState<MovementRecord | null>(null);
  const [selectedBottleId, setSelectedBottleId] = useState('');
  const [grNumero, setGrNumero] = useState('');
  const [documentoUrl, setDocumentoUrl] = useState('');
  const [fotoData, setFotoData] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [processingImg, setProcessingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const visibleMovements = useMemo(() => {
    const term = filterTerm.trim().toUpperCase();
    return movements.filter((m) => {
      if (filterType !== 'ALL' && m.tipo !== filterType) return false;
      if (term) {
        const hay = `${m.numBot} ${m.grNumero} ${m.descripcionGas} ${m.observaciones}`.toUpperCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [movements, filterType, filterTerm]);

  const openNewAttachment = () => {
    const first = bottles[0];
    if (first) {
      onOpenBottleAttachments(first);
      return;
    }
    setEditingMovement(null);
    setSelectedBottleId('');
    setGrNumero('');
    setDocumentoUrl('');
    setFotoData('');
    setObservaciones('');
    setError(null);
    setAttachModalOpen(true);
  };

  const openEditAttachment = (mov: MovementRecord) => {
    setEditingMovement(mov);
    setSelectedBottleId(mov.bottleId);
    setGrNumero(mov.grNumero);
    setDocumentoUrl(mov.documentoUrl);
    setFotoData(mov.fotoData);
    setObservaciones(mov.observaciones);
    setError(null);
    setAttachModalOpen(true);
  };

  const handlePhotoSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setProcessingImg(true);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setFotoData(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la imagen.');
    } finally {
      setProcessingImg(false);
      e.target.value = '';
    }
  };

  const handleSaveAttachment = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editingMovement) {
        await onUpdateMovementAttachments(editingMovement.id, {
          grNumero,
          documentoUrl,
          fotoData,
          observaciones,
        });
      } else {
        const bottle = bottles.find((b) => b.id === selectedBottleId);
        if (!bottle) {
          setError('Selecciona una botella válida.');
          return;
        }
        await onCreateAttachmentRecord(bottle, {
          grNumero,
          documentoUrl,
          fotoData,
          observaciones,
        });
      }
      setAttachModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el adjunto.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-blue-950">
            Historial Completo de Movimientos, Guías de Remisión (GR) y Fotos
          </h2>
          <p className="text-[11px] text-slate-600 mt-0.5">
            Registro cronológico de ingresos, despachos, reingresos y documentos adjuntos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={filterTerm}
            onChange={(e) => setFilterTerm(e.target.value)}
            placeholder="Filtrar N° Botella o GR..."
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-900"
          />

          <select
            aria-label="Filtrar tipo de movimiento"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as MovementType | 'ALL')}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-900"
          >
            <option value="ALL">Todos los tipos</option>
            {Object.values(MovementType).map((t) => (
              <option key={t} value={t}>
                {MOVEMENT_BADGE[t].label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={bottles.length === 0}
            onClick={openNewAttachment}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-950 text-white text-xs font-semibold hover:bg-blue-900 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Adjuntar GR / Foto
          </button>
        </div>
      </div>

      <div className="overflow-x-auto warehouse-scroll">
        <table className="w-full min-w-[920px] text-left border-collapse text-xs">
          <thead>
            <tr className="bg-blue-950 text-white text-[10px] font-bold uppercase tracking-wide">
              <th className="py-2.5 px-3">Fecha / Hora</th>
              <th className="py-2.5 px-3">Tipo</th>
              <th className="py-2.5 px-3 text-yellow-300">N° Botella</th>
              <th className="py-2.5 px-3">Gas</th>
              <th className="py-2.5 px-3">Movimiento (Origen → Destino)</th>
              <th className="py-2.5 px-3 text-center">Estado</th>
              <th className="py-2.5 px-3">Guía de Remisión (GR)</th>
              <th className="py-2.5 px-3">Adjuntos</th>
              <th className="py-2.5 px-3">Observaciones</th>
              <th className="py-2.5 px-3 text-right">Vista</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleMovements.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-8 text-center text-slate-400">
                  {movements.length === 0
                    ? 'Aún no hay movimientos registrados. Cada ingreso, despacho o adjunto GR aparecerá aquí.'
                    : 'Sin movimientos que coincidan con el filtro.'}
                </td>
              </tr>
            ) : (
              visibleMovements.map((m) => {
                const badge = MOVEMENT_BADGE[m.tipo];
                const gasMeta = GAS_DISPLAY[m.descripcionGas];
                const locMeta = UBICACION_DISPLAY[m.ubicacionDestino];
                const hasAttachment = Boolean(m.documentoUrl || m.fotoData);
                return (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 tabular-nums whitespace-nowrap text-slate-600">
                      {formatTimestampDisplay(m.createdAt)}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-blue-950 whitespace-nowrap">
                      {m.numBot}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${gasMeta.badgeClass}`}
                      >
                        {m.descripcionGas}
                      </span>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className="text-slate-500">{m.ubicacionOrigen || 'PROVEEDOR'}</span>
                      <span className="mx-1.5 text-slate-400">→</span>
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${locMeta.badgeClass}`}
                      >
                        {m.ubicacionDestino}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          m.estadoCarga === EstadoCargaType.LLENO
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-red-100 text-red-800 border border-red-200'
                        }`}
                      >
                        {m.estadoCarga}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold text-blue-950 whitespace-nowrap">
                      {m.grNumero || '—'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {m.documentoUrl && (
                          <a
                            href={sanitizeHttpUrl(m.documentoUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-semibold hover:bg-blue-100"
                          >
                            <FileText className="w-3 h-3" />
                            GR PDF
                          </a>
                        )}
                        {m.fotoData && (
                          <button
                            type="button"
                            onClick={() => setPreviewMovement(m)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold hover:bg-emerald-100 cursor-pointer"
                          >
                            <ImageIcon className="w-3 h-3" />
                            Foto
                          </button>
                        )}
                        {!hasAttachment && <span className="text-slate-300 text-[11px]">Sin adjunto</span>}
                      </div>
                    </td>
                    <td className="py-2 px-3 max-w-[200px] truncate text-slate-600" title={m.observaciones}>
                      {m.observaciones || '—'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewMovement(m)}
                          title="Ver detalle y vista previa"
                          className="p-1.5 rounded text-slate-500 hover:text-blue-950 hover:bg-slate-200/70 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const matched = bottles.find(
                              (b) => b.id === m.bottleId || b.numBot.toUpperCase() === m.numBot.toUpperCase(),
                            );
                            if (matched) onOpenBottleAttachments(matched);
                            else openEditAttachment(m);
                          }}
                          title="Ver o adjuntar GR / Foto (subcolección bajo demanda)"
                          className="p-1.5 rounded text-sky-700 hover:text-blue-950 hover:bg-sky-100 cursor-pointer"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Preview Lightbox Modal */}
      {previewMovement && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-3.5 bg-blue-950 text-white">
              <div>
                <h3 className="text-sm font-bold">
                  Detalle de Movimiento · {previewMovement.numBot}
                </h3>
                <p className="text-[11px] text-sky-200">
                  {formatTimestampDisplay(previewMovement.createdAt)} ·{' '}
                  {MOVEMENT_BADGE[previewMovement.tipo].label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMovement(null)}
                className="p-1 rounded text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-500">N° Botella</span>
                  <div className="font-mono font-bold text-blue-950">{previewMovement.numBot}</div>
                </div>
                <div>
                  <span className="text-slate-500">Gas</span>
                  <div className="font-bold">{previewMovement.descripcionGas}</div>
                </div>
                <div>
                  <span className="text-slate-500">GR Asociada</span>
                  <div className="font-mono font-bold">{previewMovement.grNumero || '—'}</div>
                </div>
                <div>
                  <span className="text-slate-500">Origen</span>
                  <div className="font-semibold">{previewMovement.ubicacionOrigen || 'PROVEEDOR'}</div>
                </div>
                <div>
                  <span className="text-slate-500">Destino</span>
                  <div className="font-semibold">{previewMovement.ubicacionDestino}</div>
                </div>
                <div>
                  <span className="text-slate-500">Estado</span>
                  <div className="font-bold">{previewMovement.estadoCarga}</div>
                </div>
              </div>

              {previewMovement.observaciones && (
                <div>
                  <div className="font-semibold text-slate-700 mb-1">Observaciones</div>
                  <p className="text-slate-600 bg-slate-50 rounded-lg p-3 border border-slate-100">
                    {previewMovement.observaciones}
                  </p>
                </div>
              )}

              {previewMovement.documentoUrl && (
                <a
                  href={sanitizeHttpUrl(previewMovement.documentoUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 font-bold hover:bg-blue-100"
                >
                  <ExternalLink className="w-4 h-4" />
                  Abrir Guía de Remisión (PDF / Enlace externo)
                </a>
              )}

              {previewMovement.fotoData && (
                <div className="space-y-1.5">
                  <div className="font-semibold text-slate-700">Foto adjunta</div>
                  <div className="rounded-lg border border-slate-200 overflow-hidden bg-slate-100 flex items-center justify-center">
                    <img
                      src={previewMovement.fotoData}
                      alt={`Foto de guía o cilindro ${previewMovement.numBot}`}
                      className="max-h-[420px] w-auto object-contain"
                    />
                  </div>
                </div>
              )}

              {!previewMovement.documentoUrl && !previewMovement.fotoData && (
                <div className="p-4 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-center text-slate-500">
                  No hay enlaces ni fotos adjuntas en este movimiento.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    const m = previewMovement;
                    setPreviewMovement(null);
                    openEditAttachment(m);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-blue-950 hover:bg-slate-50 cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  Editar adjuntos
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMovement(null)}
                  className="px-4 py-2 rounded-lg bg-blue-950 text-white text-xs font-semibold hover:bg-blue-900 cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Attach GR Link / Photo Modal */}
      {attachModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-blue-950 text-white">
              <h3 className="text-sm font-bold">
                {editingMovement
                  ? `Adjuntar GR / Foto · ${editingMovement.numBot}`
                  : 'Registrar Guía de Remisión / Foto'}
              </h3>
              <button
                type="button"
                onClick={() => setAttachModalOpen(false)}
                className="p-1 rounded text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveAttachment(e)} className="p-5 space-y-4 text-xs">
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {!editingMovement && (
                <div>
                  <label className="block font-semibold text-blue-950 mb-1">Botella *</label>
                  <select
                    required
                    value={selectedBottleId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedBottleId(nextId);
                      const b = bottles.find((x) => x.id === nextId);
                      if (b && !grNumero) {
                        setGrNumero(b.grSalidaMalvinas || b.grIngresoObra || b.grIngresoProveedor);
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {bottles.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.numBot} — {b.descripcionGas} ({b.ubicacion})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-blue-950 mb-1">
                  Número de Guía de Remisión (GR)
                </label>
                <input
                  type="text"
                  maxLength={MOVEMENT_LIMITS.grNumero}
                  value={grNumero}
                  onChange={(e) => setGrNumero(e.target.value.toUpperCase())}
                  placeholder="Ej. GR-SAL-0512 o T001-004821"
                  className="w-full px-3 py-2 font-mono uppercase border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-blue-950 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Link2 className="w-3.5 h-3.5" /> Enlace a PDF / Drive / SharePoint (opcional)
                  </span>
                </label>
                <input
                  type="url"
                  maxLength={MOVEMENT_LIMITS.documentoUrl}
                  value={documentoUrl}
                  onChange={(e) => setDocumentoUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-blue-950 mb-1">
                  Foto de la Guía o Cilindro (auto-compresión JPEG máx. 1000 px, 65%, &lt; 120 KB)
                </label>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handlePhotoSelect(e)}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={processingImg}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-blue-950 font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    {processingImg ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5" />
                    )}
                    {fotoData ? 'Cambiar foto' : 'Subir foto'}
                  </button>
                  {fotoData && (
                    <button
                      type="button"
                      onClick={() => setFotoData('')}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Quitar
                    </button>
                  )}
                </div>

                {fotoData && (
                  <div className="mt-2 border border-slate-200 rounded-lg overflow-hidden bg-slate-50 p-1">
                    <img
                      src={fotoData}
                      alt="Vista previa adjunto"
                      className="max-h-40 mx-auto object-contain rounded"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-blue-950 mb-1">Observaciones</label>
                <input
                  type="text"
                  maxLength={MOVEMENT_LIMITS.observaciones}
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  placeholder="Detalle adicional de la guía o evidencia"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAttachModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || processingImg}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-950 text-white font-semibold hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Guardar adjunto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
