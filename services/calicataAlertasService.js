const PROFUNDIDADES_ORDEN = ['020', '2040', '4060', '6080'];
const LADOS_ORDEN = ['OLR', 'PLT', 'LLR'];
const DELTA_CONDUCTIVIDAD_ALERTA = 0.6;
const UMBRAL_NOTA_RADICULAR = 2.5;

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatNumber(value) {
  return value === null ? '-' : value.toFixed(2);
}

function formatNota(value) {
  return value === null ? '-' : value.toFixed(1);
}

function groupRowsByCalicata(rows = []) {
  const grouped = new Map();

  for (const row of rows) {
    if (!grouped.has(row.id_calicata)) {
      grouped.set(row.id_calicata, {
        id_calicata: row.id_calicata,
        fecha: row.fecha,
        fundo: row.nombre_fundo,
        campo: row.nombre_campo,
        cuartel: row.codigo_cuartel,
        variedad: row.nombre_variedad,
        conductividadAgua: toNumber(row.conductividad_agua),
        conductividadAguaTexto: formatNumber(toNumber(row.conductividad_agua)),
        notaRadicular: toNumber(row.nota_sistema_radicular),
        notaRadicularTexto: formatNota(toNumber(row.nota_sistema_radicular)),
        detalleConductividad: [],
      });
    }

    if (row.id_dato) {
      grouped.get(row.id_calicata).detalleConductividad.push({
        id_dato: row.id_dato,
        profundidad: row.rango_profundidad,
        lado: row.nombre_lado,
        conductividad: toNumber(row.conductividad_electrica),
      });
    }
  }

  return Array.from(grouped.values());
}

function buildConductividadMatrix(detalle = [], conductividadAgua = null) {
  const maxPermitido = conductividadAgua === null
    ? null
    : conductividadAgua + DELTA_CONDUCTIVIDAD_ALERTA;

  const rows = PROFUNDIDADES_ORDEN.map((profundidad) => {
    const row = {
      profundidad,
      profundidadLabel: profundidad.replace(/^(\d{1,2})(\d{2})$/, '$1-$2'),
      cells: [],
    };

    for (const lado of LADOS_ORDEN) {
      const punto = detalle.find((item) => item.profundidad === profundidad && item.lado === lado);
      const conductividad = punto?.conductividad ?? null;
      const comprometido = conductividad !== null
        && maxPermitido !== null
        && conductividad >= maxPermitido;

      row.cells.push({
        lado,
        conductividad,
        conductividadTexto: formatNumber(conductividad),
        comprometido,
      });
    }

    return row;
  });

  return {
    rows,
    totalEvaluados: detalle.length,
    maxPermitido,
    maxPermitidoTexto: formatNumber(maxPermitido),
  };
}

function buildAlertSummary(calicata) {
  const matrix = buildConductividadMatrix(
    calicata.detalleConductividad,
    calicata.conductividadAgua
  );

  const puntosComprometidos = matrix.rows.reduce(
    (total, row) => total + row.cells.filter((cell) => cell.comprometido).length,
    0
  );

  const alertaConductividad = puntosComprometidos > 0;
  const alertaNotaRadicular = calicata.notaRadicular !== null
    && calicata.notaRadicular < UMBRAL_NOTA_RADICULAR;

  return {
    ...calicata,
    matrizConductividad: matrix.rows,
    resumenConductividad: `${matrix.totalEvaluados} puntos evaluados de 12`,
    totalPuntosEvaluados: matrix.totalEvaluados,
    puntosComprometidos,
    umbralConductividad: matrix.maxPermitido,
    umbralConductividadTexto: matrix.maxPermitidoTexto,
    alertaConductividad,
    alertaNotaRadicular,
  };
}

function compareCalicatas(a, b) {
  if (a.alertaConductividad !== b.alertaConductividad) {
    return a.alertaConductividad ? -1 : 1;
  }

  if (a.alertaConductividad && b.alertaConductividad && a.puntosComprometidos !== b.puntosComprometidos) {
    return b.puntosComprometidos - a.puntosComprometidos;
  }

  if (a.alertaNotaRadicular !== b.alertaNotaRadicular) {
    return a.alertaNotaRadicular ? -1 : 1;
  }

  return new Date(b.fecha) - new Date(a.fecha);
}

function buildAlertPanel(rows = []) {
  return groupRowsByCalicata(rows)
    .map(buildAlertSummary)
    .filter((calicata) => calicata.alertaConductividad || calicata.alertaNotaRadicular)
    .sort(compareCalicatas);
}

module.exports = {
  buildAlertPanel,
  DELTA_CONDUCTIVIDAD_ALERTA,
  UMBRAL_NOTA_RADICULAR,
  PROFUNDIDADES_ORDEN,
  LADOS_ORDEN,
};
