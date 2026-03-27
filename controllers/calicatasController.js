// controllers/calicatasController.js
const calicatasModel = require('../models/calicatasModels');
const multer = require('multer');
const PDFDocument = require('pdfkit');
const sfrModel = require('../models/sfrModels'); // si lo usas para insertar SFR
const calicataAlertasService = require('../services/calicataAlertasService');
const { formatDateForDisplay } = require('../utils/dateUtils');
const {
  normalizeTreatments,
  validateTreatments,
  buildTreatmentPersistencePayload,
} = require('../utils/tratamientosUtils');

// Multer (si subes imagen en el formulario)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

const ALERTAS_PER_PAGE = 5;
const PDF_PAGE_MARGIN = 24;
const PDF_COLUMN_GAP = 16;
const PDF_ROW_GAP = 14;
const PDF_CARD_PADDING = 10;
const PDF_ALERTA_DETALLE_MARGIN = 38;
const PDF_DETAIL_SECTION_GAP = 10;
const ENABLE_TREATMENTS = false;
const TREATMENT_TYPE_OPTIONS = [
  { value: 'desplazador_sales', label: 'Desplazador de sales' },
  { value: 'detergente', label: 'Detergente' },
  { value: 'otro', label: 'Otro' },
];

function getPanelAlertasFilters(source = {}) {
  return {
    fundo: source.fundo || '',
    campo: source.campo || '',
    variedad: source.variedad || '',
    fecha_inicio: source.fecha_inicio || '',
    fecha_fin: source.fecha_fin || '',
    tipo_alerta: calicataAlertasService.normalizeAlertType(source.tipo_alerta || ''),
  };
}

function chunkArray(items, size) {
  const chunks = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

async function getPanelAlertasResult(filters) {
  const rawRows = await calicatasModel.getPanelAlertasData(filters);
  return calicataAlertasService.buildAlertPanel(rawRows, {
    tipoAlerta: filters.tipo_alerta,
  });
}

function mapCalicataToAlertRows(calicata, datos = []) {
  const baseRow = {
    id_calicata: calicata.id_calicata,
    fecha: calicata.fecha,
    nombre_fundo: calicata.fundo,
    nombre_campo: calicata.campo,
    nombre_variedad: calicata.variedad,
    codigo_cuartel: calicata.cuartel,
    ph_agua: calicata.ph,
    conductividad_agua: calicata.conductividad_agua,
    nota_sistema_radicular: calicata.nota_sistema_radicular,
  };

  if (!datos.length) {
    return [{
      ...baseRow,
      id_dato: null,
      conductividad_electrica: null,
      rango_profundidad: null,
      nombre_lado: null,
    }];
  }

  return datos.map((dato) => ({
    ...baseRow,
    id_dato: dato.id_dato,
    conductividad_electrica: dato.conductividad_electrica,
    rango_profundidad: dato.rango_profundidad,
    nombre_lado: dato.nombre_lado,
  }));
}

async function getPanelAlertaById(idCalicata) {
  const [calicata, datos] = await Promise.all([
    calicatasModel.getCalicataById(idCalicata),
    calicatasModel.getDatosCalicataById(idCalicata),
  ]);

  if (!calicata) {
    return null;
  }

  const alertas = calicataAlertasService.buildAlertPanel(
    mapCalicataToAlertRows(calicata, datos)
  );

  return alertas.find((alerta) => alerta.id_calicata === Number(idCalicata)) || null;
}

async function enrichAlertasWithComparison(alertas = []) {
  return Promise.all(
    alertas.map(async (calicata) => {
      const anterior = await calicatasModel.getPreviousCalicataByContext(calicata.id_calicata);

      if (!anterior) {
        return {
          ...calicata,
          comparacionAnterior: null,
        };
      }

      const datosAnteriores = await calicatasModel.getDatosCalicataById(anterior.id_calicata);

      return {
        ...calicata,
        comparacionAnterior: calicataAlertasService.buildClosestPreviousComparison(
          calicata,
          anterior,
          datosAnteriores
        ),
      };
    })
  );
}

function paginateItems(items, page, perPage) {
  const totalItems = items.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / perPage);
  const safePage = totalPages === 0 ? 1 : Math.min(Math.max(page, 1), totalPages);
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * perPage;
  const endIndex = totalItems === 0 ? 0 : Math.min(startIndex + perPage, totalItems);

  return {
    items: items.slice(startIndex, endIndex),
    page: safePage,
    perPage,
    totalItems,
    totalPages,
    hasPreviousPage: safePage > 1,
    hasNextPage: safePage < totalPages,
    startItem: totalItems === 0 ? 0 : startIndex + 1,
    endItem: endIndex,
  };
}

function formatDate(fecha) {
  return formatDateForDisplay(fecha);
}

function formatAlertaDepthLabel(profundidad) {
  const labels = {
    '020': '00-20',
    '2040': '20-40',
    '4060': '40-60',
    '6080': '60-80',
  };

  return labels[profundidad] || profundidad;
}

