import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Printer, X } from 'lucide-react';
import {
  EstadoCargaType,
  FolderTab,
  GAS_DISPLAY,
  GAS_OPTIONS,
  GasType,
  PropietarioType,
  UBICACION_DISPLAY,
  UbicacionType,
  type BottleRecord,
} from '../types';
import {
  calculateDaysOnSite,
  formatIsoDateDisplay,
  formatTimestampDisplay,
} from '../lib/bottleService';
import { PluspetrolLogoMark, SepconLogoMark, useBrandLogos } from './BrandLogos';

const GAS_COLORS: Record<GasType, { full: string; empty: string }> = {
  [GasType.ARGON]: { full: '#78350F', empty: '#D6B49B' },
  [GasType.NITROGENO]: { full: '#EAB308', empty: '#FEF08A' },
  [GasType.OXIGENO]: { full: '#059669', empty: '#A7F3D0' },
  [GasType.ACETILENO]: { full: '#DC2626', empty: '#FECACA' },
};

const LOCATION_COLORS: Record<UbicacionType, string> = {
  [UbicacionType.MALVINAS]: '#0284C7',
  [UbicacionType.LIMA]: '#F97316',
  [UbicacionType.PUCALLPA]: '#9333EA',
};

interface ExecutivePdfModalProps {
  open: boolean;
  filteredBottles: BottleRecord[];
  allBottles: BottleRecord[];
  activeFolder: FolderTab;
  filterSummary: string;
  onClose: () => void;
}

