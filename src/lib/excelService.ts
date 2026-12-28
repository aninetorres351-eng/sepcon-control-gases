import ExcelJS from 'exceljs';
import {
  BLUEPRINT_LIMITS,
  BLUEPRINT_PATTERNS,
  EstadoCargaType,
  FolderTab,
  GAS_OPTIONS,
  GasType,
  PROPIETARIO_OPTIONS,
  PropietarioType,
  UbicacionType,
  type BottleRecord,
  type ImportRowCandidate,
  type ImportValidationIssue,
  type MovementRecord,
} from '../types';
import {
  calculateDaysOnSite,
  formatIsoDateDisplay,
  formatTimestampDisplay,
  getTodayIsoDate,
  sanitizeNumBot,
} from './bottleService';

const CORPORATE_NAVY = 'FF0B2545';
const HEADER_TEXT = 'FFFFFFFF';
const FULL_BG = 'FFDCFCE7';
const FULL_TEXT = 'FF166534';
const EMPTY_BG = 'FFFEE2E2';
const EMPTY_TEXT = 'FF991B1B';
const DISPATCH_ROW_BG = 'FFF0F6FC';
const BORDER_COLOR = 'FFCBD5E1';

const GAS_EXCEL_FILLS: Record<GasType, { bg: string; text: string }> = {
  [GasType.ARGON]: { bg: 'FFF5EFEA', text: 'FF451A03' },
  [GasType.NITROGENO]: { bg: 'FFFEFCE8', text: 'FF713F12' },
  [GasType.OXIGENO]: { bg: 'FFECFDF5', text: 'FF064E3B' },
  [GasType.ACETILENO]: { bg: 'FFFEF2F2', text: 'FF7F1D1D' },
};

const LOCATION_EXCEL_FILLS: Record<UbicacionType, { bg: string; text: string }> = {
  [UbicacionType.MALVINAS]: { bg: 'FFF0F9FF', text: 'FF0C4A6E' },
  [UbicacionType.LIMA]: { bg: 'FFFFF7ED', text: 'FF7C2D12' },
  [UbicacionType.PUCALLPA]: { bg: 'FFFAF5FF', text: 'FF581C87' },
};

const EXPORT_COLUMNS = [
  { header: 'Item', key: 'item', width: 8 },
  { header: 'GR Ingreso Proveedor', key: 'grIngresoProveedor', width: 22 },
  { header: 'Fecha Ingreso a Obra', key: 'fechaIngresoObra', width: 20 },
  { header: 'GR Ingreso a Obra', key: 'grIngresoObra', width: 20 },
  { header: 'Centro de Costo', key: 'centroCosto', width: 16 },
  { header: 'Pedido', key: 'pedido', width: 18 },
  { header: 'Descripción (Gas)', key: 'descripcionGas', width: 18 },
  { header: 'N° Botella (NUM_BOT)', key: 'numBot', width: 20 },
  { header: 'Propietario', key: 'propietario', width: 15 },
  { header: 'Condición / Proveedor', key: 'condicionProveedor', width: 22 },
  { header: 'Estado de Carga', key: 'estadoCarga', width: 16 },
  { header: 'Ubicación (Carpeta)', key: 'ubicacion', width: 18 },
  { header: 'Días en Obra', key: 'diasEnObra', width: 14 },
  { header: 'GR Salida Malvinas', key: 'grSalidaMalvinas', width: 20 },
  { header: 'Fecha de Despacho', key: 'fechaDespacho', width: 22 },
  { header: 'Observaciones', key: 'observaciones', width: 32 },
] as const;

function applyThinBorders(row: ExcelJS.Row, colCount: number): void {
  for (let c = 1; c <= colCount; c += 1) {
    const cell = row.getCell(c);
    cell.border = {
      top: { style: 'thin', color: { argb: BORDER_COLOR } },
      bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
      left: { style: 'thin', color: { argb: BORDER_COLOR } },
      right: { style: 'thin', color: { argb: BORDER_COLOR } },
    };
  }
}

