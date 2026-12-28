import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Download,
  FileText,
  Loader2,
  Menu,
  Plus,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { FolderTab } from '../types';
import {
  clearLogoImage,
  PLUSPETROL_LOGO_STORAGE_KEY,
  PluspetrolLogoMark,
  saveLogoImage,
  SEPCON_LOGO_STORAGE_KEY,
  SepconLogoMark,
  useBrandLogos,
} from './BrandLogos';

const FOLDER_BANNER_TITLE: Record<FolderTab, string> = {
  [FolderTab.MALVINAS]: 'CONTROL DE BOTELLAS DE GASES COMPRIMIDOS - ALMACÉN MALVINAS',
  [FolderTab.LIMA]: 'CONTROL DE BOTELLAS DE GASES COMPRIMIDOS - DESPACHADOS A LIMA',
  [FolderTab.PUCALLPA]: 'CONTROL DE BOTELLAS DE GASES COMPRIMIDOS - DESPACHADOS A PUCALLPA',
  [FolderTab.CONSOLIDADO]: 'CONTROL DE BOTELLAS DE GASES COMPRIMIDOS - CONSOLIDADO GENERAL',
  [FolderTab.GERENCIAL]: 'DASHBOARD GERENCIAL - BOTELLAS DE GASES COMPRIMIDOS',
  [FolderTab.USUARIOS]: 'GESTIÓN DE CUENTAS DE USUARIO - SEPCON',
};

interface InstitutionalHeaderProps {
  activeFolder: FolderTab;
  folderCounts: Record<FolderTab, number>;
  exporting: boolean;
  onOpenMobileMenu: () => void;
  onExport: (scope: FolderTab) => Promise<void>;
  onOpenPdfPreview: () => void;
  onNewEntry: () => void;
}

