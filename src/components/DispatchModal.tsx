import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Clock, Loader2, Send, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  EstadoCargaType,
  UbicacionType,
  type BottleRecord,
  type DispatchInput,
} from '../types';

interface DispatchModalProps {
  bottles: BottleRecord[];
  onClose: () => void;
  onConfirm: (bottles: BottleRecord[], payload: DispatchInput) => Promise<void>;
}

export function DispatchModal({ bottles, onClose, onConfirm }: DispatchModalProps) {
  const [destino, setDestino] = useState<UbicacionType.LIMA | UbicacionType.PUCALLPA>(
    UbicacionType.LIMA,
  );
  const [grSalidaMalvinas, setGrSalidaMalvinas] = useState('');
  const [estadoCarga, setEstadoCarga] = useState<EstadoCargaType>(EstadoCargaType.VACIO);
  const [observaciones, setObservaciones] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (bottles.length === 0) return;
    setDestino(UbicacionType.LIMA);
    setGrSalidaMalvinas('');
    setEstadoCarga(EstadoCargaType.VACIO);
    setObservaciones('');
    setError(null);
  }, [bottles]);

  if (bottles.length === 0) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanGr = grSalidaMalvinas.trim().toUpperCase();
    if (!cleanGr) {
      setError('Ingresa la Guía de Remisión de Salida (GR Salida).');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(bottles, {
        destino,
        grSalidaMalvinas: cleanGr,
        estadoCarga,
        observaciones,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar el despacho.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dispatch-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#0B2545] text-white">
          <div>
            <h2 id="dispatch-modal-title" className="text-base font-bold tracking-tight">
              {bottles.length === 1
                ? `Despachar Botella · ${bottles[0].numBot}`
                : `Despachar ${bottles.length} Botellas`}
            </h2>
            <p className="text-xs text-sky-200 mt-0.5">
              Saldrá de Almacén Malvinas y pasará a la carpeta de destino.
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

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Selected summary */}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
              Botellas seleccionadas ({bottles.length})
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {bottles.map((b) => (
                <span
                  key={b.id}
                  className="text-xs font-mono font-semibold text-[#0B2545] bg-white border border-slate-200 px-2 py-0.5 rounded"
                >
                  {b.numBot} · {b.descripcionGas}
                </span>
              ))}
            </div>
          </div>

          {/* Step 1: Destino */}
          <div>
            <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
              1. Destino *
            </label>
            <div className="grid grid-cols-2 gap-3">
              {([UbicacionType.LIMA, UbicacionType.PUCALLPA] as const).map((dest) => {
                const active = destino === dest;
                return (
                  <button
                    key={dest}
                    type="button"
                    onClick={() => setDestino(dest)}
                    className={`py-2.5 px-4 rounded-lg text-sm font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0B2545] text-white border-[#0B2545]'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-[#0B2545]'
                    }`}
                  >
                    {dest}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: GR Salida */}
          <div>
            <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
              2. Guía de Remisión de Salida (GR Salida Malvinas) *
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={BLUEPRINT_LIMITS.grSalidaMalvinas}
              value={grSalidaMalvinas}
              onChange={(e) => setGrSalidaMalvinas(e.target.value.toUpperCase())}
              placeholder="Ej. GR-SAL-0548"
              className="w-full px-3 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
            />
          </div>

          {/* Step 3: Estado al salir */}
          <div>
            <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
              3. Estado al salir *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setEstadoCarga(EstadoCargaType.VACIO)}
                className={`py-2.5 px-4 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  estadoCarga === EstadoCargaType.VACIO
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100'
                }`}
              >
                VACÍO
              </button>
              <button
                type="button"
                onClick={() => setEstadoCarga(EstadoCargaType.LLENO)}
                className={`py-2.5 px-4 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  estadoCarga === EstadoCargaType.LLENO
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                LLENO
              </button>
            </div>
          </div>

          {/* Optional note */}
          <div>
            <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
              Observación de despacho (opcional)
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.observaciones}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Ej. Enviado para recarga o transferencia de frente"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
            />
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>La fecha y hora de salida se registrarán automáticamente al confirmar.</span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Confirmar despacho a {destino}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