function applySheetStyling(
  sheet: ExcelJS.Worksheet,
  title: string,
  bottles: BottleRecord[],
): void {
  sheet.columns = EXPORT_COLUMNS.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width,
  }));

  sheet.insertRow(1, [`SEPCON — ${title}`]);
  sheet.mergeCells(1, 1, 1, EXPORT_COLUMNS.length);
  const titleCell = sheet.getCell(1, 1);
  titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: HEADER_TEXT } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CORPORATE_NAVY } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 28;

  const nowStr = new Date().toLocaleString('es-PE');
  sheet.insertRow(2, [
    `Generado: ${nowStr}   |   Total de botellas: ${bottles.length}`,
  ]);
  sheet.mergeCells(2, 1, 2, EXPORT_COLUMNS.length);
  const subCell = sheet.getCell(2, 1);
  subCell.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF334155' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6EDF6' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 18;

  const headerRow = sheet.getRow(3);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: HEADER_TEXT } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF13315C' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: CORPORATE_NAVY } },
      bottom: { style: 'medium', color: { argb: CORPORATE_NAVY } },
      left: { style: 'thin', color: { argb: 'FF2A4D7C' } },
      right: { style: 'thin', color: { argb: 'FF2A4D7C' } },
    };
  });

  bottles.forEach((b) => {
    const row = sheet.addRow({
      item: b.item,
      grIngresoProveedor: b.grIngresoProveedor || '',
      fechaIngresoObra: formatIsoDateDisplay(b.fechaIngresoObra),
      grIngresoObra: b.grIngresoObra || '',
      centroCosto: b.centroCosto || '',
      pedido: b.pedido || '',
      descripcionGas: b.descripcionGas,
      numBot: b.numBot,
      propietario: b.propietario,
      condicionProveedor: b.condicionProveedor,
      estadoCarga: b.estadoCarga,
      ubicacion: b.ubicacion,
      diasEnObra: calculateDaysOnSite(b.fechaIngresoObra),
      grSalidaMalvinas: b.grSalidaMalvinas || '',
      fechaDespacho: b.fechaDespacho ? formatTimestampDisplay(b.fechaDespacho) : '',
      observaciones: b.observaciones || '',
    });

    row.height = 20;
    const isDispatched =
      b.ubicacion === UbicacionType.LIMA || b.ubicacion === UbicacionType.PUCALLPA;

    row.eachCell({ includeEmpty: true }, (cell, colNum) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      cell.alignment = {
        vertical: 'middle',
        horizontal:
          colNum === 1 || colNum === 3 || colNum === 11 || colNum === 12 || colNum === 13
            ? 'center'
            : 'left',
      };
      cell.border = {
        top: { style: 'thin', color: { argb: BORDER_COLOR } },
        bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
        left: { style: 'thin', color: { argb: BORDER_COLOR } },
        right: { style: 'thin', color: { argb: BORDER_COLOR } },
      };

      if (isDispatched) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: DISPATCH_ROW_BG } };
      }

      if (colNum === 7) {
        const gf = GAS_EXCEL_FILLS[b.descripcionGas];
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: gf.bg } };
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: gf.text } };
      }
      if (colNum === 8) {
        cell.font = { name: 'Consolas', size: 10, bold: true, color: { argb: CORPORATE_NAVY } };
      }
      if (colNum === 11) {
        if (b.estadoCarga === EstadoCargaType.LLENO) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FULL_BG } };
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: FULL_TEXT } };
        } else {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EMPTY_BG } };
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: EMPTY_TEXT } };
        }
      }
      if (colNum === 12) {
        const lf = LOCATION_EXCEL_FILLS[b.ubicacion];
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: lf.bg } };
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: lf.text } };
      }
    });
  });

  sheet.views = [{ state: 'frozen', ySplit: 3 }];
  sheet.autoFilter = {
    from: { row: 3, column: 1 },
    to: { row: Math.max(3, bottles.length + 3), column: EXPORT_COLUMNS.length },
  };
}

