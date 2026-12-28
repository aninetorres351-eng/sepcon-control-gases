import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Paperclip,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  CheckSquare,
  Square,
  MinusSquare,
} from 'lucide-react';
import {
  EstadoCargaType,
  FolderTab,
  GAS_DISPLAY,
  UBICACION_DISPLAY,
  UbicacionType,
  type BottleRecord,
} from '../types';
import {
  calculateDaysOnSite,
  formatIsoDateDisplay,
  formatTimestampDisplay,
} from '../lib/bottleService';

type SortKey =
  | 'item'
  | 'fechaIngresoObra'
  | 'descripcionGas'
  | 'numBot'
  | 'estadoCarga'
  | 'diasEnObra';

interface BottleTableProps {
  bottles: BottleRecord[];
  activeFolder: FolderTab;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: (ids: string[]) => void;
  onDispatchSingle: (bottle: BottleRecord) => void;
  onReturnToMalvinas: (bottle: BottleRecord) => void;
  onOpenAttachments: (bottle: BottleRecord) => void;
  onEdit: (bottle: BottleRecord) => void;
  onDelete: (bottle: BottleRecord) => void;
}

export function BottleTable({
  bottles,
  activeFolder,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onDispatchSingle,
  onReturnToMalvinas,
  onOpenAttachments,
  onEdit,
  onDelete,
}: BottleTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('item');
  const [sortAsc, setSortAsc] = useState(true);

  const allowSelection =
    activeFolder === FolderTab.MALVINAS ||
    (activeFolder === FolderTab.CONSOLIDADO &&
      bottles.some((b) => b.ubicacion === UbicacionType.MALVINAS));

  const malvinasVisibleIds = useMemo(
    () => bottles.filter((b) => b.ubicacion === UbicacionType.MALVINAS).map((b) => b.id),
    [bottles],
  );

  const allSelected =
    malvinasVisibleIds.length > 0 && malvinasVisibleIds.every((id) => selectedIds.has(id));
  const someSelected =
    malvinasVisibleIds.some((id) => selectedIds.has(id)) && !allSelected;

  const sortedBottles = useMemo(() => {
    const copy = [...bottles];
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'item':
          cmp = a.item - b.item;
          break;
        case 'fechaIngresoObra':
          cmp = a.fechaIngresoObra.localeCompare(b.fechaIngresoObra);
          break;
        case 'descripcionGas':
          cmp = a.descripcionGas.localeCompare(b.descripcionGas);
          break;
        case 'numBot':
          cmp = a.numBot.localeCompare(b.numBot);
          break;
        case 'estadoCarga':
          cmp = a.estadoCarga.localeCompare(b.estadoCarga);
          break;
        case 'diasEnObra':
          cmp = calculateDaysOnSite(a.fechaIngresoObra) - calculateDaysOnSite(b.fechaIngresoObra);
          break;
      }
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [bottles, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === 'diasEnObra' ? false : true);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="overflow-x-auto warehouse-scroll">
        <table className="w-full min-w-[1280px] text-left border-collapse">
          <thead>
            <tr className="bg-blue-950 text-white text-[11px] font-bold uppercase tracking-wide border-b-2 border-blue-800">
              {allowSelection && (
                <th className="py-3 pl-4 pr-2 w-10 text-center">
                  <button
                    type="button"
                    aria-label="Seleccionar botellas en Malvinas"
                    disabled={malvinasVisibleIds.length === 0}
                    onClick={() => onToggleSelectAll(malvinasVisibleIds)}
                    className="inline-flex items-center justify-center text-white/90 hover:text-white disabled:opacity-40 cursor-pointer"
                  >
                    {allSelected ? (
                      <CheckSquare className="w-4 h-4" />
                    ) : someSelected ? (
                      <MinusSquare className="w-4 h-4" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
              )}
              <th className="py-3 px-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('item')}
                  className="inline-flex items-center gap-1 uppercase hover:text-sky-200 cursor-pointer"
                >
                  Item <ArrowUpDown className="w-3 h-3 opacity-75" />
                </button>
              </th>
              <th className="py-3 px-3 whitespace-nowrap">GR Ing. Prov.</th>
              <th className="py-3 px-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('fechaIngresoObra')}
                  className="inline-flex items-center gap-1 uppercase hover:text-sky-200 cursor-pointer"
                >
                  F. Ingreso <ArrowUpDown className="w-3 h-3 opacity-75" />
                </button>
              </th>
              <th className="py-3 px-3 whitespace-nowrap">GR Ing. Obra</th>
              <th className="py-3 px-3 whitespace-nowrap">C. Costo</th>
              <th className="py-3 px-3 whitespace-nowrap">Pedido</th>
              <th className="py-3 px-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('descripcionGas')}
                  className="inline-flex items-center gap-1 uppercase hover:text-sky-200 cursor-pointer"
                >
                  Gas <ArrowUpDown className="w-3 h-3 opacity-75" />
                </button>
              </th>
              <th className="py-3 px-3 whitespace-nowrap bg-yellow-400/20 text-yellow-300 border-x border-yellow-400/30">
                <button
                  type="button"
                  onClick={() => handleSort('numBot')}
                  className="inline-flex items-center gap-1 uppercase hover:text-yellow-100 cursor-pointer"
                >
                  N° Botella <ArrowUpDown className="w-3 h-3 opacity-85" />
                </button>
              </th>
              <th className="py-3 px-3 whitespace-nowrap">Propietario</th>
              <th className="py-3 px-3 whitespace-nowrap">Condición / Proveedor</th>
              <th className="py-3 px-3 whitespace-nowrap text-center bg-sky-400/20 text-emerald-300 border-x border-sky-400/30">
                <button
                  type="button"
                  onClick={() => handleSort('estadoCarga')}
                  className="inline-flex items-center gap-1 uppercase hover:text-white cursor-pointer"
                >
                  Estado <ArrowUpDown className="w-3 h-3 opacity-85" />
                </button>
              </th>
              <th className="py-3 px-3 whitespace-nowrap bg-orange-500/25 text-orange-300 border-r border-orange-400/30">
                Ubicación
              </th>
              <th className="py-3 px-3 whitespace-nowrap text-right">
                <button
                  type="button"
                  onClick={() => handleSort('diasEnObra')}
                  className="inline-flex items-center gap-1 uppercase hover:text-sky-200 cursor-pointer"
                >
                  Días <ArrowUpDown className="w-3 h-3 opacity-75" />
                </button>
              </th>
              <th className="py-3 px-3 whitespace-nowrap">GR Salida</th>
              <th className="py-3 px-3 whitespace-nowrap">Fecha Despacho</th>
              <th className="py-3 pl-3 pr-4 whitespace-nowrap text-right">Acciones</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
            {sortedBottles.map((bottle) => {
              const isInMalvinas = bottle.ubicacion === UbicacionType.MALVINAS;
              const isSelected = selectedIds.has(bottle.id);
              const days = calculateDaysOnSite(bottle.fechaIngresoObra);
              const gasMeta = GAS_DISPLAY[bottle.descripcionGas];
              const isFull = bottle.estadoCarga === EstadoCargaType.LLENO;

              return (
                <tr
                  key={bottle.id}
                  className={`transition-colors ${
                    isSelected
                      ? 'bg-[#E6EDF6]'
                      : !isInMalvinas
                        ? 'bg-[#F4F8FD] hover:bg-[#EAF1FA]'
                        : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  {allowSelection && (
                    <td className="py-2.5 pl-4 pr-2 text-center">
                      {isInMalvinas ? (
                        <button
                          type="button"
                          aria-label={`Seleccionar botella ${bottle.numBot}`}
                          onClick={() => onToggleSelect(bottle.id)}
                          className="inline-flex items-center justify-center text-[#0B2545] cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 hover:text-[#0B2545]" />
                          )}
                        </button>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  )}

                  <td className="py-2.5 px-3 font-mono font-medium text-slate-500 tabular-nums whitespace-nowrap">
                    {String(bottle.item).padStart(3, '0')}
                  </td>

                  <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                    {bottle.grIngresoProveedor || '—'}
                  </td>

                  <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                    {formatIsoDateDisplay(bottle.fechaIngresoObra)}
                  </td>

                  <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                    {bottle.grIngresoObra || '—'}
                  </td>

                  <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums whitespace-nowrap">
                    {bottle.centroCosto || '—'}
                  </td>

                  <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                    {bottle.pedido || '—'}
                  </td>

                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-bold tracking-wide ${
                        gasMeta?.badgeClass ?? 'bg-slate-100 text-slate-800 border border-slate-300'
                      }`}
                    >
                      <span>{bottle.descripcionGas}</span>
                      <span className="font-mono text-[10px] opacity-80">{gasMeta?.formula}</span>
                    </span>
                  </td>

                  <td className="py-2.5 px-3 font-mono font-semibold text-[#0B2545] whitespace-nowrap">
                    {bottle.numBot}
                  </td>

                  <td className="py-2.5 px-3 whitespace-nowrap font-medium text-slate-700">
                    {bottle.propietario}
                  </td>

                  <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                    {bottle.condicionProveedor}
                  </td>

                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                    <span
                      className={`inline-flex items-center justify-center min-w-[66px] px-2.5 py-0.5 rounded text-[11px] font-bold tracking-wide ${
                        isFull
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-red-100 text-red-800 border border-red-200'
                      }`}
                    >
                      {bottle.estadoCarga}
                    </span>
                  </td>

                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-bold tracking-wide ${
                        UBICACION_DISPLAY[bottle.ubicacion]?.badgeClass ??
                        'bg-slate-100 text-slate-800 border border-slate-300'
                      }`}
                    >
                      {bottle.ubicacion}
                    </span>
                  </td>

                  <td
                    className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                      days >= 60
                        ? 'text-red-700'
                        : days >= 30
                          ? 'text-amber-700'
                          : 'text-slate-700'
                    }`}
                  >
                    {days} d
                  </td>

                  <td className="py-2.5 px-3 font-mono text-[11px] font-medium text-[#13315C] whitespace-nowrap">
                    {bottle.grSalidaMalvinas || '—'}
                  </td>

                  <td className="py-2.5 px-3 text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                    {bottle.fechaDespacho ? formatTimestampDisplay(bottle.fechaDespacho) : '—'}
                  </td>

                  <td className="py-2.5 pl-3 pr-4 whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      {isInMalvinas ? (
                        <button
                          type="button"
                          onClick={() => onDispatchSingle(bottle)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0B2545] text-white text-[11px] font-semibold hover:bg-[#13315C] transition-colors cursor-pointer whitespace-nowrap"
                          title="Despachar a Lima o Pucallpa"
                        >
                          <Send className="w-3 h-3" />
                          Despachar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onReturnToMalvinas(bottle)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-[#0B2545] text-[11px] font-semibold hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                          title="Reingresar a Almacén Malvinas"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reingresar
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenAttachments(bottle)}
                        aria-label={`Ver Guía o Foto de ${bottle.numBot}`}
                        title="Ver Guía / Foto (carga bajo demanda)"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-sky-50 border border-sky-200 text-sky-900 text-[11px] font-semibold hover:bg-sky-100 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Paperclip className="w-3 h-3" />
                        Guía / Foto
                      </button>

                      <button
                        type="button"
                        onClick={() => onEdit(bottle)}
                        aria-label={`Editar ${bottle.numBot}`}
                        title="Editar registro"
                        className="p-1.5 rounded-md text-slate-500 hover:text-[#0B2545] hover:bg-slate-200/70 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDelete(bottle)}
                        aria-label={`Eliminar ${bottle.numBot}`}
                        title="Eliminar registro"
                        className="p-1.5 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
