import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type MutableRefObject } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ADJUNTO_LIMITS,
  type AdjuntoFileType,
  type BottleAdjuntoRecord,
  type BottleRecord,
} from '../types';
import { formatTimestampDisplay } from '../lib/bottleService';
import {
  compressGuideImage,
  dataUrlToBlobUrl,
  deleteBottleAdjunto,
  fetchBottleAdjuntos,
  formatFileSize,
  resolveAdjuntoDataUrl,
  sanitizeExternalUrl,
  saveBottleAdjunto,
  validateAndReadPdfFile,
  type CompressedImageResult,
  type PdfValidationResult,
} from '../lib/adjuntoService';

interface BottleAttachmentsModalProps {
  bottle: BottleRecord | null;
  currentUserId: string;
  cacheRef: MutableRefObject<Map<string, BottleAdjuntoRecord[]>>;
  onClose: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onAttachmentSaved?: (
    bottle: BottleRecord,
    info: { grNumero: string; tipoArchivo: AdjuntoFileType; documentoUrl: string; nombreArchivo: string },
  ) => Promise<void>;
}

export function BottleAttachmentsModal({
  bottle,
  currentUserId,
  cacheRef,
  onClose,
  onNotify,
  onAttachmentSaved,
}: BottleAttachmentsModalProps) {
  const [adjuntos, setAdjuntos] = useState<BottleAdjuntoRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add form state
  const [mode, setMode] = useState<AdjuntoFileType>('IMAGE');
  const [grNumero, setGrNumero] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [documentoUrl, setDocumentoUrl] = useState('');
  const [compressedImg, setCompressedImg] = useState<CompressedImageResult | null>(null);
  const [pdfFile, setPdfFile] = useState<PdfValidationResult | null>(null);
  const [processingFile, setProcessingFile] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Inline viewer state
  const [activePreview, setActivePreview] = useState<BottleAdjuntoRecord | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string>('');
  const [loadingPreview, setLoadingPreview] = useState(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const clearPreviewBlob = () => {
    setPreviewBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
  };

  useEffect(() => {
    return () => {
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    };
  }, [previewBlobUrl]);

  const loadAdjuntos = async (targetBottle: BottleRecord, forceServer = false) => {
    if (!forceServer && cacheRef.current.has(targetBottle.id)) {
      setAdjuntos(cacheRef.current.get(targetBottle.id) ?? []);
      setListError(null);
      return;
    }

    setLoadingList(true);
    setListError(null);
    try {
      const items = await fetchBottleAdjuntos(targetBottle.id);
      cacheRef.current.set(targetBottle.id, items);
      setAdjuntos(items);
    } catch {
      setListError('No se pudieron cargar los adjuntos de esta botella.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (!bottle) {
      setAdjuntos([]);
      setActivePreview(null);
      setPreviewDataUrl('');
      clearPreviewBlob();
      return;
    }
    setShowAddForm(false);
    setFormError(null);
    setCompressedImg(null);
    setPdfFile(null);
    setDocumentoUrl('');
    setObservaciones('');
    setGrNumero(bottle.grSalidaMalvinas || bottle.grIngresoObra || bottle.grIngresoProveedor || '');
    setActivePreview(null);
    setPreviewDataUrl('');
    clearPreviewBlob();
    void loadAdjuntos(bottle, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bottle?.id]);

  if (!bottle) return null;

  const resetForm = () => {
    setCompressedImg(null);
    setPdfFile(null);
    setDocumentoUrl('');
    setObservaciones('');
    setFormError(null);
    setGrNumero(bottle.grSalidaMalvinas || bottle.grIngresoObra || bottle.grIngresoProveedor || '');
  };

  const handleImagePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setProcessingFile(true);
    try {
      const result = await compressGuideImage(file);
      setCompressedImg(result);
    } catch (err) {
      setCompressedImg(null);
      setFormError(err instanceof Error ? err.message : 'No se pudo comprimir la imagen.');
    } finally {
      setProcessingFile(false);
      e.target.value = '';
    }
  };

  const handlePdfPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setProcessingFile(true);
    try {
      const validated = await validateAndReadPdfFile(file);
      setPdfFile(validated);
    } catch (err) {
      setPdfFile(null);
      setFormError(err instanceof Error ? err.message : 'El archivo PDF no cumple el límite.');
    } finally {
      setProcessingFile(false);
      e.target.value = '';
    }
  };

  const handleOpenPreview = async (item: BottleAdjuntoRecord) => {
    clearPreviewBlob();
    setPreviewDataUrl('');
    setActivePreview(item);

    if (item.tipoArchivo === 'URL') {
      return;
    }

    setLoadingPreview(true);
    try {
      const fullDataUrl = await resolveAdjuntoDataUrl(item);
      if (!fullDataUrl) {
        onNotify('error', 'No se encontró el contenido del archivo adjunto.');
        return;
      }
      if (item.tipoArchivo === 'PDF') {
        const blobUrl = dataUrlToBlobUrl(fullDataUrl, 'application/pdf');
        setPreviewBlobUrl(blobUrl);
        setPreviewDataUrl(fullDataUrl);
      } else {
        setPreviewDataUrl(fullDataUrl);
      }
    } catch {
      onNotify('error', 'Error al descargar el archivo adjunto.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (mode === 'IMAGE' && !compressedImg) {
      setFormError('Selecciona o toma una foto de la Guía de Remisión o cilindro.');
      return;
    }
    if (mode === 'PDF' && !pdfFile) {
      setFormError('Selecciona un archivo PDF válido (máximo 800 KB).');
      return;
    }
    if (mode === 'URL' && !documentoUrl.trim()) {
      setFormError('Pega el enlace de Google Drive, OneDrive o SharePoint.');
      return;
    }

    setSaving(true);
    try {
      const fileName =
        mode === 'IMAGE'
          ? `foto_${bottle.numBot.toLowerCase()}.jpg`
          : mode === 'PDF'
            ? (pdfFile?.nombreArchivo ?? 'guia.pdf')
            : 'enlace_drive';

      await saveBottleAdjunto(currentUserId, {
        bottleId: bottle.id,
        numBot: bottle.numBot,
        tipoArchivo: mode,
        nombreArchivo: fileName,
        mimeType:
          mode === 'IMAGE' ? 'image/jpeg' : mode === 'PDF' ? 'application/pdf' : 'text/uri-list',
        sizeBytes:
          mode === 'IMAGE'
            ? (compressedImg?.sizeBytes ?? 0)
            : mode === 'PDF'
              ? (pdfFile?.sizeBytes ?? 0)
              : 0,
        grNumero,
        documentoUrl: mode === 'URL' ? documentoUrl : '',
        dataUrl: mode === 'IMAGE' ? compressedImg?.dataUrl : mode === 'PDF' ? pdfFile?.dataUrl : '',
        observaciones,
      });

      if (onAttachmentSaved) {
        await onAttachmentSaved(bottle, {
          grNumero,
          tipoArchivo: mode,
          documentoUrl: mode === 'URL' ? sanitizeExternalUrl(documentoUrl) : '',
          nombreArchivo: fileName,
        });
      }

      onNotify('success', `Adjunto guardado en ${bottle.numBot} (subcolección bajo demanda).`);
      resetForm();
      setShowAddForm(false);
      await loadAdjuntos(bottle, true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el adjunto.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: BottleAdjuntoRecord) => {
    setDeletingId(item.id);
    try {
      await deleteBottleAdjunto(item);
      if (activePreview?.id === item.id) {
        setActivePreview(null);
        clearPreviewBlob();
        setPreviewDataUrl('');
      }
      const next = adjuntos.filter((a) => a.id !== item.id);
      setAdjuntos(next);
      cacheRef.current.set(bottle.id, next);
      onNotify('success', 'Adjunto eliminado correctamente.');
    } catch {
      onNotify('error', 'No se pudo eliminar el adjunto.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bottle-attachments-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-blue-950 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <Paperclip className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="bottle-attachments-title" className="text-sm font-bold truncate">
                Guías de Remisión y Fotos · {bottle.numBot}
              </h2>
              <p className="text-[11px] text-sky-200 truncate">
                {bottle.descripcionGas} · {bottle.ubicacion} · Carga bajo demanda (ahorro de cuota)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loadingList}
              onClick={() => void loadAdjuntos(bottle, true)}
              title="Actualizar desde Firebase"
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Action bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="text-slate-600">
              <strong className="text-blue-950">{adjuntos.length}</strong>{' '}
              {adjuntos.length === 1 ? 'archivo adjunto' : 'archivos adjuntos'} para este cilindro
            </div>
            <button
              type="button"
              onClick={() => {
                setShowAddForm((v) => !v);
                setFormError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-950 text-white text-xs font-bold hover:bg-blue-900 cursor-pointer"
            >
              {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {showAddForm ? 'Cerrar formulario' : 'Adjuntar Guía / Foto'}
            </button>
          </div>

          {/* Add New Attachment Form */}
          {showAddForm && (
            <form
              onSubmit={(e) => void handleSave(e)}
              className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5"
            >
              {/* Mode selector */}
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-white border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMode('IMAGE');
                    setFormError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-md font-bold text-[11px] transition-colors cursor-pointer ${
                    mode === 'IMAGE'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Foto (&lt;120 KB)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('PDF');
                    setFormError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-md font-bold text-[11px] transition-colors cursor-pointer ${
                    mode === 'PDF'
                      ? 'bg-red-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  PDF (máx. 800 KB)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('URL');
                    setFormError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-md font-bold text-[11px] transition-colors cursor-pointer ${
                    mode === 'URL'
                      ? 'bg-sky-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Enlace Drive (0 KB)
                </button>
              </div>

              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <p className="leading-relaxed">{formError}</p>
                    {mode === 'PDF' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('URL');
                          setFormError(null);
                        }}
                        className="inline-flex items-center gap-1 font-bold text-sky-800 hover:underline cursor-pointer"
                      >
                        <Link2 className="w-3 h-3" />
                        Cambiar a Enlace de Google Drive / OneDrive
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-blue-950 mb-1">
                    N° Guía de Remisión (GR)
                  </label>
                  <input
                    type="text"
                    maxLength={ADJUNTO_LIMITS.grNumero}
                    value={grNumero}
                    onChange={(e) => setGrNumero(e.target.value.toUpperCase())}
                    placeholder="Ej. GR-SAL-0512 o T001-004821"
                    className="w-full px-3 py-2 font-mono uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-blue-950 mb-1">Observaciones</label>
                  <input
                    type="text"
                    maxLength={ADJUNTO_LIMITS.observaciones}
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    placeholder="Ej. Guía firmada en recepción Malvinas"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-950"
                  />
                </div>
              </div>

              {/* IMAGE MODE */}
              {mode === 'IMAGE' && (
                <div className="space-y-2.5">
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleImagePick(e)}
                    className="hidden"
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => void handleImagePick(e)}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={processingFile}
                      onClick={() => cameraInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Tomar foto
                    </button>
                    <button
                      type="button"
                      disabled={processingFile}
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-blue-950 font-semibold hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
                    >
                      {processingFile ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      Elegir imagen
                    </button>
                    <span className="text-[11px] text-slate-500">
                      Auto-compresión JPEG máx. 1000 px · 65% · &lt; 120 KB
                    </span>
                  </div>

                  {compressedImg && (
                    <div className="bg-white border border-emerald-200 rounded-lg p-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-800 font-semibold">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Comprimida: {formatFileSize(compressedImg.sizeBytes)} (antes{' '}
                          {formatFileSize(compressedImg.originalBytes)})
                        </span>
                        <span className="font-mono text-emerald-700">
                          {compressedImg.width}×{compressedImg.height} px · JPEG{' '}
                          {compressedImg.quality}%
                        </span>
                      </div>
                      <img
                        src={compressedImg.dataUrl}
                        alt="Vista previa comprimida"
                        className="max-h-40 mx-auto rounded object-contain border border-slate-100"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* PDF MODE */}
              {mode === 'PDF' && (
                <div className="space-y-2.5">
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => void handlePdfPick(e)}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={processingFile}
                      onClick={() => pdfInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-700 text-white font-semibold hover:bg-red-800 disabled:opacity-60 cursor-pointer"
                    >
                      {processingFile ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" />
                      )}
                      Seleccionar PDF
                    </button>
                    <span className="text-[11px] text-slate-500">
                      Límite máximo directo: <strong>800 KB</strong>. Para archivos mayores, usa
                      enlace de Google Drive.
                    </span>
                  </div>

                  {pdfFile && (
                    <div className="flex items-center justify-between gap-2 bg-white border border-emerald-200 rounded-lg px-3 py-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 truncate">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{pdfFile.nombreArchivo}</span>
                      </span>
                      <span className="font-mono font-bold text-emerald-700 shrink-0">
                        {formatFileSize(pdfFile.sizeBytes)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* URL MODE */}
              {mode === 'URL' && (
                <div className="space-y-1.5">
                  <label className="block font-semibold text-blue-950">
                    Enlace externo (Google Drive, OneDrive, SharePoint) *
                  </label>
                  <input
                    type="url"
                    required
                    maxLength={ADJUNTO_LIMITS.documentoUrl}
                    value={documentoUrl}
                    onChange={(e) => setDocumentoUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-sky-700"
                  />
                  <p className="text-[11px] text-sky-800">
                    Peso cero en Firestore: ideal para PDFs escaneados de varias páginas.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    resetForm();
                    setShowAddForm(false);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || processingFile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-950 text-white font-bold hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Guardar adjunto
                </button>
              </div>
            </form>
          )}

          {listError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{listError}</span>
            </div>
          )}

          {/* Attachments List */}
          {loadingList ? (
            <div className="py-10 flex items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Cargando adjuntos de {bottle.numBot}...
            </div>
          ) : adjuntos.length === 0 ? (
            <div className="py-10 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl">
              <Paperclip className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="font-bold text-blue-950">Sin guías ni fotos guardadas</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Haz clic en <strong>Adjuntar Guía / Foto</strong> para subir una foto comprimida,
                un PDF (máx. 800 KB) o un enlace de Google Drive.
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {adjuntos.map((item) => {
                const isSelected = activePreview?.id === item.id;
                const badgeCls =
                  item.tipoArchivo === 'IMAGE'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : item.tipoArchivo === 'PDF'
                      ? 'bg-red-50 text-red-800 border-red-300'
                      : 'bg-sky-50 text-sky-900 border-sky-300';
                const label =
                  item.tipoArchivo === 'IMAGE'
                    ? 'FOTO JPEG'
                    : item.tipoArchivo === 'PDF'
                      ? 'PDF'
                      : 'ENLACE DRIVE';

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 flex flex-col gap-2 transition-colors ${
                      isSelected
                        ? 'border-blue-900 bg-sky-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${badgeCls}`}
                      >
                        {item.tipoArchivo === 'IMAGE' && <ImageIcon className="w-3 h-3" />}
                        {item.tipoArchivo === 'PDF' && <FileText className="w-3 h-3" />}
                        {item.tipoArchivo === 'URL' && <Link2 className="w-3 h-3" />}
                        {label}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {item.tipoArchivo === 'URL' ? '0 KB' : formatFileSize(item.sizeBytes)}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="font-mono font-bold text-blue-950 truncate">
                        {item.grNumero || item.nombreArchivo || 'Sin GR'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {formatTimestampDisplay(item.createdAt)}
                        {item.observaciones ? ` · ${item.observaciones}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pt-1 mt-auto">
                      {item.tipoArchivo === 'URL' ? (
                        <a
                          href={sanitizeExternalUrl(item.documentoUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-700 text-white font-semibold hover:bg-sky-800 text-[11px]"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Abrir enlace
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleOpenPreview(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-950 text-white font-semibold hover:bg-blue-900 text-[11px] cursor-pointer"
                        >
                          {item.tipoArchivo === 'PDF' ? (
                            <FileText className="w-3 h-3" />
                          ) : (
                            <ImageIcon className="w-3 h-3" />
                          )}
                          Ver archivo
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => void handleDelete(item)}
                        aria-label="Eliminar adjunto"
                        title="Eliminar adjunto"
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                      >
                        {deletingId === item.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Preview Area */}
          {activePreview && activePreview.tipoArchivo !== 'URL' && (
            <div className="border border-slate-300 rounded-xl overflow-hidden bg-slate-100">
              <div className="bg-slate-800 text-white px-4 py-2 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold truncate">
                  Vista previa: {activePreview.grNumero || activePreview.nombreArchivo} (
                  {formatFileSize(activePreview.sizeBytes)})
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {(previewBlobUrl || previewDataUrl) && (
                    <a
                      href={previewBlobUrl || previewDataUrl}
                      download={activePreview.nombreArchivo || 'adjunto_sepcon'}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 font-semibold"
                    >
                      <Download className="w-3 h-3" />
                      Descargar
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActivePreview(null);
                      clearPreviewBlob();
                      setPreviewDataUrl('');
                    }}
                    className="p-1 text-white/75 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {loadingPreview ? (
                <div className="py-12 flex items-center justify-center gap-2 text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Descargando archivo bajo demanda...
                </div>
              ) : activePreview.tipoArchivo === 'IMAGE' && previewDataUrl ? (
                <div className="p-3 flex justify-center">
                  <img
                    src={previewDataUrl}
                    alt={`Guía o cilindro ${bottle.numBot}`}
                    className="max-h-[420px] w-auto object-contain rounded"
                  />
                </div>
              ) : activePreview.tipoArchivo === 'PDF' && previewBlobUrl ? (
                <iframe
                  src={previewBlobUrl}
                  title={activePreview.nombreArchivo || 'PDF Guía de Remisión'}
                  className="w-full h-[460px] bg-white"
                />
              ) : null}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-blue-950 text-white text-xs font-bold hover:bg-blue-900 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