function addSummarySheet(
  workbook: ExcelJS.Workbook,
  bottles: BottleRecord[],
  scopeTitle: string,
): void {
  const sheet = workbook.addWorksheet('Resumen Gerencial');
  sheet.columns = [
    { width: 22 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 13 },
    { width: 13 },
    { width: 13 },
    { width: 13 },
    { width: 13 },
    { width: 13 },
  ];

  // Banner
  sheet.addRow([`SEPCON — Resumen Gerencial (${scopeTitle})`]);
  sheet.mergeCells('A1:J1');
  const t = sheet.getCell('A1');
  t.font = { name: 'Calibri', size: 14, bold: true, color: { argb: HEADER_TEXT } };
  t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CORPORATE_NAVY } };
  t.alignment = { vertical: 'middle', indent: 1 };
  sheet.getRow(1).height = 30;

  sheet.addRow([`Fecha de emisión: ${new Date().toLocaleString('es-PE')}   |   Total de botellas: ${bottles.length}`]);
  sheet.mergeCells('A2:J2');
  const st = sheet.getCell('A2');
  st.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF334155' } };
  st.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2FE' } };
  st.alignment = { vertical: 'middle', indent: 1 };
  sheet.getRow(2).height = 20;

  sheet.addRow([]);

  // Section 1: Totals by Gas Type (with State, Location & Ownership)
  const s1Title = sheet.addRow(['1. RESUMEN POR TIPO DE GAS, ESTADO, UBICACIÓN Y PROPIETARIO']);
  sheet.mergeCells(`A${s1Title.number}:J${s1Title.number}`);
  s1Title.getCell(1).font = { bold: true, size: 11, color: { argb: CORPORATE_NAVY } };

  const header = sheet.addRow([
    'Tipo de Gas',
    'LLENO',
    'VACÍO',
    'TOTAL',
    'Malvinas',
    'Lima',
    'Pucallpa',
    'Alquilado',
    'Prestado',
    'SEPCON',
  ]);
  header.height = 24;
  header.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: HEADER_TEXT } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF13315C' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  GAS_OPTIONS.forEach((gas) => {
    const sub = bottles.filter((b) => b.descripcionGas === gas);
    const gf = GAS_EXCEL_FILLS[gas];
    const row = sheet.addRow([
      gas,
      sub.filter((b) => b.estadoCarga === EstadoCargaType.LLENO).length,
      sub.filter((b) => b.estadoCarga === EstadoCargaType.VACIO).length,
      sub.length,
      sub.filter((b) => b.ubicacion === UbicacionType.MALVINAS).length,
      sub.filter((b) => b.ubicacion === UbicacionType.LIMA).length,
      sub.filter((b) => b.ubicacion === UbicacionType.PUCALLPA).length,
      sub.filter((b) => b.propietario === PropietarioType.ALQUILADO).length,
      sub.filter((b) => b.propietario === PropietarioType.PRESTADO).length,
      sub.filter((b) => b.propietario === PropietarioType.SEPCON).length,
    ]);
    row.height = 21;
    applyThinBorders(row, 10);
    row.eachCell((cell, colNum) => {
      cell.alignment = { vertical: 'middle', horizontal: colNum === 1 ? 'left' : 'center' };
      if (colNum === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: gf.bg } };
        cell.font = { bold: true, color: { argb: gf.text } };
      } else if (colNum === 2) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FULL_BG } };
        cell.font = { bold: true, color: { argb: FULL_TEXT } };
      } else if (colNum === 3) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EMPTY_BG } };
        cell.font = { bold: true, color: { argb: EMPTY_TEXT } };
      } else if (colNum === 4) {
        cell.font = { bold: true, color: { argb: CORPORATE_NAVY } };
      }
    });
  });

  const totalLleno = bottles.filter((b) => b.estadoCarga === EstadoCargaType.LLENO).length;
  const totalVacio = bottles.length - totalLleno;

  const totalsRow = sheet.addRow([
    'TOTAL GENERAL',
    totalLleno,
    totalVacio,
    bottles.length,
    bottles.filter((b) => b.ubicacion === UbicacionType.MALVINAS).length,
    bottles.filter((b) => b.ubicacion === UbicacionType.LIMA).length,
    bottles.filter((b) => b.ubicacion === UbicacionType.PUCALLPA).length,
    bottles.filter((b) => b.propietario === PropietarioType.ALQUILADO).length,
    bottles.filter((b) => b.propietario === PropietarioType.PRESTADO).length,
    bottles.filter((b) => b.propietario === PropietarioType.SEPCON).length,
  ]);
  totalsRow.height = 24;
  totalsRow.eachCell((cell, colNum) => {
    cell.font = { bold: true, color: { argb: CORPORATE_NAVY } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.alignment = { vertical: 'middle', horizontal: colNum === 1 ? 'left' : 'center' };
    cell.border = {
      top: { style: 'medium', color: { argb: CORPORATE_NAVY } },
      bottom: { style: 'medium', color: { argb: CORPORATE_NAVY } },
      left: { style: 'thin', color: { argb: BORDER_COLOR } },
      right: { style: 'thin', color: { argb: BORDER_COLOR } },
    };
  });

  sheet.addRow([]);

  // Section 2: Summary by Location
  const s2Title = sheet.addRow(['2. RESUMEN POR UBICACIÓN (STOCK Y DESPACHOS)']);
  sheet.mergeCells(`A${s2Title.number}:E${s2Title.number}`);
  s2Title.getCell(1).font = { bold: true, size: 11, color: { argb: CORPORATE_NAVY } };

  const locHeader = sheet.addRow(['Ubicación', 'LLENO', 'VACÍO', 'TOTAL', '% Participación']);
  locHeader.height = 22;
  locHeader.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: HEADER_TEXT } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF13315C' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  [UbicacionType.MALVINAS, UbicacionType.LIMA, UbicacionType.PUCALLPA].forEach((loc) => {
    const sub = bottles.filter((b) => b.ubicacion === loc);
    const lf = LOCATION_EXCEL_FILLS[loc];
    const pct = bottles.length > 0 ? `${Math.round((sub.length / bottles.length) * 100)}%` : '0%';
    const row = sheet.addRow([
      loc,
      sub.filter((b) => b.estadoCarga === EstadoCargaType.LLENO).length,
      sub.filter((b) => b.estadoCarga === EstadoCargaType.VACIO).length,
      sub.length,
      pct,
    ]);
    row.height = 21;
    applyThinBorders(row, 5);
    row.eachCell((cell, colNum) => {
      cell.alignment = { vertical: 'middle', horizontal: colNum === 1 ? 'left' : 'center' };
      if (colNum === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: lf.bg } };
        cell.font = { bold: true, color: { argb: lf.text } };
      } else if (colNum === 4) {
        cell.font = { bold: true };
      }
    });
  });

  sheet.addRow([]);

  // Section 3: Summary by State (LLENO vs VACÍO)
  const s3Title = sheet.addRow(['3. RESUMEN POR ESTADO DE CARGA']);
  sheet.mergeCells(`A${s3Title.number}:C${s3Title.number}`);
  s3Title.getCell(1).font = { bold: true, size: 11, color: { argb: CORPORATE_NAVY } };

  const estHeader = sheet.addRow(['Estado de Carga', 'Cantidad', '% del Total']);
  estHeader.height = 22;
  estHeader.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: HEADER_TEXT } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF13315C' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  [
    {
      label: 'LLENO',
      count: totalLleno,
      bg: FULL_BG,
      text: FULL_TEXT,
    },
    {
      label: 'VACÍO',
      count: totalVacio,
      bg: EMPTY_BG,
      text: EMPTY_TEXT,
    },
  ].forEach((stItem) => {
    const pct = bottles.length > 0 ? `${Math.round((stItem.count / bottles.length) * 100)}%` : '0%';
    const row = sheet.addRow([stItem.label, stItem.count, pct]);
    row.height = 21;
    applyThinBorders(row, 3);
    row.eachCell((cell, colNum) => {
      cell.alignment = { vertical: 'middle', horizontal: colNum === 1 ? 'left' : 'center' };
      if (colNum === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: stItem.bg } };
        cell.font = { bold: true, color: { argb: stItem.text } };
      }
    });
  });
}

