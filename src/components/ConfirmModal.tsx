import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { EstadoCargaType } from '../types';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  showReturnStateSelector?: boolean;
  onClose: () => void;
  onConfirm: (selectedEstado?: EstadoCargaType) => Promise<void>;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  danger = false,
  showReturnStateSelector = false,
  onClose,
  onConfirm,
}: ConfirmModalProps) {
  const [estado, setEstado] = useState<EstadoCargaType>(EstadoCargaType.LLENO);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleConfirm = async () => {
    setLoading(true);
    try {
      await onConfirm(showReturnStateSelector ? estado : undefined);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-[#0B2545]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">{description}</p>

          {showReturnStateSelector && (
            <div>
              <label className="block text-xs font-semibold text-[#0B2545] mb-1.5">
                Estado de carga al reingresar a Malvinas
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEstado(EstadoCargaType.LLENO)}
                  className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    estado === EstadoCargaType.LLENO
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  LLENO
                </button>
                <button
                  type="button"
                  onClick={() => setEstado(EstadoCargaType.VACIO)}
                  className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    estado === EstadoCargaType.VACIO
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-red-50 text-red-800 border-red-200'
                  }`}
                >
                  VACÍO
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleConfirm()}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg disabled:opacity-60 cursor-pointer ${
                danger
                  ? 'bg-red-700 hover:bg-red-800'
                  : 'bg-[#0B2545] hover:bg-[#13315C]'
              }`}
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
