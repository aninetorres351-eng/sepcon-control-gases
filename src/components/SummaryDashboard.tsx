import { useMemo } from 'react';
import {
  EstadoCargaType,
  GAS_DISPLAY,
  GAS_OPTIONS,
  GasType,
  PropietarioType,
  UbicacionType,
  type BottleRecord,
} from '../types';

interface SummaryDashboardProps {
  bottles: BottleRecord[];
  activeGasFilter: GasType | 'ALL';
  onSelectGasFilter: (gas: GasType | 'ALL') => void;
}

interface LocationStats {
  total: number;
  llenos: number;
  vacios: number;
  alquilado: number;
  prestado: number;
  sepcon: number;
}

function computeStats(items: BottleRecord[]): LocationStats {
  let llenos = 0;
  let vacios = 0;
  let alquilado = 0;
  let prestado = 0;
  let sepcon = 0;

  for (const b of items) {
    if (b.estadoCarga === EstadoCargaType.LLENO) llenos += 1;
    else vacios += 1;
    if (b.propietario === PropietarioType.ALQUILADO) alquilado += 1;
    else if (b.propietario === PropietarioType.PRESTADO) prestado += 1;
    else sepcon += 1;
  }

  return {
    total: items.length,
    llenos,
    vacios,
    alquilado,
    prestado,
    sepcon,
  };
}