function getLongSpanishDate(): string {
  return new Date().toLocaleDateString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function InstitutionalHeader({
  activeFolder,
  folderCounts,
  exporting,
  onOpenMobileMenu,
  onExport,
  onOpenPdfPreview,
  onNewEntry,
}: InstitutionalHeaderProps) {
  const [dateText, setDateText] = useState<string>(() => getLongSpanishDate());
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const { sepconLogo, pluspetrolLogo } = useBrandLogos();
  const sepconInputRef = useRef<HTMLInputElement | null>(null);
  const pluspetrolInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDateText(getLongSpanishDate());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>, storageKey: string) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 2_000_000) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (result) saveLogoImage(storageKey, result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <header className="sticky top-0 z-20 shrink-0 shadow-xs pdf-no-print">
      {/* 1. Top Date Strip */}
      <div className="bg-sky-100 border-b border-slate-300 px-3 sm:px-5 py-1.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Abrir menú"
            className="lg:hidden p-1 -ml-1 text-[#0B2545] hover:bg-sky-200/60 rounded-md cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="hidden md:inline text-[11px] font-semibold tracking-wide text-slate-600 uppercase whitespace-nowrap">
            Formato de Control de Obra
          </span>
        </div>

        <time
          dateTime={new Date().toISOString().slice(0, 10)}
          className="text-xs sm:text-sm md:text-[15px] font-bold text-red-700 tracking-tight ml-auto text-right leading-snug"
        >
          {dateText}
        </time>
      </div>

      {/* 2. Main Institutional Banner */}
      <div className="bg-slate-200 border-b-2 border-slate-400 px-3 sm:px-5 py-2.5">
        <div className="max-w-[1600px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-3 lg:gap-4">
          {/* Left: Clean transparent auto-scaling logos without any border/box */}
          <div className="flex items-center justify-center gap-3 shrink-0">
            <input
              ref={sepconInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleLogoUpload(e, SEPCON_LOGO_STORAGE_KEY)}
            />
            <input
              ref={pluspetrolInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleLogoUpload(e, PLUSPETROL_LOGO_STORAGE_KEY)}
            />

            {/* Sepcon Logo (borderless & transparent) */}
            <div className="relative group flex items-center">
              <button
                type="button"
                onClick={() => sepconInputRef.current?.click()}
                title="Haz clic para subir o reemplazar el logo de Sepcon"
                className="flex items-center bg-transparent border-0 p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900 cursor-pointer"
              >
                <SepconLogoMark src={sepconLogo} className="h-9 sm:h-11 w-auto" />
              </button>
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-1.5 -right-2 w-4 h-4 rounded-full bg-blue-900 text-white flex items-center justify-center shadow-sm">
                <Upload className="w-2.5 h-2.5" />
              </span>
              {sepconLogo && (
                <button
                  type="button"
                  onClick={() => clearLogoImage(SEPCON_LOGO_STORAGE_KEY)}
                  aria-label="Restaurar logo Sepcon predeterminado"
                  title="Restaurar logo predeterminado"
                  className="opacity-0 group-hover:opacity-100 transition-opacity absolute -bottom-1.5 -right-2 w-4 h-4 rounded-full bg-slate-700 hover:bg-red-700 text-white flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
              )}
            </div>

            {/* Pluspetrol Logo (borderless & transparent) */}
            <div className="relative group flex items-center">
              <button
                type="button"
                onClick={() => pluspetrolInputRef.current?.click()}
                title="Haz clic para subir o reemplazar el logo de Pluspetrol"
                className="flex items-center bg-transparent border-0 p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 cursor-pointer"
              >
                <PluspetrolLogoMark src={pluspetrolLogo} className="h-9 sm:h-11 w-auto" />
              </button>
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-1.5 -right-2 w-4 h-4 rounded-full bg-sky-700 text-white flex items-center justify-center shadow-sm">
                <Upload className="w-2.5 h-2.5" />
              </span>
              {pluspetrolLogo && (
                <button
                  type="button"
                  onClick={() => clearLogoImage(PLUSPETROL_LOGO_STORAGE_KEY)}
                  aria-label="Restaurar logo Pluspetrol predeterminado"
                  title="Restaurar logo predeterminado"
                  className="opacity-0 group-hover:opacity-100 transition-opacity absolute -bottom-1.5 -right-2 w-4 h-4 rounded-full bg-slate-700 hover:bg-red-700 text-white flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          </div>

          {/* Center: Wide Dynamic Institutional Title (max 2 lines on desktop) */}
          <div className="flex-1 text-center px-3 lg:border-x lg:border-slate-300/90 py-0.5 min-w-0">
            <h1 className="font-display text-sm sm:text-[15px] xl:text-[17px] font-extrabold uppercase tracking-tight text-blue-950 leading-snug max-w-2xl mx-auto">
              {FOLDER_BANNER_TITLE[activeFolder]}
            </h1>
          </div>

          {/* Right: 4-Color Cylinders SVG + Action Buttons (PDF, Excel, Nuevo ingreso) */}
          <div className="flex flex-wrap items-center justify-center lg:justify-end gap-2.5 shrink-0">
            <div
              className="hidden xl:flex items-end px-2 py-1"
              aria-hidden="true"
              title="Acetileno (rojo), Nitrógeno (amarillo), Oxígeno (verde), Argón (marrón)"
            >
              <svg viewBox="0 0 88 42" className="w-[68px] h-9">
                <g>
                  <rect x="7" y="4" width="6" height="4" rx="1" fill="#475569" />
                  <path d="M4 13 C4 9, 16 9, 16 13 L16 37 C16 39, 4 39, 4 37 Z" fill="#DC2626" />
                  <rect x="4" y="16" width="12" height="3" fill="#FCA5A5" opacity="0.7" />
                  <rect x="7" y="12" width="2" height="22" fill="#FFFFFF" opacity="0.22" rx="1" />
                </g>
                <g>
                  <rect x="29" y="2" width="6" height="4" rx="1" fill="#475569" />
                  <path d="M26 11 C26 7, 38 7, 38 11 L38 37 C38 39, 26 39, 26 37 Z" fill="#EAB308" />
                  <rect x="26" y="14" width="12" height="3" fill="#FEF08A" opacity="0.85" />
                  <rect x="29" y="10" width="2" height="24" fill="#FFFFFF" opacity="0.28" rx="1" />
                </g>
                <g>
                  <rect x="51" y="2" width="6" height="4" rx="1" fill="#475569" />
                  <path d="M48 11 C48 7, 60 7, 60 11 L60 37 C60 39, 48 39, 48 37 Z" fill="#059669" />
                  <rect x="48" y="14" width="12" height="3" fill="#A7F3D0" opacity="0.75" />
                  <rect x="51" y="10" width="2" height="24" fill="#FFFFFF" opacity="0.24" rx="1" />
                </g>
                <g>
                  <rect x="73" y="4" width="6" height="4" rx="1" fill="#475569" />
                  <path d="M70 13 C70 9, 82 9, 82 13 L82 37 C82 39, 70 39, 70 37 Z" fill="#78350F" />
                  <rect x="70" y="16" width="12" height="3" fill="#FCD34D" opacity="0.5" />
                  <rect x="73" y="12" width="2" height="22" fill="#FFFFFF" opacity="0.22" rx="1" />
                </g>
              </svg>
            </div>

            <button
              type="button"
              onClick={onOpenPdfPreview}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-700 text-white text-xs font-bold hover:bg-red-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Emitir Informe PDF</span>
            </button>

            <div className="relative">
              <button
                type="button"
                disabled={exporting}
                onClick={() => setExportMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-400 text-xs font-bold text-blue-950 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {exporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Exportar Excel</span>
              </button>

              {exportMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setExportMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 z-20 w-56 bg-white border border-slate-300 rounded-xl shadow-lg py-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        void onExport(FolderTab.MALVINAS);
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium cursor-pointer flex justify-between"
                    >
                      <span>Carpeta Malvinas</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {folderCounts[FolderTab.MALVINAS]}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        void onExport(FolderTab.LIMA);
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium cursor-pointer flex justify-between"
                    >
                      <span>Carpeta Lima</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {folderCounts[FolderTab.LIMA]}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        void onExport(FolderTab.PUCALLPA);
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium cursor-pointer flex justify-between"
                    >
                      <span>Carpeta Pucallpa</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {folderCounts[FolderTab.PUCALLPA]}
                      </span>
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        void onExport(FolderTab.CONSOLIDADO);
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-slate-100 text-blue-950 font-bold cursor-pointer flex justify-between"
                    >
                      <span>Reporte General (5 hojas)</span>
                      <span className="font-mono tabular-nums">
                        {folderCounts[FolderTab.CONSOLIDADO]}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onNewEntry}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-950 text-white text-xs font-bold hover:bg-blue-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo ingreso</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
