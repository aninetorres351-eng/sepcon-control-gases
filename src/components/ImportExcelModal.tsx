import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import {
  EstadoCargaType,
  type ImportRowCandidate,
  type ImportValidationIssue,
} from '../types';
import { downloadExcelTemplate, parseExcelImport } from '../lib/excelService';

interface ImportExcelModalProps {
  open: boolean;
  existingSerials: Set<string>;
  onClose: () => void;
  onConfirmImport: (rows: ImportRowCandidate[]) => Promise<void>;
}

export function ImportExcelModal({
  open,
  existingSerials,
  onClose,
  onConfirmImport,
}: ImportExcelModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [validRows, setValidRows] = useState<ImportRowCandidate[]>([]);
  const [issues, setIssues] = useState<ImportValidationIssue[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const resetState = () => {
    setFileName(null);
    setValidRows([]);
    setIssues([]);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    setParsing(true);
    try {
      const result = await parseExcelImport(file, existingSerials);
      setValidRows(result.validRows);
      setIssues(result.issues);
    } catch (err) {
      setError(
        err instanceof Error
          ? `No se pudo leer el archivo Excel: ${err.message}`
          : 'Formato de archivo inválido. Utiliza un archivo .xlsx.',
      );
      setValidRows([]);
      setIssues([]);
    } finally {
      setParsing(false);
    }
  };

  const rowsToImport = skipDuplicates
    ? validRows.filter((r) => !r.isDuplicateInStock)
    : validRows;

  const duplicateCount = validRows.filter((r) => r.isDuplicateInStock).length;

  const handleImport = async () => {
    if (rowsToImport.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      await onConfirmImport(rowsToImport);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron importar los registros.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#0B2545] text-white shrink-0">
          <div>
            <h2 id="import-modal-title" className="text-base font-bold tracking-tight">
              Importar desde Excel (.xlsx)
            </h2>
            <p className="text-xs text-sky-200 mt-0.5">
              Carga masiva con validación automática de gas, códigos de serie y estado de carga.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-5">
          {/* Template download + upload trigger */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-[#F2F5FA] border border-slate-200">
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="w-5 h-5 text-[#0B2545] shrink-0" />
              <div>
                <div className="text-xs font-bold text-[#0B2545]">Plantilla oficial SEPCON</div>
                <div className="text-[11px] text-slate-600">
                  Incluye listas desplegables para Gas, Propietario, Proveedor y Estado.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void downloadExcelTemplate()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-[#0B2545] hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar plantilla
            </button>
          </div>

          <div
            onClick={() => inputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-[#0B2545] rounded-xl p-8 text-center transition-colors cursor-pointer bg-white"
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            {parsing ? (
              <div className="flex flex-col items-center gap-2 text-slate-600">
                <Loader2 className="w-7 h-7 animate-spin text-[#0B2545]" />
                <span className="text-sm font-medium">Analizando archivo Excel...</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Upload className="w-7 h-7 text-[#0B2545]" />
                <div className="text-sm font-semibold text-[#0B2545]">
                  {fileName ?? 'Haz clic para seleccionar tu archivo Excel (.xlsx)'}
                </div>
                <div className="text-xs text-slate-500">
                  Columnas reconocidas: GR Ing. Proveedor, Fecha Ingreso, GR Ing. Obra, Centro
                  Costo, Pedido, Descripción (Gas), NUM_BOT, Propietario, Proveedor, Estado,
                  Ubicación, GR Salida.
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          {/* Summary & preview */}
          {(validRows.length > 0 || issues.length > 0) && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4" />
                    {validRows.length} filas válidas
                  </span>
                  {issues.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                      <AlertTriangle className="w-4 h-4" />
                      {issues.length} con observaciones
                    </span>
                  )}
                </div>

                {duplicateCount > 0 && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={skipDuplicates}
                      onChange={(e) => setSkipDuplicates(e.target.checked)}
                      className="rounded border-slate-300 text-[#0B2545]"
                    />
                    Omitir {duplicateCount} duplicado(s) ya registrados
                  </label>
                )}
              </div>

              {issues.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 max-h-28 overflow-y-auto space-y-1 text-xs text-amber-900">
                  {issues.map((issue, idx) => (
                    <div key={`${issue.rowNumber}-${idx}`}>
                      <span className="font-mono font-semibold">Fila {issue.rowNumber}:</span>{' '}
                      {issue.reason}
                    </div>
                  ))}
                </div>
              )}

              {validRows.length > 0 && (
                <div className="border border-slate-200 rounded-lg overflow-hidden max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 text-slate-700 sticky top-0">
                      <tr>
                        <th className="py-2 px-3">Fila</th>
                        <th className="py-2 px-3">N° Botella</th>
                        <th className="py-2 px-3">Gas</th>
                        <th className="py-2 px-3">Propietario</th>
                        <th className="py-2 px-3">Proveedor</th>
                        <th className="py-2 px-3 text-center">Estado</th>
                        <th className="py-2 px-3">Ubicación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {validRows.slice(0, 50).map((row) => (
                        <tr
                          key={row.rowNumber}
                          className={
                            row.isDuplicateInStock && skipDuplicates
                              ? 'bg-slate-50 opacity-50 line-through'
                              : 'bg-white'
                          }
                        >
                          <td className="py-1.5 px-3 font-mono tabular-nums">{row.rowNumber}</td>
                          <td className="py-1.5 px-3 font-mono font-semibold text-[#0B2545]">
                            {row.numBot}
                          </td>
                          <td className="py-1.5 px-3">{row.descripcionGas}</td>
                          <td className="py-1.5 px-3">{row.propietario}</td>
                          <td className="py-1.5 px-3">{row.condicionProveedor}</td>
                          <td className="py-1.5 px-3 text-center">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                row.estadoCarga === EstadoCargaType.LLENO
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {row.estadoCarga}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 font-medium">{row.ubicacion}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={importing || rowsToImport.length === 0}
              onClick={() => void handleImport()}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] disabled:opacity-50 cursor-pointer"
            >
              {importing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Importar {rowsToImport.length} registro(s)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