function addMovementsSheet(workbook: ExcelJS.Workbook, movements: MovementRecord[]): void {
  const sheet = workbook.addWorksheet('Historial Movimientos');
  sheet.columns = [
    { header: 'Fecha / Hora', key: 'fecha', width: 20 },
    { header: 'Tipo Movimiento', key: 'tipo', width: 16 },
    { header: 'N° Botella', key: 'numBot', width: 16 },
    { header: 'Gas', key: 'gas', width: 15 },
    { header: 'Origen', key: 'origen', width: 14 },
    { header: 'Destino', key: 'destino', width: 14 },
    { header: 'Estado', key: 'estado', width: 12 },
    { header: 'GR Asociada', key: 'gr', width: 18 },
    { header: 'Enlace GR', key: 'url', width: 32 },
    { header: 'Observaciones', key: 'obs', width: 34 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: HEADER_TEXT } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CORPORATE_NAVY } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  movements.forEach((m) => {
    const row = sheet.addRow({
      fecha: formatTimestampDisplay(m.createdAt),
      tipo: m.tipo,
      numBot: m.numBot,
      gas: m.descripcionGas,
      origen: m.ubicacionOrigen || '—',
      destino: m.ubicacionDestino,
      estado: m.estadoCarga,
      gr: m.grNumero || '',
      url: m.documentoUrl || '',
      obs: m.observaciones || '',
    });
    applyThinBorders(row, 10);
  });
}

