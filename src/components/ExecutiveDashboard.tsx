import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Clock, Pencil, Send } from 'lucide-react';
import {
  EstadoCargaType,
  GAS_DISPLAY,
  GAS_OPTIONS,
  GasType,
  PropietarioType,
  UBICACION_DISPLAY,
  UbicacionType,
  type BottleRecord,
} from '../types';
import { calculateDaysOnSite, formatIsoDateDisplay } from '../lib/bottleService';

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

interface ExecutiveDashboardProps {
  bottles: BottleRecord[];
  onDispatchSingle: (bottle: BottleRecord) => void;
  onEdit: (bottle: BottleRecord) => void;
}

export function ExecutiveDashboard({
  bottles,
  onDispatchSingle,
  onEdit,
}: ExecutiveDashboardProps) {
  const [gasChartMode, setGasChartMode] = useState<'BAR' | 'DONUT'>('BAR');

  const analytics = useMemo(() => {
    const total = bottles.length;
    const llenas = bottles.filter((b) => b.estadoCarga === EstadoCargaType.LLENO).length;
    const vacias = total - llenas;
    const fullPct = total > 0 ? Math.round((llenas / total) * 100) : 0;

    const totalDays = bottles.reduce((sum, b) => sum + calculateDaysOnSite(b.fechaIngresoObra), 0);
    const avgDays = total > 0 ? Math.round(totalDays / total) : 0;
    const alert30 = bottles.filter((b) => calculateDaysOnSite(b.fechaIngresoObra) >= 30).length;
    const alert60 = bottles.filter((b) => calculateDaysOnSite(b.fechaIngresoObra) >= 60).length;

    const gasData = GAS_OPTIONS.map((gas) => {
      const sub = bottles.filter((b) => b.descripcionGas === gas);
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
      UbicacionType.MALVINAS,
      UbicacionType.LIMA,
      UbicacionType.PUCALLPA,
    ].map((loc) => {
      const sub = bottles.filter((b) => b.ubicacion === loc);
      const fullCount = sub.filter((b) => b.estadoCarga === EstadoCargaType.LLENO).length;
      const emptyCount = sub.length - fullCount;
      return {
        loc,
        name:
          loc === UbicacionType.MALVINAS
            ? 'Almacén Malvinas'
            : loc === UbicacionType.LIMA
              ? 'Lima'
              : 'Pucallpa',
        Llenas: fullCount,
        Vacías: emptyCount,
        Total: sub.length,
        color: LOCATION_COLORS[loc],
      };
    });

    const ownershipData = [
      {
        key: PropietarioType.ALQUILADO,
        label: 'Alquilado',
        count: bottles.filter((b) => b.propietario === PropietarioType.ALQUILADO).length,
        barClass: 'bg-blue-700',
        textClass: 'text-blue-900',
      },
      {
        key: PropietarioType.PRESTADO,
        label: 'Prestado',
        count: bottles.filter((b) => b.propietario === PropietarioType.PRESTADO).length,
        barClass: 'bg-amber-600',
        textClass: 'text-amber-900',
      },
      {
        key: PropietarioType.SEPCON,
        label: 'Propio SEPCON',
        count: bottles.filter((b) => b.propietario === PropietarioType.SEPCON).length,
        barClass: 'bg-emerald-700',
        textClass: 'text-emerald-900',
      },
    ].map((item) => ({
      ...item,
      pct: total > 0 ? Math.round((item.count / total) * 100) : 0,
    }));

    const topAged = [...bottles]
      .map((b) => ({ bottle: b, days: calculateDaysOnSite(b.fechaIngresoObra) }))
      .sort((a, b) => b.days - a.days)
      .slice(0, 10);

    return {
      total,
      llenas,
      vacias,
      fullPct,
      avgDays,
      alert30,
      alert60,
      gasData,
      locationData,
      ownershipData,
      topAged,
    };
  }, [bottles]);

  return (
    <div className="space-y-5">
      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-slate-100 border border-slate-300 border-t-4 border-t-slate-800 rounded-xl p-4">
          <div className="text-[11px] font-semibold text-slate-700 uppercase">Total Botellas</div>
          <div className="text-3xl font-bold text-slate-900 tabular-nums mt-1">
            {analytics.total}
          </div>
          <div className="text-[11px] text-slate-600 mt-1">Inventario consolidado</div>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 border-t-4 border-t-emerald-600 rounded-xl p-4">
          <div className="text-[11px] font-semibold text-emerald-800 uppercase">
            Disponibles (Llenas)
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-bold text-emerald-900 tabular-nums">
              {analytics.llenas}
            </span>
            <span className="text-xs font-bold text-emerald-700 tabular-nums">
              {analytics.fullPct}%
            </span>
          </div>
          <div className="text-[11px] text-emerald-800/80 mt-1">Listas para operación</div>
        </div>

        <div className="bg-red-50 border border-red-200 border-t-4 border-t-red-600 rounded-xl p-4">
          <div className="text-[11px] font-semibold text-red-800 uppercase">
            Vacías / Por Recargar
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-bold text-red-900 tabular-nums">
              {analytics.vacias}
            </span>
            <span className="text-xs font-bold text-red-700 tabular-nums">
              {analytics.total > 0 ? 100 - analytics.fullPct : 0}%
            </span>
          </div>
          <div className="text-[11px] text-red-800/80 mt-1">Pendientes de retorno/recarga</div>
        </div>

        <div className="bg-sky-50 border border-sky-200 border-t-4 border-t-sky-600 rounded-xl p-4">
          <div className="text-[11px] font-semibold text-sky-900 uppercase">
            Permanencia Promedio
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-3xl font-bold text-sky-950 tabular-nums">
              {analytics.avgDays}
            </span>
            <span className="text-xs font-semibold text-sky-800">días</span>
          </div>
          <div className="text-[11px] text-sky-800/80 mt-1">Desde fecha de ingreso</div>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-amber-50 border border-amber-200 border-t-4 border-t-amber-600 rounded-xl p-4">
          <div className="text-[11px] font-semibold text-amber-900 uppercase">
            Alertas de Rotación
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-bold text-amber-950 tabular-nums">
              {analytics.alert30}
            </span>
            <span className="text-xs font-bold text-red-700 tabular-nums">
              ({analytics.alert60} ≥ 60 d)
            </span>
          </div>
          <div className="text-[11px] text-amber-900/80 mt-1">Con 30+ días en obra</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Chart 1: Distribución por Gas (Bar or Donut) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-blue-950">
                Distribución por Tipo de Gas (Llenas vs. Vacías)
              </h2>
              <p className="text-[11px] text-slate-500">
                Argón (marrón) · Nitrógeno (amarillo) · Oxígeno (verde) · Acetileno (rojo)
              </p>
            </div>
            <div className="inline-flex p-0.5 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setGasChartMode('BAR')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  gasChartMode === 'BAR'
                    ? 'bg-blue-950 text-white'
                    : 'text-slate-600 hover:text-blue-950'
                }`}
              >
                Barras
              </button>
              <button
                type="button"
                onClick={() => setGasChartMode('DONUT')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  gasChartMode === 'DONUT'
                    ? 'bg-blue-950 text-white'
                    : 'text-slate-600 hover:text-blue-950'
                }`}
              >
                Anillo
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            {analytics.total === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Sin datos suficientes para graficar.
              </div>
            ) : gasChartMode === 'BAR' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.gasData}
                  margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#0F172A', fontSize: 12, fontWeight: 600 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#475569', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Llenas" stackId="a" radius={[0, 0, 0, 0]}>
                    {analytics.gasData.map((entry) => (
                      <Cell key={`full-${entry.gas}`} fill={entry.color} />
                    ))}
                  </Bar>
                  <Bar dataKey="Vacías" stackId="a" radius={[6, 6, 0, 0]}>
                    {analytics.gasData.map((entry) => (
                      <Cell
                        key={`empty-${entry.gas}`}
                        fill={entry.emptyColor}
                        stroke={entry.color}
                        strokeWidth={1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.gasData.filter((d) => d.total > 0)}
                    dataKey="total"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={95}
                    paddingAngle={2}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {analytics.gasData
                      .filter((d) => d.total > 0)
                      .map((entry) => (
                        <Cell key={`pie-${entry.gas}`} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    formatter={(val, _name, item) => {
                      const row = item?.payload as { Llenas?: number; Vacías?: number };
                      return [
                        `${val} total (${row?.Llenas ?? 0} llenas · ${row?.Vacías ?? 0} vacías)`,
                        item?.payload?.name,
                      ];
                    }}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Comparativo por Ubicación */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-blue-950">
              Comparativo por Ubicación (Stock y Despachos)
            </h2>
            <p className="text-[11px] text-slate-500">
              Almacén Malvinas (celeste) · Lima (naranja) · Pucallpa (morado)
            </p>
          </div>

          <div className="h-72 w-full">
            {analytics.total === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Sin datos suficientes para graficar.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.locationData}
                  margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#0F172A', fontSize: 12, fontWeight: 600 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#475569', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Total" name="Total en sede" radius={[6, 6, 0, 0]} maxBarSize={56}>
                    {analytics.locationData.map((entry) => (
                      <Cell key={`loc-${entry.loc}`} fill={entry.color} />
                    ))}
                  </Bar>
                  <Bar
                    dataKey="Llenas"
                    name="Llenas"
                    fill="#16A34A"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="Vacías"
                    name="Vacías"
                    fill="#DC2626"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Ownership breakdown + Rotation Alerts Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Ownership Breakdown Card */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-blue-950 mb-1">
              Desglose por Condición / Propiedad
            </h2>
            <p className="text-[11px] text-slate-500 mb-5">
              Proporción de botellas alquiladas, prestadas y propias SEPCON.
            </p>

            <div className="space-y-4">
              {analytics.ownershipData.map((item) => (
                <div key={item.key}>
                  <div className="flex items-baseline justify-between text-xs mb-1.5">
                    <span className={`font-bold ${item.textClass}`}>{item.label}</span>
                    <span className="font-mono font-semibold text-slate-700 tabular-nums">
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${item.barClass}`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
            {analytics.ownershipData.map((item) => (
              <div key={`stat-${item.key}`} className="bg-slate-50 rounded-lg py-2 px-1">
                <div className="text-lg font-bold text-blue-950 tabular-nums">{item.count}</div>
                <div className="text-[10px] font-semibold text-slate-600 truncate">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* High-Permanence / Rotation Alerts List */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-blue-950">
                  Alertas de Permanencia y Rotación (Mayor Antigüedad)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Top 10 botellas con más días acumulados en obra o pendientes de retorno/recojo.
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto warehouse-scroll">
            <table className="w-full min-w-[680px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-blue-950 text-white text-[10px] font-bold uppercase tracking-wide">
                  <th className="py-2.5 px-3">N° Botella</th>
                  <th className="py-2.5 px-3">Gas</th>
                  <th className="py-2.5 px-3">Ubicación</th>
                  <th className="py-2.5 px-3 text-center">Estado</th>
                  <th className="py-2.5 px-3">Propietario</th>
                  <th className="py-2.5 px-3">F. Ingreso</th>
                  <th className="py-2.5 px-3 text-right">Días</th>
                  <th className="py-2.5 px-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.topAged.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No hay botellas registradas para evaluar alertas de rotación.
                    </td>
                  </tr>
                ) : (
                  analytics.topAged.map(({ bottle, days }) => {
                    const gasMeta = GAS_DISPLAY[bottle.descripcionGas];
                    const locMeta = UBICACION_DISPLAY[bottle.ubicacion];
                    const isFull = bottle.estadoCarga === EstadoCargaType.LLENO;
                    return (
                      <tr key={bottle.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono font-bold text-blue-950">
                          {bottle.numBot}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${gasMeta.badgeClass}`}
                          >
                            {bottle.descripcionGas}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${locMeta.badgeClass}`}
                          >
                            {bottle.ubicacion}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              isFull
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : 'bg-red-100 text-red-800 border border-red-200'
                            }`}
                          >
                            {bottle.estadoCarga}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-700">
                          {bottle.propietario}
                        </td>
                        <td className="py-2 px-3 tabular-nums text-slate-600">
                          {formatIsoDateDisplay(bottle.fechaIngresoObra)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <span
                            className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums px-2 py-0.5 rounded ${
                              days >= 60
                                ? 'bg-red-100 text-red-800'
                                : days >= 30
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {days} d
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          {bottle.ubicacion === UbicacionType.MALVINAS ? (
                            <button
                              type="button"
                              onClick={() => onDispatchSingle(bottle)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-950 text-white text-[10px] font-semibold hover:bg-blue-900 cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              Despachar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onEdit(bottle)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 text-slate-700 text-[10px] font-semibold hover:bg-slate-100 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              Ver
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
