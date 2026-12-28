import { useRef, useState, type ChangeEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, UploadCloud, X } from 'lucide-react';
import type { BackupPayload, BottleRecord } from '../types';
import { parseJsonBackupFile } from '../lib/movementAndBackupService';

interface RestoreBackupModalProps {
  open: boolean;
  existingBottles: BottleRecord[];
  onClose: () => void;
  onConfirmRestore: (
    payload: BackupPayload,
    skipDuplicates: boolean,
  ) => Promise<{ bottlesRestored: number; movementsRestored: number }>;
}

export function RestoreBackupModal({
  open,
  existingBottles,
  onClose,
  onConfirmRestore,
}: RestoreBackupModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [payload, setPayload] = useState<BackupPayload | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const reset = () => {
    setFileName(null);
    setPayload(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    setLoading(true);
    try {
      const parsed = await parseJsonBackupFile(file);
      setPayload(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo leer el respaldo JSON.');
      setPayload(null);
    } finally {
      setLoading(false);
    }
  };

  const existingSerials = new Set(existingBottles.map((b) => b.numBot.toUpperCase()));
  const duplicateCount = payload
    ? payload.bottles.filter((b) => existingSerials.has(b.numBot.toUpperCase())).length
    : 0;
  const bottlesToRestore = payload
    ? skipDuplicates
      ? payload.bottles.length - duplicateCount
      : payload.bottles.length
    : 0;

  const handleRestore = async () => {
    if (!payload) return;
    setRestoring(true);
    setError(null);
    try {
      await onConfirmRestore(payload, skipDuplicates);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al restaurar el respaldo.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restore-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#0B2545] text-white">
          <div>
            <h2 id="restore-modal-title" className="text-base font-bold tracking-tight">
              Restaurar Respaldo JSON
            </h2>
            <p className="text-xs text-sky-200 mt-0.5">
              Carga un archivo .json generado previamente por &ldquo;Respaldo JSON&rdquo;.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div
            onClick={() => inputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-[#0B2545] rounded-xl p-7 text-center cursor-pointer transition-colors"
          >
            <input
              ref={inputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            {loading ? (
              <div className="flex flex-col items-center gap-2 text-slate-600">
                <Loader2 className="w-6 h-6 animate-spin text-[#0B2545]" />
                <span className="text-xs font-medium">Validando respaldo...</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <UploadCloud className="w-7 h-7 text-[#0B2545]" />
                <div className="text-sm font-semibold text-[#0B2545]">
                  {fileName ?? 'Haz clic para seleccionar un archivo .json'}
                </div>
                <div className="text-xs text-slate-500">
                  Se validarán botellas, historial de movimientos y proveedores personalizados.
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {payload && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-emerald-800 font-bold">
                <CheckCircle2 className="w-4 h-4" />
                Respaldo válido listo para restaurar
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white border border-slate-200 rounded-lg py-2">
                  <div className="text-lg font-bold text-[#0B2545] tabular-nums">
                    {payload.bottles.length}
                  </div>
                  <div className="text-[10px] text-slate-500">Botellas</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg py-2">
                  <div className="text-lg font-bold text-[#0B2545] tabular-nums">
                    {payload.movements.length}
                  </div>
                  <div className="text-[10px] text-slate-500">Movimientos</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg py-2">
                  <div className="text-lg font-bold text-[#0B2545] tabular-nums">
                    {payload.customProviders.length}
                  </div>
                  <div className="text-[10px] text-slate-500">Proveedores</div>
                </div>
              </div>

              <div className="text-[11px] text-slate-500">
                Fecha de respaldo:{' '}
                <strong className="text-slate-700">
                  {new Date(payload.exportedAt).toLocaleString('es-PE')}
                </strong>
              </div>

              {duplicateCount > 0 && (
                <label className="flex items-center gap-2 pt-1 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Omitir {duplicateCount} botella(s) cuyo código ya existe en Firestore
                </label>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!payload || restoring || (bottlesToRestore === 0 && payload.movements.length === 0)}
              onClick={() => void handleRestore()}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] disabled:opacity-50 cursor-pointer"
            >
              {restoring && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Restaurar datos
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