async function triggerDownload(workbook: ExcelJS.Workbook, fileName: string): Promise<void> {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportFolderToExcel(
  allBottles: BottleRecord[],
  scope: FolderTab,
  movements: MovementRecord[] = [],
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SEPCON Control de Botellas';
  workbook.created = new Date();
  const dateTag = getTodayIsoDate();

  if (scope === FolderTab.CONSOLIDADO || scope === FolderTab.GERENCIAL) {
    addSummarySheet(workbook, allBottles, 'Consolidado General');
    const sAll = workbook.addWorksheet('Consolidado General');
    applySheetStyling(sAll, 'Consolidado General de Botellas', allBottles);

    const sMlv = workbook.addWorksheet('Almacén Malvinas');
    applySheetStyling(
      sMlv,
      'Carpeta: Almacén Malvinas (En Stock)',
      allBottles.filter((b) => b.ubicacion === UbicacionType.MALVINAS),
    );

    const sLima = workbook.addWorksheet('Despachados Lima');
    applySheetStyling(
      sLima,
      'Carpeta: Despachados a Lima',
      allBottles.filter((b) => b.ubicacion === UbicacionType.LIMA),
    );

    const sPuc = workbook.addWorksheet('Despachados Pucallpa');
    applySheetStyling(
      sPuc,
      'Carpeta: Despachados a Pucallpa',
      allBottles.filter((b) => b.ubicacion === UbicacionType.PUCALLPA),
    );

    if (movements.length > 0) {
      addMovementsSheet(workbook, movements);
    }

    await triggerDownload(workbook, `SEPCON_Botellas_Reporte_Gerencial_${dateTag}.xlsx`);
    return;
  }

  const folderLabelMap: Record<
    Exclude<FolderTab, FolderTab.CONSOLIDADO | FolderTab.GERENCIAL | FolderTab.USUARIOS>,
    { tab: string; title: string; file: string }
  > = {
    [FolderTab.MALVINAS]: {
      tab: 'Almacén Malvinas',
      title: 'Carpeta: Almacén Malvinas (En Stock)',
      file: `SEPCON_Almacen_Malvinas_${dateTag}.xlsx`,
    },
    [FolderTab.LIMA]: {
      tab: 'Despachados Lima',
      title: 'Carpeta: Despachados a Lima',
      file: `SEPCON_Despachados_Lima_${dateTag}.xlsx`,
    },
    [FolderTab.PUCALLPA]: {
      tab: 'Despachados Pucallpa',
      title: 'Carpeta: Despachados a Pucallpa',
      file: `SEPCON_Despachados_Pucallpa_${dateTag}.xlsx`,
    },
  };

  if (scope === FolderTab.USUARIOS) {
    return;
  }

  const info = folderLabelMap[scope];
  const filtered = allBottles.filter((b) => b.ubicacion === (scope as unknown as UbicacionType));
  addSummarySheet(workbook, filtered, info.tab);
  const sheet = workbook.addWorksheet(info.tab);
  applySheetStyling(sheet, info.title, filtered);
  await triggerDownload(workbook, info.file);
}

export async function downloadExcelTemplate(): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Plantilla Ingreso');

  const templateCols = [
    { header: 'GR Ingreso Proveedor', width: 22 },
    { header: 'Fecha Ingreso a Obra', width: 20 },
    { header: 'GR Ingreso a Obra', width: 20 },
    { header: 'Centro de Costo', width: 16 },
    { header: 'Pedido', width: 18 },
    { header: 'Descripción (Gas)', width: 18 },
    { header: 'NUM_BOT', width: 18 },
    { header: 'Propietario', width: 16 },
    { header: 'Condición / Proveedor', width: 22 },
    { header: 'Estado de Carga', width: 16 },
    { header: 'Ubicación', width: 16 },
    { header: 'GR Salida Malvinas', width: 20 },
    { header: 'Observaciones', width: 28 },
  ];

  sheet.columns = templateCols;
  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: HEADER_TEXT } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CORPORATE_NAVY } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  sheet.addRow([
    'T001-005100',
    getTodayIsoDate(),
    'GR-MLV-0201',
    '4000.03',
    'OC-2026-0901',
    'ARGON',
    'KC99AB1',
    'ALQUILADO',
    'AIR PRODUCTS',
    'LLENO',
    'MALVINAS',
    '',
    'Ejemplo de fila — puedes borrarla',
  ]);

  for (let r = 2; r <= 200; r += 1) {
    sheet.getCell(`F${r}`).dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: ['"ARGON,NITROGENO,ACETILENO,OXIGENO"'],
    };
    sheet.getCell(`H${r}`).dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: ['"ALQUILADO,PRESTADO,SEPCON"'],
    };
    sheet.getCell(`I${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"AIR PRODUCTS,LINDE,AID,SEPCON"'],
    };
    sheet.getCell(`J${r}`).dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: ['"LLENO,VACÍO"'],
    };
    sheet.getCell(`K${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"MALVINAS,LIMA,PUCALLPA"'],
    };
  }

  await triggerDownload(workbook, 'SEPCON_Plantilla_Control_Botellas.xlsx');
}