export function SummaryDashboard({
  bottles,
  activeGasFilter,
  onSelectGasFilter,
}: SummaryDashboardProps) {
  const overview = useMemo(() => {
    const malvinas = bottles.filter((b) => b.ubicacion === UbicacionType.MALVINAS);
    const lima = bottles.filter((b) => b.ubicacion === UbicacionType.LIMA);
    const pucallpa = bottles.filter((b) => b.ubicacion === UbicacionType.PUCALLPA);

    const byGas = GAS_OPTIONS.map((gas) => {
      const sub = bottles.filter((b) => b.descripcionGas === gas);
      return {
        gas,
        meta: GAS_DISPLAY[gas],
        total: sub.length,
        malvinas: sub.filter((b) => b.ubicacion === UbicacionType.MALVINAS).length,
        lima: sub.filter((b) => b.ubicacion === UbicacionType.LIMA).length,
        pucallpa: sub.filter((b) => b.ubicacion === UbicacionType.PUCALLPA).length,
        llenos: sub.filter((b) => b.estadoCarga === EstadoCargaType.LLENO).length,
        vacios: sub.filter((b) => b.estadoCarga === EstadoCargaType.VACIO).length,
        alquilado: sub.filter((b) => b.propietario === PropietarioType.ALQUILADO).length,
        prestado: sub.filter((b) => b.propietario === PropietarioType.PRESTADO).length,
        sepcon: sub.filter((b) => b.propietario === PropietarioType.SEPCON).length,
      };
    });

    return {
      general: computeStats(bottles),
      malvinas: computeStats(malvinas),
      lima: computeStats(lima),
      pucallpa: computeStats(pucallpa),
      byGas,
    };
  }, [bottles]);

  return (
    <section aria-label="Resumen de inventario" className="space-y-4">
      {/* Row 1: Location & Ownership summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-100 border border-slate-300 border-t-4 border-t-slate-700 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-900">Total General</div>
          <div className="flex items-baseline gap-2.5 mt-1">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {overview.general.total}
            </span>
            <span className="text-xs font-medium text-slate-700 tabular-nums">
              {overview.general.llenos} llenas · {overview.general.vacios} vacías
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-300/80 text-[11px] font-medium text-slate-800 tabular-nums">
            Alq {overview.general.alquilado} · Pres {overview.general.prestado} · Sep{' '}
            {overview.general.sepcon}
          </div>
        </div>

        <div className="bg-sky-50 border border-sky-200 border-t-4 border-t-sky-600 rounded-xl p-4">
          <div className="text-xs font-semibold text-sky-900">Almacén Malvinas</div>
          <div className="flex items-baseline gap-2.5 mt-1">
            <span className="text-2xl font-bold text-sky-900 tabular-nums">
              {overview.malvinas.total}
            </span>
            <span className="text-xs text-emerald-800 font-semibold tabular-nums">
              {overview.malvinas.llenos} llenas
            </span>
            <span className="text-xs text-red-800 font-semibold tabular-nums">
              {overview.malvinas.vacios} vacías
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-sky-200/80 text-[11px] font-medium text-sky-900/85 tabular-nums">
            Alq {overview.malvinas.alquilado} · Pres {overview.malvinas.prestado} · Sep{' '}
            {overview.malvinas.sepcon}
          </div>
        </div>

        <div className="bg-orange-50 border border-orange-200 border-t-4 border-t-orange-500 rounded-xl p-4">
          <div className="text-xs font-semibold text-orange-900">Despachados a Lima</div>
          <div className="flex items-baseline gap-2.5 mt-1">
            <span className="text-2xl font-bold text-orange-900 tabular-nums">
              {overview.lima.total}
            </span>
            <span className="text-xs font-medium text-orange-900/85 tabular-nums">
              {overview.lima.llenos} llenas · {overview.lima.vacios} vacías
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-orange-200/80 text-[11px] font-medium text-orange-900/85 tabular-nums">
            Alq {overview.lima.alquilado} · Pres {overview.lima.prestado} · Sep{' '}
            {overview.lima.sepcon}
          </div>
        </div>

        <div className="bg-purple-50 border border-purple-200 border-t-4 border-t-purple-600 rounded-xl p-4">
          <div className="text-xs font-semibold text-purple-900">Despachados a Pucallpa</div>
          <div className="flex items-baseline gap-2.5 mt-1">
            <span className="text-2xl font-bold text-purple-900 tabular-nums">
              {overview.pucallpa.total}
            </span>
            <span className="text-xs font-medium text-purple-900/85 tabular-nums">
              {overview.pucallpa.llenos} llenas · {overview.pucallpa.vacios} vacías
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-purple-200/80 text-[11px] font-medium text-purple-900/85 tabular-nums">
            Alq {overview.pucallpa.alquilado} · Pres {overview.pucallpa.prestado} · Sep{' '}
            {overview.pucallpa.sepcon}
          </div>
        </div>
      </div>

      {/* Row 2: Interactive Gas Breakdown Cards (Cylinder color standard) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {overview.byGas.map((row) => {
          const isActive = activeGasFilter === row.gas;
          return (
            <button
              key={row.gas}
              type="button"
              onClick={() => onSelectGasFilter(isActive ? 'ALL' : row.gas)}
              className={`text-left rounded-xl p-4 border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2545] ${
                isActive ? row.meta.activeCardClass : `${row.meta.cardClass} ${row.meta.textClass}`
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-mono font-bold ${
                        isActive ? 'text-white/85' : row.meta.formulaClass
                      }`}
                    >
                      {row.meta.formula}
                    </span>
                    <span className="text-sm font-bold tracking-tight">{row.meta.label}</span>
                  </div>
                  <div
                    className={`text-[11px] font-medium mt-0.5 tabular-nums ${
                      isActive ? 'text-white/85' : row.meta.subtextClass
                    }`}
                  >
                    Alq {row.alquilado} · Pres {row.prestado} · Sep {row.sepcon}
                  </div>
                </div>
                <span className="text-2xl font-bold tabular-nums leading-none">{row.total}</span>
              </div>

              <div
                className={`mt-3 pt-3 border-t grid grid-cols-3 gap-2 text-xs tabular-nums ${
                  isActive ? 'border-white/25' : row.meta.dividerClass
                }`}
              >
                <div>
                  <span className={isActive ? 'text-white/80' : row.meta.subtextClass}>
                    Malvinas
                  </span>
                  <div className="font-bold text-sm">{row.malvinas}</div>
                </div>
                <div>
                  <span className={isActive ? 'text-white/80' : row.meta.subtextClass}>Lima</span>
                  <div className="font-bold text-sm">{row.lima}</div>
                </div>
                <div>
                  <span className={isActive ? 'text-white/80' : row.meta.subtextClass}>
                    Pucallpa
                  </span>
                  <div className="font-bold text-sm">{row.pucallpa}</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