export function ExecutivePdfModal({
  open,
  filteredBottles,
  allBottles,
  activeFolder,
  filterSummary,
  onClose,
}: ExecutivePdfModalProps) {
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const { sepconLogo, pluspetrolLogo } = useBrandLogos();

  const summary = useMemo(() => {
    const scope = filteredBottles;
    const total = scope.length;
    const llenas = scope.filter((b) => b.estadoCarga === EstadoCargaType.LLENO).length;
    const vacias = total - llenas;

    const malvinas = scope.filter((b) => b.ubicacion === UbicacionType.MALVINAS).length;
    const lima = scope.filter((b) => b.ubicacion === UbicacionType.LIMA).length;
    const pucallpa = scope.filter((b) => b.ubicacion === UbicacionType.PUCALLPA).length;

    const alquilado = scope.filter((b) => b.propietario === PropietarioType.ALQUILADO).length;
    const prestado = scope.filter((b) => b.propietario === PropietarioType.PRESTADO).length;
    const sepcon = scope.filter((b) => b.propietario === PropietarioType.SEPCON).length;

    const gasData = GAS_OPTIONS.map((gas) => {
      const sub = scope.filter((b) => b.descripcionGas === gas);
      const fullCount = sub.filter((b) => b.estadoCarga === EstadoCargaType.LLENO).length;
      const emptyCount = sub.length - fullCount;
      return {
        gas,
        name: GAS_DISPLAY[gas].label,
        formula: GAS_DISPLAY[gas].formula,
        Llenas: fullCount,
        Vacías: emptyCount,
        total: sub.length,
        color: GAS_COLORS[gas].full,
        emptyColor: GAS_COLORS[gas].empty,
      };
    });

    const locationData = [
      {
        name: 'Malvinas',
        Total: allBottles.filter((b) => b.ubicacion === UbicacionType.MALVINAS).length,
        color: LOCATION_COLORS[UbicacionType.MALVINAS],
      },
      {
        name: 'Lima',
        Total: allBottles.filter((b) => b.ubicacion === UbicacionType.LIMA).length,
        color: LOCATION_COLORS[UbicacionType.LIMA],
      },
      {
        name: 'Pucallpa',
        Total: allBottles.filter((b) => b.ubicacion === UbicacionType.PUCALLPA).length,
        color: LOCATION_COLORS[UbicacionType.PUCALLPA],
      },
    ];

    return {
      total,
      llenas,
      vacias,
      malvinas,
      lima,
      pucallpa,
      alquilado,
      prestado,
      sepcon,
      gasData,
      locationData,
    };
  }, [filteredBottles, allBottles]);

  if (!open) return null;

  const emittedAt = new Date().toLocaleString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/75 overflow-y-auto p-3 sm:p-6 print:static print:inset-auto print:overflow-visible print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
    >
      {/* Dynamic @page orientation rule */}
      <style>{`@media print { @page { size: A4 ${orientation}; margin: 8mm; } }`}</style>

      {/* Non-printable preview toolbar */}
      <div className="pdf-no-print sticky top-0 z-20 max-w-[1160px] mx-auto mb-4 bg-blue-950 text-white rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div>
          <h2 id="pdf-preview-title" className="text-sm font-bold">
            Vista Previa — Informe Gerencial PDF (A4)
          </h2>
          <p className="text-[11px] text-sky-200">
            Revisa el documento y pulsa &ldquo;Imprimir / Guardar PDF&rdquo; para exportarlo en alta
            calidad.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 bg-white/10 rounded-lg">
            <button
              type="button"
              onClick={() => setOrientation('landscape')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                orientation === 'landscape'
                  ? 'bg-white text-blue-950'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              A4 Horizontal
            </button>
            <button
              type="button"
              onClick={() => setOrientation('portrait')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                orientation === 'portrait'
                  ? 'bg-white text-blue-950'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              A4 Vertical
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir / Guardar PDF
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista previa PDF"
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Printable A4 Executive Report Surface */}
      <div
        id="pdf-print-area"
        className={`mx-auto bg-white border border-slate-300 shadow-2xl rounded-lg p-6 sm:p-8 text-slate-900 space-y-5 ${
          orientation === 'landscape' ? 'max-w-[1160px]' : 'max-w-[820px]'
        }`}
      >
        {/* Institutional Header (borderless auto-scaling logos) */}
        <div className="pdf-avoid-break border-b-2 border-blue-950 pb-4">
          <div className="flex items-center justify-between gap-4 pb-2 mb-2 border-b border-slate-200 bg-sky-50 px-3 py-1.5 rounded">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
              Informe Gerencial de Control de Gases
            </span>
            <span className="text-[11px] font-bold text-red-700">{emittedAt}</span>
          </div>

          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-4 pt-1">
            <div className="flex items-center gap-4">
              <SepconLogoMark src={sepconLogo} className="h-10 w-auto" />
              <PluspetrolLogoMark src={pluspetrolLogo} className="h-10 w-auto" />
            </div>

            <div className="text-center px-2">
              <h1 className="font-display text-sm sm:text-base font-extrabold uppercase text-blue-950 leading-tight">
                CONTROL DE BOTELLAS DE GASES COMPRIMIDOS - ALMACÉN MALVINAS
              </h1>
              <p className="text-[10px] text-slate-600 mt-1">
                Vista incluida: <strong>{filterSummary}</strong> · Carpeta activa:{' '}
                <strong>{activeFolder}</strong>
              </p>
            </div>

            <div className="text-right text-[10px] text-slate-600 font-mono whitespace-nowrap">
              <div>
                REGISTROS: <strong className="text-blue-950">{summary.total}</strong>
              </div>
              <div>
                LLENAS: <strong className="text-emerald-700">{summary.llenas}</strong> · VACÍAS:{' '}
                <strong className="text-red-700">{summary.vacias}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Executive Summary Cards */}
        <div className="pdf-avoid-break space-y-2.5">
          <div className="grid grid-cols-4 gap-2.5">
            <div className="bg-slate-100 border border-slate-300 border-t-4 border-t-slate-700 rounded-lg p-2.5">
              <div className="text-[9px] font-bold uppercase text-slate-700">Total Filtrado</div>
              <div className="text-xl font-bold text-slate-900 tabular-nums">{summary.total}</div>
              <div className="text-[9px] text-slate-600 tabular-nums">
                Alq {summary.alquilado} · Pres {summary.prestado} · Sep {summary.sepcon}
              </div>
            </div>
            <div className="bg-sky-50 border border-sky-200 border-t-4 border-t-sky-600 rounded-lg p-2.5">
              <div className="text-[9px] font-bold uppercase text-sky-900">Almacén Malvinas</div>
              <div className="text-xl font-bold text-sky-950 tabular-nums">{summary.malvinas}</div>
              <div className="text-[9px] text-sky-800">En stock en almacén</div>
            </div>
            <div className="bg-orange-50 border border-orange-200 border-t-4 border-t-orange-500 rounded-lg p-2.5">
              <div className="text-[9px] font-bold uppercase text-orange-900">Despachados Lima</div>
              <div className="text-xl font-bold text-orange-950 tabular-nums">{summary.lima}</div>
              <div className="text-[9px] text-orange-800">Enviados a Lima</div>
            </div>
            <div className="bg-purple-50 border border-purple-200 border-t-4 border-t-purple-600 rounded-lg p-2.5">
              <div className="text-[9px] font-bold uppercase text-purple-900">
                Despachados Pucallpa
              </div>
              <div className="text-xl font-bold text-purple-950 tabular-nums">
                {summary.pucallpa}
              </div>
              <div className="text-[9px] text-purple-800">Enviados a Pucallpa</div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            {summary.gasData.map((g) => {
              const meta = GAS_DISPLAY[g.gas];
              return (
                <div
                  key={`pdf-gas-${g.gas}`}
                  className={`rounded-lg p-2 border ${meta.cardClass} ${meta.textClass}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold">
                      {g.name} ({g.formula})
                    </span>
                    <span className="text-lg font-bold tabular-nums leading-none">{g.total}</span>
                  </div>
                  <div className="text-[9px] font-medium mt-1 tabular-nums">
                    Llenas: {g.Llenas} · Vacías: {g.Vacías}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Crisp Static SVG Charts for Print */}
        <div
          className={`pdf-avoid-break grid gap-4 border border-slate-200 rounded-lg p-3 bg-slate-50/50 ${
            orientation === 'landscape' ? 'grid-cols-3' : 'grid-cols-2'
          }`}
        >
          <div className="flex flex-col items-center">
            <div className="text-[10px] font-bold uppercase text-blue-950 mb-1">
              Llenas vs. Vacías por Gas
            </div>
            <BarChart
              width={orientation === 'landscape' ? 320 : 310}
              height={175}
              data={summary.gasData}
              margin={{ top: 6, right: 10, left: -24, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#0F172A' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 9, fill: '#475569' }} />
              <Tooltip />
              <Bar dataKey="Llenas" stackId="a" isAnimationActive={false}>
                {summary.gasData.map((entry) => (
                  <Cell key={`pdf-f-${entry.gas}`} fill={entry.color} />
                ))}
              </Bar>
              <Bar dataKey="Vacías" stackId="a" isAnimationActive={false}>
                {summary.gasData.map((entry) => (
                  <Cell
                    key={`pdf-e-${entry.gas}`}
                    fill={entry.emptyColor}
                    stroke={entry.color}
                    strokeWidth={0.8}
                  />
                ))}
              </Bar>
            </BarChart>
          </div>

          <div className="flex flex-col items-center">
            <div className="text-[10px] font-bold uppercase text-blue-950 mb-1">
              Participación por Gas
            </div>
            <PieChart width={orientation === 'landscape' ? 300 : 310} height={175}>
              <Pie
                data={summary.gasData.filter((d) => d.total > 0)}
                dataKey="total"
                nameKey="name"
                innerRadius={36}
                outerRadius={60}
                isAnimationActive={false}
                label={({ name, value }) => `${name} (${value})`}
              >
                {summary.gasData
                  .filter((d) => d.total > 0)
                  .map((entry) => (
                    <Cell key={`pdf-p-${entry.gas}`} fill={entry.color} />
                  ))}
              </Pie>
              <Legend wrapperStyle={{ fontSize: '9px' }} />
            </PieChart>
          </div>

          <div
            className={`flex flex-col items-center ${
              orientation === 'portrait' ? 'col-span-2' : ''
            }`}
          >
            <div className="text-[10px] font-bold uppercase text-blue-950 mb-1">
              Total Global por Ubicación
            </div>
            <BarChart
              width={orientation === 'landscape' ? 300 : 420}
              height={175}
              data={summary.locationData}
              margin={{ top: 6, right: 10, left: -24, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#0F172A' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 9, fill: '#475569' }} />
              <Bar dataKey="Total" isAnimationActive={false} maxBarSize={48}>
                {summary.locationData.map((entry) => (
                  <Cell key={`pdf-l-${entry.name}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </div>
        </div>

        {/* Detailed Paginated Records Table */}
        <div>
          <div className="text-[11px] font-bold uppercase text-blue-950 mb-2">
            Detalle de Botellas ({filteredBottles.length} registros)
          </div>
          <table className="pdf-print-table w-full text-left border-collapse text-[9px]">
            <thead>
              <tr className="bg-blue-950 text-white font-bold uppercase">
                <th className="py-1.5 px-1.5 border border-blue-900">Item</th>
                <th className="py-1.5 px-1.5 border border-blue-900">GR Ing. Prov.</th>
                <th className="py-1.5 px-1.5 border border-blue-900">F. Ingreso</th>
                <th className="py-1.5 px-1.5 border border-blue-900">C. Costo</th>
                <th className="py-1.5 px-1.5 border border-blue-900">Gas</th>
                <th className="py-1.5 px-1.5 border border-blue-900 text-yellow-300">
                  N° Botella
                </th>
                <th className="py-1.5 px-1.5 border border-blue-900">Propietario</th>
                <th className="py-1.5 px-1.5 border border-blue-900">Proveedor</th>
                <th className="py-1.5 px-1.5 border border-blue-900 text-center text-emerald-300">
                  Estado
                </th>
                <th className="py-1.5 px-1.5 border border-blue-900 text-orange-300">Ubicación</th>
                <th className="py-1.5 px-1.5 border border-blue-900 text-right">Días</th>
                <th className="py-1.5 px-1.5 border border-blue-900">GR Salida</th>
                <th className="py-1.5 px-1.5 border border-blue-900">F. Despacho</th>
              </tr>
            </thead>
            <tbody>
              {filteredBottles.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-4 text-center text-slate-500 border border-slate-200">
                    Sin registros para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredBottles.map((b) => {
                  const gasMeta = GAS_DISPLAY[b.descripcionGas];
                  const locMeta = UBICACION_DISPLAY[b.ubicacion];
                  const isFull = b.estadoCarga === EstadoCargaType.LLENO;
                  const days = calculateDaysOnSite(b.fechaIngresoObra);
                  return (
                    <tr key={`pdf-row-${b.id}`} className="even:bg-slate-50/70">
                      <td className="py-1 px-1.5 border border-slate-200 font-mono tabular-nums">
                        {String(b.item).padStart(3, '0')}
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200 font-mono">
                        {b.grIngresoProveedor || '—'}
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200 tabular-nums whitespace-nowrap">
                        {formatIsoDateDisplay(b.fechaIngresoObra)}
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200 font-mono">
                        {b.centroCosto || '—'}
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200 whitespace-nowrap">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded font-bold text-[8.5px] ${gasMeta.badgeClass}`}
                        >
                          {b.descripcionGas}
                        </span>
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200 font-mono font-bold text-blue-950 whitespace-nowrap">
                        {b.numBot}
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200">{b.propietario}</td>
                      <td className="py-1 px-1.5 border border-slate-200">
                        {b.condicionProveedor}
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded font-bold text-[8.5px] ${
                            isFull
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-red-100 text-red-800 border border-red-300'
                          }`}
                        >
                          {b.estadoCarga}
                        </span>
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200 whitespace-nowrap">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded font-bold text-[8.5px] ${locMeta.badgeClass}`}
                        >
                          {b.ubicacion}
                        </span>
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200 text-right font-mono font-bold tabular-nums">
                        {days}
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200 font-mono">
                        {b.grSalidaMalvinas || '—'}
                      </td>
                      <td className="py-1 px-1.5 border border-slate-200 tabular-nums whitespace-nowrap">
                        {b.fechaDespacho ? formatTimestampDisplay(b.fechaDespacho) : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Report footer */}
        <div className="pdf-avoid-break pt-3 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-500">
          <span>SEPCON · Sistema de Control de Botellas de Gases Comprimidos</span>
          <span>Emitido: {emittedAt}</span>
        </div>
      </div>
    </div>
  );
}