function normalizeHeader(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function extractCellString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val).trim();
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'object') {
    if ('result' in val && val.result !== undefined) {
      return extractCellString(val.result as ExcelJS.CellValue);
    }
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((t) => t.text).join('').trim();
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text.trim();
    }
  }
  return '';
}

function parseExcelDateToIso(val: ExcelJS.CellValue): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number' && val > 25000 && val < 80000) {
    const utcDays = Math.floor(val - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = extractCellString(val);
  if (BLUEPRINT_PATTERNS.fechaIngresoObra.test(str)) return str;
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    const y = dmyMatch[3];
    return `${y}-${m}-${d}`;
  }
  return getTodayIsoDate();
}

function parseGas(raw: string): GasType | null {
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
  if (clean.includes('ARGON') || clean === 'AR') return GasType.ARGON;
  if (clean.includes('NITRO')) return GasType.NITROGENO;
  if (clean.includes('ACETIL')) return GasType.ACETILENO;
  if (clean.includes('OXIG')) return GasType.OXIGENO;
  return null;
}

function parsePropietario(raw: string): PropietarioType {
  const clean = raw.toUpperCase().trim();
  if (clean.includes('ALQUIL')) return PropietarioType.ALQUILADO;
  if (clean.includes('PREST')) return PropietarioType.PRESTADO;
  if (clean.includes('SEPCON')) return PropietarioType.SEPCON;
  return PROPIETARIO_OPTIONS[0];
}