function sanitizeFilePart(value) {
  return String(value)
    .replace(/[^\w-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

function buildAlertasPdfPages(calicatas) {
  const firstPageItems = calicatas.slice(0, 2);
  const remainingItems = calicatas.slice(2);
  const remainingChunks = chunkArray(remainingItems, 4);
  const pages = [];

  if (firstPageItems.length > 0) {
    pages.push({
      showTitle: true,
      items: firstPageItems,
    });
  }

  remainingChunks.forEach((chunk) => {
    pages.push({
      showTitle: false,
      items: chunk,
    });
  });

  return pages;
}

function getPdfPageLayout(doc, showTitle) {
  const usableWidth = doc.page.width - (PDF_PAGE_MARGIN * 2);
  const topOffset = showTitle ? 62 : 28;
  const usableHeight = doc.page.height - PDF_PAGE_MARGIN - topOffset - 18;

  return {
    left: PDF_PAGE_MARGIN,
    top: topOffset,
    usableWidth,
    usableHeight,
    cardWidth: (usableWidth - PDF_COLUMN_GAP) / 2,
    cardHeight: (usableHeight - PDF_ROW_GAP) / 2,
  };
}

function drawPdfHeader(doc, { showTitle, totalItems }) {
  if (!showTitle) return;

  doc
    .fillColor('#198754')
    .font('Helvetica-Bold')
    .fontSize(17)
    .text('Calicatas con anomalías', PDF_PAGE_MARGIN, PDF_PAGE_MARGIN, {
      width: doc.page.width - (PDF_PAGE_MARGIN * 2),
      align: 'center',
    });

  doc
    .fillColor('#555555')
    .font('Helvetica')
    .fontSize(9)
    .text(
      `Exportación del panel de alertas. Total exportado: ${totalItems}`,
      PDF_PAGE_MARGIN,
      PDF_PAGE_MARGIN + 21,
      {
        width: doc.page.width - (PDF_PAGE_MARGIN * 2),
        align: 'center',
      }
    );
}

function drawPdfFooter(doc, pageNumber, totalPages) {
  const footerY = doc.page.height - doc.page.margins.bottom - 10;

  doc
    .fillColor('#777777')
    .font('Helvetica')
    .fontSize(8)
    .text(
      `Página ${pageNumber} de ${totalPages}`,
      PDF_PAGE_MARGIN,
      footerY,
      {
        width: doc.page.width - (PDF_PAGE_MARGIN * 2),
        align: 'center',
        lineBreak: false,
      }
    );
}

function drawLabelValue(doc, x, y, label, value, { width, alert = false } = {}) {
  doc
    .fillColor('#5d6c63')
    .font('Helvetica-Bold')
    .fontSize(7.2)
    .text(`${label}:`, x, y, {
      width: 50,
      lineBreak: false,
    });

  doc
    .fillColor(alert ? '#c62828' : '#2f2f2f')
    .font(alert ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(7.2)
    .text(String(value), x + 50, y, {
      width,
      lineBreak: false,
    });
}

function drawConductividadTable(doc, calicata, x, y, width) {
  const firstCol = 48;
  const otherCol = (width - firstCol) / 3;
  const colWidths = [firstCol, otherCol, otherCol, otherCol];
  const rowHeight = 14;
  const headers = ['Prof.', 'OLR', 'PLT', 'LLR'];
  let rowY = y;
  let currentX = x;

  headers.forEach((header, index) => {
    doc
      .lineWidth(0.35)
      .fillColor('#eaf7ee')
      .rect(currentX, rowY, colWidths[index], rowHeight)
      .fillAndStroke('#eaf7ee', '#c7ddd0');

    doc
      .fillColor('#1f4d32')
      .font('Helvetica-Bold')
      .fontSize(7)
      .text(header, currentX, rowY + 3.5, {
        width: colWidths[index],
        align: 'center',
        lineBreak: false,
      });

    currentX += colWidths[index];
  });

  rowY += rowHeight;

  calicata.matrizConductividad.forEach((fila) => {
    currentX = x;
    const values = [fila.profundidadLabel, ...fila.cells];

    values.forEach((value, index) => {
      const isAlertCell = index > 0 && value.comprometido;
      const backgroundColor = isAlertCell ? '#fdeaea' : '#ffffff';
      const textColor = isAlertCell ? '#c62828' : '#333333';
      const cellText = index === 0 ? value : value.conductividadTexto;

      doc
        .lineWidth(0.3)
        .fillColor(backgroundColor)
        .rect(currentX, rowY, colWidths[index], rowHeight)
        .fillAndStroke(backgroundColor, '#d8d8d8');

      doc
        .fillColor(textColor)
        .font(index === 0 || isAlertCell ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(6.9)
        .text(cellText, currentX, rowY + 3.5, {
          width: colWidths[index],
          align: 'center',
          lineBreak: false,
        });

      currentX += colWidths[index];
    });

    rowY += rowHeight;
  });
}

function drawCalicataCard(doc, calicata, position) {
  const { x, y, width, height } = position;
  const contentX = x + PDF_CARD_PADDING;
  const contentWidth = width - (PDF_CARD_PADDING * 2);
  const detailsWidth = Math.min(165, Math.max(145, contentWidth * 0.48));
  const tableX = contentX + detailsWidth + 8;
  const tableWidth = contentWidth - detailsWidth - 8;

  doc
    .roundedRect(x, y, width, height, 8)
    .fillAndStroke('#ffffff', '#dce8df');

  doc
    .fillColor('#198754')
    .font('Helvetica-Bold')
    .fontSize(10.2)
    .text(`Calicata #${calicata.id_calicata}`, contentX, y + 8, {
      width: contentWidth,
      lineBreak: false,
    });

  const alertLabels = [];
  if (calicata.alertaConductividad) alertLabels.push('ALERTA CONDUCTIVIDAD');
  if (calicata.alertaNotaRadicular) alertLabels.push('ALERTA NOTA RADICULAR');

  if (alertLabels.length) {
    doc
      .fillColor('#c62828')
      .font('Helvetica-Bold')
      .fontSize(7.2)
      .text(alertLabels.join(' | '), contentX, y + 22, {
        width: contentWidth,
      });
  }

  const rows = [
    { label: 'Fecha', value: formatDate(calicata.fecha), alert: false },
    { label: 'Fundo', value: calicata.fundo, alert: false },
    { label: 'Campo', value: calicata.campo, alert: false },
    { label: 'Cuartel', value: calicata.cuartel, alert: false },
    { label: 'Variedad', value: calicata.variedad, alert: false },
    { label: 'C. agua', value: calicata.conductividadAguaTexto, alert: false },
    { label: 'Resumen', value: calicata.resumenConductividad, alert: false },
    { label: 'Puntos', value: String(calicata.puntosComprometidos), alert: calicata.puntosComprometidos > 0 },
    { label: 'Nota rad.', value: calicata.notaRadicularTexto, alert: calicata.alertaNotaRadicular },
  ];

  let rowY = y + 38;
  rows.forEach(({ label, value, alert }) => {
    drawLabelValue(doc, contentX, rowY, label, value, {
      width: detailsWidth - 54,
      alert,
    });
    rowY += 11;
  });

  doc
    .fillColor('#666666')
    .font('Helvetica')
    .fontSize(6.8)
    .text('Umbral: punto >= agua + 0.60', contentX, y + height - 16, {
      width: detailsWidth,
      lineBreak: false,
    });

  doc
    .fillColor('#5d6c63')
    .font('Helvetica-Bold')
    .fontSize(7.2)
    .text('Detalle conductividad', tableX, y + 38, {
      width: tableWidth,
      align: 'center',
      lineBreak: false,
    });

  drawConductividadTable(doc, calicata, tableX, y + 49, tableWidth);
}

function drawPdfPage(doc, { showTitle, items, pageNumber, totalPages, totalItems }) {
  const layout = getPdfPageLayout(doc, showTitle);

  drawPdfHeader(doc, { showTitle, totalItems });

  items.forEach((calicata, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const position = {
      x: layout.left + (col * (layout.cardWidth + PDF_COLUMN_GAP)),
      y: layout.top + (row * (layout.cardHeight + PDF_ROW_GAP)),
      width: layout.cardWidth,
      height: layout.cardHeight,
    };

    drawCalicataCard(doc, calicata, position);
  });

  drawPdfFooter(doc, pageNumber, totalPages);
}

function ensureDetailPdfSpace(doc, minHeight) {
  const limitY = doc.page.height - doc.page.margins.bottom;

  if (doc.y + minHeight <= limitY) {
    return;
  }

  doc.addPage();
}

function renderCompactKeyValueGrid(doc, rows = [], options = {}) {
  const columns = options.columns || 2;
  const labelWidth = options.labelWidth || 72;
  const rowHeight = options.rowHeight || 15;
  const columnGap = options.columnGap || 16;
  const availableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const columnWidth = (availableWidth - (columnGap * (columns - 1))) / columns;
  const totalHeight = Math.ceil(rows.length / columns) * rowHeight;

  ensureDetailPdfSpace(doc, totalHeight + 2);

  const startX = doc.page.margins.left;
  const startY = doc.y;

  rows.forEach((row, index) => {
    const columnIndex = index % columns;
    const rowIndex = Math.floor(index / columns);
    const x = startX + (columnIndex * (columnWidth + columnGap));
    const y = startY + (rowIndex * rowHeight);

    doc
      .fillColor('#5d6c63')
      .font('Helvetica-Bold')
      .fontSize(8.4)
      .text(`${row.label}:`, x, y, {
        width: labelWidth,
        lineBreak: false,
      });

    doc
      .fillColor('#202020')
      .font('Helvetica')
      .fontSize(8.7)
      .text(String(row.value ?? '-'), x + labelWidth, y, {
        width: columnWidth - labelWidth,
      });
  });

  doc.y = startY + totalHeight + 2;
}

function renderSummaryRow(doc, leftItem, rightItem, options = {}) {
  const availableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const columnGap = options.columnGap || 16;
  const rowHeight = options.rowHeight || 15;
  const labelWidth = options.labelWidth || 86;
  const columnWidth = (availableWidth - columnGap) / 2;
  const startX = doc.page.margins.left;
  const startY = doc.y;

  ensureDetailPdfSpace(doc, rowHeight + 2);

  [leftItem, rightItem].forEach((item, index) => {
    if (!item) {
      return;
    }

    const itemLabelWidth = item.labelWidth || labelWidth;
    const x = startX + (index * (columnWidth + columnGap));

    doc
      .fillColor('#5d6c63')
      .font('Helvetica-Bold')
      .fontSize(8.4)
      .text(`${item.label}:`, x, startY, {
        width: itemLabelWidth,
        lineBreak: false,
      });

    doc
      .fillColor('#202020')
      .font('Helvetica')
      .fontSize(8.7)
      .text(String(item.value ?? '-'), x + itemLabelWidth, startY, {
        width: columnWidth - itemLabelWidth,
      });
  });

  doc.y = startY + rowHeight;
}

function drawCompactSectionTitle(doc, title, subtitle = '') {
  const estimatedHeight = subtitle ? 30 : 18;
  ensureDetailPdfSpace(doc, estimatedHeight);

  doc
    .fillColor('#1f4d32')
    .font('Helvetica-Bold')
    .fontSize(11.5)
    .text(title, doc.page.margins.left, doc.y, {
      width: doc.page.width - (doc.page.margins.left * 2),
    });

  if (subtitle) {
    doc
      .moveDown(0.15)
      .fillColor('#6b776f')
      .font('Helvetica')
      .fontSize(8.5)
      .text(subtitle, {
        width: doc.page.width - (doc.page.margins.left * 2),
      });
  }

  doc.moveDown(0.35);
}

function estimateCompactTableHeight({ rowCount, rowHeight = 16, includeTitle = false }) {
  const titleHeight = includeTitle ? 16 : 0;
  const headerHeight = rowHeight;
  return titleHeight + headerHeight + (rowCount * rowHeight) + 6;
}

function drawCompactTable(doc, config) {
  const {
    title,
    headers,
    rows,
    columnWidths,
    rowHeight = 16,
  } = config;

  const startX = doc.page.margins.left;
  const availableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const normalizedWidths = columnWidths || headers.map(() => availableWidth / headers.length);

  ensureDetailPdfSpace(doc, estimateCompactTableHeight({
    rowCount: rows.length,
    rowHeight,
    includeTitle: Boolean(title),
  }));

  if (title) {
    doc
      .fillColor('#4f5d55')
      .font('Helvetica-Bold')
      .fontSize(8.8)
      .text(title, startX, doc.y, {
        width: availableWidth,
      });

    doc.moveDown(0.2);
  }

  let rowY = doc.y;
  let currentX = startX;

  headers.forEach((header, index) => {
    doc
      .lineWidth(0.3)
      .fillColor('#eaf4ed')
      .rect(currentX, rowY, normalizedWidths[index], rowHeight)
      .fillAndStroke('#eaf4ed', '#c7ddd0');

    doc
      .fillColor('#1f4d32')
      .font('Helvetica-Bold')
      .fontSize(8.2)
      .text(header, currentX, rowY + 4.5, {
        width: normalizedWidths[index],
        align: 'center',
      });

    currentX += normalizedWidths[index];
  });

  rowY += rowHeight;

  rows.forEach((row) => {
    currentX = startX;

    row.forEach((cell, index) => {
      const backgroundColor = cell.backgroundColor || '#ffffff';
      const textColor = cell.textColor || '#303030';

      doc
        .lineWidth(0.25)
        .fillColor(backgroundColor)
        .rect(currentX, rowY, normalizedWidths[index], rowHeight)
        .fillAndStroke(backgroundColor, '#d8d8d8');

      doc
        .fillColor(textColor)
        .font(cell.bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8.5)
        .text(String(cell.text ?? '-'), currentX + 3, rowY + 4.5, {
          width: normalizedWidths[index] - 6,
          align: cell.align || 'center',
        });

      currentX += normalizedWidths[index];
    });

    rowY += rowHeight;
  });

  doc.y = rowY + 5;
}

function renderResumenActual(doc, calicata) {
  drawCompactSectionTitle(doc, 'Resumen de la calicata actual');
  renderSummaryRow(
    doc,
    { label: 'ID actual', value: calicata.id_calicata },
    { label: 'Fecha actual', value: formatDate(calicata.fecha) }
  );
  renderSummaryRow(
    doc,
    { label: 'Fundo', value: calicata.fundo },
    { label: 'Campo', value: calicata.campo }
  );
  renderSummaryRow(
    doc,
    { label: 'Variedad', value: calicata.variedad },
    { label: 'Cuartel', value: calicata.cuartel }
  );
  renderSummaryRow(
    doc,
    { label: 'pH agua', value: calicata.phAguaTexto },
    { label: 'C.E. agua', value: calicata.conductividadAguaTexto }
  );
  renderSummaryRow(
    doc,
    { label: 'Pts. comprometidos', value: calicata.puntosComprometidos, labelWidth: 102 },
    { label: 'Nota radicular', value: calicata.notaRadicularTexto, labelWidth: 92 }
  );
}

function renderCabeceraComparativa(doc, comparacionAnterior) {
  drawCompactSectionTitle(doc, 'Cabecera comparativa');
  renderCompactKeyValueGrid(doc, [
    { label: 'ID actual', value: comparacionAnterior.header.actual.id },
    { label: 'Fecha actual', value: formatDate(comparacionAnterior.header.actual.fecha) },
    { label: 'ID anterior', value: comparacionAnterior.header.anterior.id },
    { label: 'Fecha anterior', value: formatDate(comparacionAnterior.header.anterior.fecha) },
  ], {
    columns: 2,
    labelWidth: 86,
    rowHeight: 15,
  });
}

function renderTablaAgua(doc, comparacionAnterior) {
  drawCompactSectionTitle(doc, 'Comparacion de agua de riego');
  drawCompactTable(doc, {
    headers: ['Parametro', 'Actual', 'Anterior', 'Diferencia'],
    columnWidths: [140, 120, 120, 120],
    rowHeight: 16,
    rows: [
      [
        { text: 'pH', bold: true, align: 'left' },
        { text: comparacionAnterior.agua.ph.actualTexto },
        { text: comparacionAnterior.agua.ph.anteriorTexto },
        { text: comparacionAnterior.agua.ph.diferenciaTexto },
      ],
      [
        { text: 'C.E. agua', bold: true, align: 'left' },
        { text: comparacionAnterior.agua.conductividad.actualTexto },
        { text: comparacionAnterior.agua.conductividad.anteriorTexto },
        { text: comparacionAnterior.agua.conductividad.diferenciaTexto },
      ],
    ],
  });
}

function renderTablaPuntoAPuntoCompacta(doc, comparacionAnterior) {
  drawCompactSectionTitle(
    doc,
    'Comparacion punto a punto',
    'Tabla consolidada de profundidades 00-20, 20-40, 40-60 y 60-80.'
  );

  drawCompactTable(doc, {
    headers: ['Profundidad', 'Lado', 'Actual', 'Anterior', 'Diferencia', 'Estado'],
    columnWidths: [90, 56, 78, 78, 90, 110],
    rowHeight: 16,
    rows: comparacionAnterior.puntos.map((punto) => [
      { text: formatAlertaDepthLabel(punto.profundidad), bold: true },
      { text: punto.lado, bold: true },
      { text: punto.actualTexto },
      { text: punto.anteriorTexto },
      { text: punto.diferenciaTexto },
      {
        text: punto.estadoTexto,
        bold: true,
        backgroundColor: punto.estadoBadgeClass === 'text-bg-danger'
          ? '#fdf0f0'
          : punto.estadoBadgeClass === 'text-bg-success'
            ? '#edf7ee'
            : '#f4f4f4',
        textColor: punto.estadoBadgeClass === 'text-bg-danger'
          ? '#a92a24'
          : punto.estadoBadgeClass === 'text-bg-success'
            ? '#22653a'
            : '#4b4b4b',
      },
    ]),
  });
}

function drawPanelAlertaComparisonPdf(doc, calicata) {
  const alertLabels = [];
  if (calicata.alertaConductividad) alertLabels.push('Conductividad');
  if (calicata.alertaNotaRadicular) alertLabels.push('Nota radicular');

  doc
    .fillColor('#198754')
    .font('Helvetica-Bold')
    .fontSize(18.5)
    .text(`Alerta de calicata #${calicata.id_calicata}`, {
      align: 'center',
    });

  doc
    .moveDown(0.12)
    .fillColor('#666666')
    .font('Helvetica')
    .fontSize(8.8)
    .text(
      `Panel de alertas · ${formatDate(calicata.fecha)}${alertLabels.length ? ` · ${alertLabels.join(' + ')}` : ''}`,
      { align: 'center' }
    );

  doc.moveDown(0.7);

  renderResumenActual(doc, calicata);

  if (!calicata.comparacionAnterior) {
    drawCompactSectionTitle(
      doc,
      'Comparacion con calicata anterior',
      'No existe una calicata anterior comparable para este fundo, campo, variedad y cuartel.'
    );
    return;
  }

  doc.y += PDF_DETAIL_SECTION_GAP;
  renderCabeceraComparativa(doc, calicata.comparacionAnterior);
  renderTablaAgua(doc, calicata.comparacionAnterior);
  renderTablaPuntoAPuntoCompacta(doc, calicata.comparacionAnterior);
}

// =============================
// VISTA: Formulario de Calicatas
// =============================
async function showForm(req, res) {
  try {
    const [
      fundos,
      vigor,
      estadoFenologico,
      metodos,
      tiposuelo
    ] = await Promise.all([
      calicatasModel.getFundos(),
      calicatasModel.getVigor(),
      calicatasModel.getEstadoFenologico(),
      calicatasModel.getMetodos(),
      calicatasModel.getTipoSuelo()
    ]);

    // En el primer render los combos dependientes van vacíos
    res.render('form', {
      usuario: req.session?.usuario || req.user || null,
      fundos,
      vigor,
      estadoFenologico,
      metodos,
      tiposuelo,
      treatmentsFeatureEnabled: ENABLE_TREATMENTS,
      treatmentTypeOptions: TREATMENT_TYPE_OPTIONS,
      campos: [],
      variedades: [],
      cuarteles: []
    });
  } catch (err) {
    console.error('Error cargando el formulario:', err);
    res.status(500).send('Error cargando el formulario');
  }
}

// =============================
// JSON: Selects dependientes
// =============================

// 1) Fundos (si lo necesitas vía JSON; si no, puedes no usarlo)
async function getFundos(req, res) {
  try {
    const fundos = await calicatasModel.getFundos();
    res.json(fundos);
  } catch (err) {
    console.error('Error fetching fundos:', err);
    res.status(500).send('Error fetching fundos');
  }
}

// 2) Campos por Fundo
async function getCampos(req, res) {
  try {
    const idFundo = req.params.idFundo;
    if (!idFundo) return res.status(400).send('Fundo no proporcionado');

    const campos = await calicatasModel.getCampos(idFundo);
    res.json(campos);
  } catch (error) {
    console.error('Error obteniendo campos:', error);
    res.status(500).send('Error obteniendo campos');
  }
}

// 3) Variedades por Campo
async function getVariedadesPorCampo(req, res) {
  try {
    const idCampo = req.params.idCampo;
    if (!idCampo) return res.status(400).send('Campo no proporcionado');

    const variedades = await calicatasModel.getVariedadesPorCampo(idCampo);
    res.json(variedades);
  } catch (err) {
    console.error('Error obteniendo variedades:', err);
    res.status(500).send('Error obteniendo variedades');
  }
}

// 4) Cuarteles por Fundo + Campo + Variedad
async function getCuarteles(req, res) {
  try {
    const { idFundo, idCampo, idVariedad } = req.params;
    if (!idFundo || !idCampo || !idVariedad) {
      return res.status(400).send('Parámetros insuficientes (fundo, campo, variedad)');
    }

    const cuarteles = await calicatasModel.getCuarteles(idFundo, idCampo, idVariedad);
    res.json(cuarteles);
  } catch (error) {
    console.error('Error obteniendo cuarteles:', error);
    res.status(500).send('Error obteniendo cuarteles');
  }
}

// (Catálogos sueltos si los pides vía AJAX)
async function getVigor(req, res) {
  try {
    const vigor = await calicatasModel.getVigor();
    res.json(vigor);
  } catch (err) {
    res.status(500).send('Error obteniendo el vigor de la planta');
  }
}

async function getEstadoFenologico(req, res) {
  try {
    const estadoFenologico = await calicatasModel.getEstadoFenologico();
    res.json(estadoFenologico);
  } catch (err) {
    res.status(500).send('Error obteniendo el estado fenológico');
  }
}

async function getMetodos(req, res) {
  try {
    const metodos = await calicatasModel.getMetodos();
    res.json(metodos);
  } catch (err) {
    res.status(500).send('Error obteniendo los métodos');
  }
}

// =============================
// INSERT: Cabecera de Calicata
// =============================
async function insertCalicata(req, res) {
  try {
    console.log('📩 Datos del formulario recibidos:', req.body);
    const tratamientos = ENABLE_TREATMENTS ? normalizeTreatments(req.body) : [];
    const treatmentValidationErrors = ENABLE_TREATMENTS ? validateTreatments(tratamientos) : [];

    if (ENABLE_TREATMENTS && treatmentValidationErrors.length > 0) {
      return res.status(400).send(treatmentValidationErrors.join(' '));
    }

    const {
      fecha,
      fundo,
      campo,
      variedad,
      cuartel,                // código visible del cuartel (no id)
      fecha_ultimo_riego,
      horas_riego,
      frecuencia_riego,
      vigor,
      ppmmhrs,
      estado_fenologico,
      metodo,
      hilera,
      numplanta,
      tipo_linea_riego,
      observaciones,
      ph,
      conductividad_agua,
      phsfr,
      conductividad_sfr,
      sfr_medido,             // 'si' si marcado
      id_tiposuelo,
      nota_sistema_radicular
    } = req.body;

    const id_usuario =
      (req.user && req.user.id) ||
      (req.session?.usuario && req.session.usuario.id);

    if (!id_usuario) {
      throw new Error('⚠️ Usuario no autenticado.');
    }

    const sfrSi = sfr_medido === 'si';

    // Obtener ID real del cuartel desde código
    const cuartelData = await calicatasModel.getCuartelId({
      gen_fundo: fundo,
      gen_campo: campo,
      gen_variedad: variedad,
      codigo: cuartel,
    });

    if (!cuartelData || !cuartelData.id_cuartel) {
      throw new Error(`❌ No se encontró el cuartel con código "${cuartel}"`);
    }

    const imagen = req.file ? req.file.buffer : null;
    const id_cuartel = cuartelData.id_cuartel;

    const result = await calicatasModel.insertCalicata({
      fecha,
      gen_fundo: fundo,
      gen_campo: campo,
      gen_cuartel: id_cuartel,
      id_variedad: variedad,
      fecha_ultimo_riego,
      horas_riego,
      frecuencia_riego,
      id_vigor: vigor,
      ppmmhrs,
      id_estadofenologico: estado_fenologico,
      id_metodo: metodo,
      id_usuario,
      hilera,
      numplanta,
      tipo_linea_riego,
      observaciones,
      imagen,
      ph,
      conductividad_agua,
      sfr_medido: sfrSi ? 'si' : 'no',
      phsfr: sfrSi ? parseFloat(phsfr) || 0 : 0,
      conductividad_sfr: sfrSi ? parseFloat(conductividad_sfr) || 0 : 0,
      id_tiposuelo: parseInt(id_tiposuelo) || null,
      nota_sistema_radicular: parseFloat(nota_sistema_radicular) || null,
    });

    if (!result?.recordset?.length) {
      throw new Error('⚠️ No se pudo insertar la calicata.');
    }

    const id_calicata = result.recordset[0].id_calicata;
    console.log(`✅ Calicata insertada con éxito: ID ${id_calicata}`);

    // Punto de extensión para la futura trazabilidad formal de tratamientos.
    // Aquí se podrá persistir este payload en seguimiento_salinidad,
    // tratamiento_calicata y/o calicata_relacion sin volver a interpretar req.body.
    const tratamientosPendientes = ENABLE_TREATMENTS
      ? buildTreatmentPersistencePayload(id_calicata, tratamientos)
      : [];
    if (ENABLE_TREATMENTS && tratamientosPendientes.length > 0) {
      console.log(`Tratamientos preparados para futura persistencia: ${tratamientosPendientes.length}`);
    }

    // Guardado opcional en tabla SFR
    if (sfrSi) {
      try {
        await sfrModel.insertarSFR({
          fecha,
          ce_sfr: parseFloat(conductividad_sfr) || 0,
          ph_sfr: parseFloat(phsfr) || 0,
          conductividad_agua: parseFloat(conductividad_agua) || 0,
          ph_agua: parseFloat(ph) || 0,
          horas_riego: parseFloat(horas_riego) || 0,
          frecuencia_riego: parseFloat(frecuencia_riego) || 0,
          id_estadofenologico: parseInt(estado_fenologico) || null,
          observaciones: observaciones || '',
          gen_fundo: parseInt(fundo),
          gen_campo: parseInt(campo),
          gen_variedad: parseInt(variedad),
          gen_cuartel: parseInt(id_cuartel),
          id_usuario,
        });
        console.log('✅ SFR insertado correctamente en DatosSFR');
      } catch (sfrErr) {
        console.error('❌ Error al insertar datos SFR:', sfrErr);
      }
    }

    res.redirect(`/calicatas/datos/${id_calicata}`);
  } catch (err) {
    console.error('❌ Error insertando calicata:', err);
    res.status(500).send('Error insertando calicata');
  }
}

// =============================
// Reporte general (logo + filtros)
// =============================
async function showReporteGeneral(req, res) {
  try {
    const logoBase64 = await calicatasModel.getLogoBase64();
    const fundos = await calicatasModel.getFundos();

    res.render('reporte_general', {
      logoBase64,
      fundos,
    });
  } catch (err) {
    console.error('❌ Error al cargar el reporte general:', err);
    res.status(500).send('Error al cargar el reporte general');
  }
}

async function showPanelAlertas(req, res) {
  try {
    const filters = getPanelAlertasFilters(req.query);
    const requestedPage = parseInt(req.query.page, 10);
    const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

    const buscar = req.query.buscar === '1';

    const { fundos, campos, variedades } = await calicatasModel.getPanelAlertasFilterOptions(filters);

    let alertas = [];
    let pagination = {
      page: 1,
      perPage: ALERTAS_PER_PAGE,
      totalItems: 0,
      totalPages: 0,
      hasPreviousPage: false,
      hasNextPage: false,
      startItem: 0,
      endItem: 0,
    };

    if (buscar) {
      const allAlertas = await getPanelAlertasResult(filters);
      pagination = paginateItems(allAlertas, page, ALERTAS_PER_PAGE);
      alertas = await enrichAlertasWithComparison(pagination.items);
    }

    res.render('panel_alertas', {
      usuario: req.session?.usuario || req.user || null,
      fundos,
      campos,
      variedades,
      filters,
      buscar,
      alertas,
      pagination,
      reglas: {
        deltaConductividad: calicataAlertasService.DELTA_CONDUCTIVIDAD_ALERTA,
        umbralNotaRadicular: calicataAlertasService.UMBRAL_NOTA_RADICULAR,
      },
    });
  } catch (err) {
    console.error('Error cargando panel de alertas:', err);
    res.status(500).send('Error cargando panel de alertas');
  }
}

async function getPanelAlertasFilterOptions(req, res) {
  try {
    const filters = {
      fundo: req.query.fundo || '',
      campo: req.query.campo || '',
      variedad: req.query.variedad || '',
    };

    const options = await calicatasModel.getPanelAlertasFilterOptions(filters);
    res.json(options);
  } catch (err) {
    console.error('Error obteniendo opciones del panel de alertas:', err);
    res.status(500).json({ error: 'Error obteniendo opciones del panel de alertas' });
  }
}

async function exportPanelAlertasPdf(req, res) {
  try {
    const filters = getPanelAlertasFilters(req.query);
    const calicatas = await getPanelAlertasResult(filters);

    if (!calicatas.length) {
      return res.status(404).send('No se encontraron calicatas en alerta para exportar con los filtros actuales.');
    }

    const pages = buildAlertasPdfPages(calicatas);
    const totalPages = pages.length;

    const doc = new PDFDocument({
      margin: PDF_PAGE_MARGIN,
      size: 'A4',
      layout: 'landscape',
      autoFirstPage: false,
    });

    res.setHeader('Content-Disposition', 'attachment; filename="panel_alertas_calicatas.pdf"');
    res.setHeader('Content-Type', 'application/pdf');
    doc.pipe(res);

    pages.forEach((page, index) => {
      doc.addPage();
      drawPdfPage(doc, {
        showTitle: page.showTitle,
        items: page.items,
        pageNumber: index + 1,
        totalPages,
        totalItems: calicatas.length,
      });
    });

    doc.end();
  } catch (err) {
    console.error('Error exportando PDF del panel de alertas:', err);
    res.status(500).send('Error exportando PDF del panel de alertas');
  }
}

async function exportPanelAlertaComparacionPdf(req, res) {
  try {
    const idCalicata = parseInt(req.params.id_calicata, 10);

    if (!Number.isInteger(idCalicata) || idCalicata <= 0) {
      return res.status(400).send('ID de calicata invalido.');
    }

    const alerta = await getPanelAlertaById(idCalicata);

    if (!alerta) {
      return res.status(404).send('La calicata indicada no presenta alertas visibles para exportar desde el panel.');
    }

    const [alertaEnriquecida] = await enrichAlertasWithComparison([alerta]);
    const doc = new PDFDocument({
      margin: PDF_ALERTA_DETALLE_MARGIN,
      size: 'LETTER',
      layout: 'portrait',
    });

    const fileName = `panel_alerta_calicata_${sanitizeFilePart(idCalicata)}.pdf`;

    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Type', 'application/pdf');
    doc.pipe(res);

    drawPanelAlertaComparisonPdf(doc, alertaEnriquecida);

    doc.end();
  } catch (err) {
    console.error('Error exportando PDF comparativo de alerta:', err);
    res.status(500).send('Error exportando PDF comparativo de alerta.');
  }
}

// =============================
// INSERT: Detalle de Calicata
// =============================
async function insertDatosCalicata(req, res) {
  try {
    console.log('📩 Datos recibidos en insertDatosCalicata:', JSON.stringify(req.body, null, 2));

    const { id_calicata, datos } = req.body;
    if (!id_calicata) throw new Error('ID de calicata no proporcionado.');

    const registrosExistentes = await calicatasModel.countDatosCalicata(id_calicata);
    if (registrosExistentes > 0) {
      console.warn(`⚠️ Los datos para la calicata ${id_calicata} ya existen. No se insertarán nuevamente.`);
      return res.redirect(`/confirmacion/${id_calicata}`);
    }

    const datosAInsertar = [];
    const idsLados = {};
    const idsProfundidades = {};

    for (const profundidad in datos) {
      if (!(profundidad in idsProfundidades)) {
        idsProfundidades[profundidad] = await calicatasModel.getIdProfundidadByRango(profundidad);
        if (!idsProfundidades[profundidad]) {
          console.error(`❌ No se encontró ID para Profundidad (${profundidad})`);
          continue;
        }
      }

      for (const lado in datos[profundidad]) {
        if (!(lado in idsLados)) {
          idsLados[lado] = await calicatasModel.getIdLadoByNombre(lado);
          if (!idsLados[lado]) {
            console.error(`❌ No se encontró ID para Lado (${lado})`);
            continue;
          }
        }

        const humedad = parseFloat(datos[profundidad][lado]['humedad']) || 0;
        const ph = parseFloat(datos[profundidad][lado]['ph']) || 0;
        const conductividad_electrica =
          parseFloat(datos[profundidad][lado]['conductividad_electrica']) || 0;

        datosAInsertar.push({
          id_calicata,
          id_lado: idsLados[lado],
          id_profundidad: idsProfundidades[profundidad],
          humedad,
          ph,
          conductividad_electrica,
        });
      }
    }

    if (datosAInsertar.length > 0) {
      await calicatasModel.insertMultipleDatosCalicata(datosAInsertar);
      console.log(`✅ ${datosAInsertar.length} registros insertados correctamente.`);
    } else {
      console.warn(`⚠️ No se insertaron datos para la calicata ${id_calicata}.`);
    }

    res.redirect(`/calicatas/confirmacion/${id_calicata}`);
  } catch (err) {
    console.error('❌ Error insertando datos de calicata:', err);
    res.status(500).send('Error insertando datos de calicata');
  }
}

// =============================
// EXPORTS
// =============================
module.exports = {
  upload,                // si lo necesitas en la ruta POST (ej: upload.single('imagen'))
  showForm,

  // JSON para selects dependientes
  getFundos,
  getCampos,
  getVariedadesPorCampo,
  getCuarteles,

  // catálogos via JSON (opcionales)
  getVigor,
  getEstadoFenologico,
  getMetodos,

  // inserts
  insertCalicata,
  insertDatosCalicata,

  // reportes
  showReporteGeneral,
  showPanelAlertas,
  getPanelAlertasFilterOptions,
  exportPanelAlertasPdf,
  exportPanelAlertaComparacionPdf,
};