function parseEstado(raw: string): EstadoCargaType {
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
  if (clean.includes('VAC')) return EstadoCargaType.VACIO;
  return EstadoCargaType.LLENO;
}

function parseUbicacion(raw: string): UbicacionType {
  const clean = raw.toUpperCase().trim();
  if (clean.includes('LIMA')) return UbicacionType.LIMA;
  if (clean.includes('PUCALL')) return UbicacionType.PUCALLPA;
  return UbicacionType.MALVINAS;
}

export async function parseExcelImport(
  file: File,
  existingSerials: Set<string>,
): Promise<{ validRows: ImportRowCandidate[]; issues: ImportValidationIssue[] }> {
  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return {
      validRows: [],
      issues: [{ rowNumber: 0, reason: 'El archivo Excel no contiene hojas válidas.' }],
    };
  }

  let headerRowIndex = 1;
  let colMap: Record<string, number> = {};

  for (let r = 1; r <= Math.min(6, sheet.rowCount); r += 1) {
    const row = sheet.getRow(r);
    const tempMap: Record<string, number> = {};
    row.eachCell((cell, colNum) => {
      const h = normalizeHeader(extractCellString(cell.value));
      if (!h) return;
      if (h.includes('gringresoprov') || h === 'grproveedor') tempMap.grIngresoProveedor = colNum;
      else if (h.includes('fechaingreso') || h === 'fecha') tempMap.fechaIngresoObra = colNum;
      else if (h.includes('gringresoobra') || h === 'grobra') tempMap.grIngresoObra = colNum;
      else if (h.includes('centro') || h === 'cc') tempMap.centroCosto = colNum;
      else if (h.includes('pedido') || h === 'oc') tempMap.pedido = colNum;
      else if (h.includes('descripcion') || h.includes('gas')) tempMap.descripcionGas = colNum;
      else if (
        h.includes('numbot') ||
        h.includes('nbotella') ||
        h.includes('botella') ||
        h.includes('serie')
      )
        tempMap.numBot = colNum;
      else if (h.includes('propietario')) tempMap.propietario = colNum;
      else if (h.includes('condicion') || h.includes('proveedor')) tempMap.condicionProveedor = colNum;
      else if (h.includes('estado') || h.includes('carga')) tempMap.estadoCarga = colNum;
      else if (h.includes('ubicacion') || h.includes('carpeta') || h.includes('destino'))
        tempMap.ubicacion = colNum;
      else if (h.includes('grsalida') || h.includes('salida')) tempMap.grSalidaMalvinas = colNum;
      else if (h.includes('observa')) tempMap.observaciones = colNum;
    });

    if (tempMap.numBot || tempMap.descripcionGas) {
      headerRowIndex = r;
      colMap = tempMap;
      break;
    }
  }

  if (!colMap.numBot || !colMap.descripcionGas) {
    return {
      validRows: [],
      issues: [
        {
          rowNumber: 1,
          reason:
            'No se encontraron las columnas obligatorias "Descripción (Gas)" y "NUM_BOT" (N° Botella). Descarga la plantilla Excel para ver el formato.',
        },
      ],
    };
  }

  const validRows: ImportRowCandidate[] = [];
  const issues: ImportValidationIssue[] = [];

  for (let r = headerRowIndex + 1; r <= sheet.rowCount; r += 1) {
    const row = sheet.getRow(r);
    const rawNumBot = extractCellString(row.getCell(colMap.numBot).value);
    const rawGas = extractCellString(row.getCell(colMap.descripcionGas).value);

    if (!rawNumBot && !rawGas) continue;

    const numBot = sanitizeNumBot(rawNumBot);
    if (!numBot || !BLUEPRINT_PATTERNS.numBot.test(numBot)) {
      issues.push({
        rowNumber: r,
        numBot: rawNumBot,
        reason: 'N° Botella (NUM_BOT) vacío o con caracteres inválidos.',
      });
      continue;
    }

    const gas = parseGas(rawGas);
    if (!gas) {
      issues.push({
        rowNumber: r,
        numBot,
        reason: `Gas "${rawGas}" no reconocido. Usa: ARGON, NITROGENO, ACETILENO u OXIGENO.`,
      });
      continue;
    }

    const grIngresoProveedor = colMap.grIngresoProveedor
      ? extractCellString(row.getCell(colMap.grIngresoProveedor).value)
          .toUpperCase()
          .slice(0, BLUEPRINT_LIMITS.grIngresoProveedor)
      : '';
    const fechaIngresoObra = colMap.fechaIngresoObra
      ? parseExcelDateToIso(row.getCell(colMap.fechaIngresoObra).value)
      : getTodayIsoDate();
    const grIngresoObra = colMap.grIngresoObra
      ? extractCellString(row.getCell(colMap.grIngresoObra).value)
          .toUpperCase()
          .slice(0, BLUEPRINT_LIMITS.grIngresoObra)
      : '';
    const centroCosto = colMap.centroCosto
      ? extractCellString(row.getCell(colMap.centroCosto).value)
          .toUpperCase()
          .slice(0, BLUEPRINT_LIMITS.centroCosto)
      : '';
    const pedido = colMap.pedido
      ? extractCellString(row.getCell(colMap.pedido).value)
          .toUpperCase()
          .slice(0, BLUEPRINT_LIMITS.pedido)
      : '';
    const propietario = colMap.propietario
      ? parsePropietario(extractCellString(row.getCell(colMap.propietario).value))
      : PropietarioType.ALQUILADO;
    const condicionProveedor =
      (colMap.condicionProveedor
        ? extractCellString(row.getCell(colMap.condicionProveedor).value)
            .toUpperCase()
            .slice(0, BLUEPRINT_LIMITS.condicionProveedor)
        : '') || 'SEPCON';
    const estadoCarga = colMap.estadoCarga
      ? parseEstado(extractCellString(row.getCell(colMap.estadoCarga).value))
      : EstadoCargaType.LLENO;
    const rawUbicacion = colMap.ubicacion
      ? parseUbicacion(extractCellString(row.getCell(colMap.ubicacion).value))
      : UbicacionType.MALVINAS;
    const grSalidaMalvinas = colMap.grSalidaMalvinas
      ? extractCellString(row.getCell(colMap.grSalidaMalvinas).value)
          .toUpperCase()
          .slice(0, BLUEPRINT_LIMITS.grSalidaMalvinas)
      : '';
    const observaciones = colMap.observaciones
      ? extractCellString(row.getCell(colMap.observaciones).value).slice(
          0,
          BLUEPRINT_LIMITS.observaciones,
        )
      : '';

    const ubicacion =
      (rawUbicacion === UbicacionType.LIMA || rawUbicacion === UbicacionType.PUCALLPA) &&
      grSalidaMalvinas.length > 0
        ? rawUbicacion
        : UbicacionType.MALVINAS;

    validRows.push({
      rowNumber: r,
      grIngresoProveedor,
      fechaIngresoObra,
      grIngresoObra,
      centroCosto,
      pedido,
      descripcionGas: gas,
      numBot,
      propietario,
      condicionProveedor,
      estadoCarga,
      ubicacion,
      grSalidaMalvinas: ubicacion === UbicacionType.MALVINAS ? '' : grSalidaMalvinas,
      observaciones,
      isDuplicateInStock: existingSerials.has(numBot),
    });
  }

  return { validRows, issues };
}
