const PROFUNDIDADES_ORDEN = ['020', '2040', '4060', '6080'];
const LADOS_ORDEN = ['OLR', 'PLT', 'LLR'];
const DELTA_CONDUCTIVIDAD_ALERTA = 0.6;
const UMBRAL_NOTA_RADICULAR = 2.5;
const SIN_COMENTARIO_REGISTRADO = 'Sin comentario registrado';

const COMPARISON_MESSAGES = {
  EXACTA_HILERA_PLANTA: {
    etiqueta: 'Exacta: misma hilera/planta y metodo.',
    descripcion: 'Comparacion exacta: misma hilera, planta y metodo.',
    pdf: 'Tipo de comparación: exacta por hilera/planta',
    permiteComparacion: true,
  },
  REFERENCIAL_CUARTEL_MISMO_METODO: {
    etiqueta: 'Referencial por cuartel.',
    descripcion: 'Comparacion referencial por cuartel: no corresponde a la misma hilera/planta, pero usa el mismo metodo.',
    advertencia: 'No corresponde a la misma hilera/planta.',
    pdf: 'Tipo de comparación: referencial por cuartel',
    permiteComparacion: true,
  },
  ANTERIOR_CON_METODO_DISTINTO: {
    etiqueta: 'Anterior con metodo distinto',
    descripcion: 'Existe una revision anterior del cuartel, pero fue registrada con otro metodo. No se usa como comparacion automatica directa.',
    advertencia: 'Existe una revisión anterior del cuartel, pero fue registrada con otro método. No se usa como comparación automática directa.',
    pdf: 'No comparable automáticamente: método distinto',
    permiteComparacion: false,
  },
  SIN_ANTERIOR_VALIDA: {
    etiqueta: 'Sin comparacion anterior valida',
    descripcion: 'Sin revision anterior valida.',
    pdf: 'Sin revision anterior valida.',
    permiteComparacion: false,
  },
};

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

function formatSignedNumber(value, decimals = 2) {
  if (value === null) return '-';

  const fixed = value.toFixed(decimals);
  return value > 0 ? `+${fixed}` : fixed;
}

function formatNullableDisplay(value, formatter = formatNumber) {
  return value === null ? 'N/D' : formatter(value);
}

function formatComentario(value) {
  const text = String(value ?? '').trim();
  return text || SIN_COMENTARIO_REGISTRADO;
}

function formatHilera(value) {
  const text = String(value ?? '').trim();
  return text || 'no informada';
}

function formatPlanta(value) {
  const text = String(value ?? '').trim();
  return text || 'no informada';
}

function formatDepthLabel(profundidad) {
  return profundidad.replace(/^(\d{1,2})(\d{2})$/, '$1-$2');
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
        hilera: row.hilera,
        numplanta: row.numplanta,
        idMetodo: row.id_metodo,
        metodo: row.nombre_metodo,
        observaciones: row.observaciones,
        comentarioTexto: formatComentario(row.observaciones),
        variedad: row.nombre_variedad,
        phAgua: toNumber(row.ph_agua),
        phAguaTexto: formatNumber(toNumber(row.ph_agua)),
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
      profundidadLabel: formatDepthLabel(profundidad),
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

function buildComparisonStatus(current, previous, difference) {
  if (current === null || previous === null) {
    return {
      text: 'N/D',
      badgeClass: 'text-bg-secondary',
      semanticClass: 'sin-cambio',
    };
  }

  if (difference === 0) {
    return {
      text: 'Sin cambio',
      badgeClass: 'text-bg-secondary',
      semanticClass: 'sin-cambio',
    };
  }

  if (difference > 0) {
    return {
      text: 'Aumento',
      badgeClass: 'text-bg-danger',
      semanticClass: 'aumento',
    };
  }

  return {
    text: 'Disminuyo',
    badgeClass: 'text-bg-success',
    semanticClass: 'disminucion',
  };
}

function normalizePreviousDetailRows(rows = []) {
  return rows.map((row) => ({
    profundidad: row.rango_profundidad,
    lado: row.nombre_lado,
    conductividad: toNumber(row.conductividad_electrica),
  }));
}

function buildPointComparisonRows(currentDetail = [], previousRows = []) {
  const previousDetail = normalizePreviousDetailRows(previousRows);
  const rows = [];

  for (const profundidad of PROFUNDIDADES_ORDEN) {
    for (const lado of LADOS_ORDEN) {
      const currentPoint = currentDetail.find((item) => item.profundidad === profundidad && item.lado === lado);
      const previousPoint = previousDetail.find((item) => item.profundidad === profundidad && item.lado === lado);
      const currentValue = currentPoint?.conductividad ?? null;
      const previousValue = previousPoint?.conductividad ?? null;
      const difference = currentValue !== null && previousValue !== null
        ? currentValue - previousValue
        : null;
      const status = buildComparisonStatus(currentValue, previousValue, difference);

      rows.push({
        profundidad,
        profundidadLabel: formatDepthLabel(profundidad),
        lado,
        actual: currentValue,
        actualTexto: formatNullableDisplay(currentValue),
        anterior: previousValue,
        anteriorTexto: formatNullableDisplay(previousValue),
        diferencia: difference,
        diferenciaTexto: formatNullableDisplay(difference, formatSignedNumber),
        estadoTexto: status.text,
        estadoBadgeClass: status.badgeClass,
        estadoClase: status.semanticClass,
      });
    }
  }

  return rows;
}

function buildPointComparisonMatrix(pointRows = []) {
  return LADOS_ORDEN.map((lado) => ({
    lado,
    cells: PROFUNDIDADES_ORDEN.map((profundidad) => {
      const point = pointRows.find((row) => row.lado === lado && row.profundidad === profundidad);

      if (!point) {
        return {
          profundidad,
          profundidadLabel: formatDepthLabel(profundidad),
          actual: null,
          actualTexto: 'N/D',
          anterior: null,
          anteriorTexto: 'N/D',
          diferencia: null,
          diferenciaTexto: 'N/D',
          estadoTexto: 'N/D',
          estadoClase: 'sin-cambio',
        };
      }

      return {
        ...point,
      };
    }),
  }));
}

function buildHeaderComparison(current, previous) {
  if (!previous) return null;

  return {
    actual: {
      id: current.id_calicata,
      fecha: current.fecha,
      fundo: current.fundo,
      campo: current.campo,
      variedad: current.variedad,
      cuartel: current.cuartel,
      hilera: current.hilera,
      numplanta: current.numplanta,
      metodo: current.metodo,
      comentario: current.observaciones,
      comentarioTexto: formatComentario(current.observaciones),
    },
    anterior: {
      id: previous.id_calicata,
      fecha: previous.fecha,
      fundo: current.fundo,
      campo: current.campo,
      variedad: current.variedad,
      cuartel: current.cuartel,
      hilera: previous.hilera,
      numplanta: previous.numplanta,
      metodo: previous.nombre_metodo,
      comentario: previous.observaciones,
      comentarioTexto: formatComentario(previous.observaciones),
    },
  };
}

function buildWaterComparison(current, previous) {
  if (!previous) return null;

  const deltaPh = current.phAgua !== null && previous.ph !== null
    ? current.phAgua - toNumber(previous.ph)
    : null;
  const deltaConductividad = current.conductividadAgua !== null && previous.conductividad_agua !== null
    ? current.conductividadAgua - toNumber(previous.conductividad_agua)
    : null;

  return {
    ph: {
      actual: current.phAgua,
      actualTexto: current.phAguaTexto,
      anterior: toNumber(previous.ph),
      anteriorTexto: formatNumber(toNumber(previous.ph)),
      diferencia: deltaPh,
      diferenciaTexto: formatSignedNumber(deltaPh),
    },
    conductividad: {
      actual: current.conductividadAgua,
      actualTexto: current.conductividadAguaTexto,
      anterior: toNumber(previous.conductividad_agua),
      anteriorTexto: formatNumber(toNumber(previous.conductividad_agua)),
      diferencia: deltaConductividad,
      diferenciaTexto: formatSignedNumber(deltaConductividad),
    },
  };
}

function buildComparisonState(context = {}) {
  const tipo = context.tipoComparacion || 'SIN_ANTERIOR_VALIDA';
  const message = COMPARISON_MESSAGES[tipo] || COMPARISON_MESSAGES.SIN_ANTERIOR_VALIDA;
  const anteriorMetodoDistinto = context.anteriorMetodoDistinto || null;

  return {
    tipo,
    ...message,
    metodoActual: context.metodoActual?.nombre_metodo || null,
    metodoAnterior: anteriorMetodoDistinto?.nombre_metodo || null,
    fechaAnterior: anteriorMetodoDistinto?.fecha || null,
    idAnterior: anteriorMetodoDistinto?.id_calicata || null,
    comentarioAnterior: anteriorMetodoDistinto?.observaciones || null,
    comentarioAnteriorTexto: formatComentario(anteriorMetodoDistinto?.observaciones),
    mismoDia: {
      total: context.mismoDia?.total || 0,
      puntos: (context.mismoDia?.puntos || []).map((punto, index) => ({
        id_calicata: punto.id_calicata,
        numero: index + 1,
        hilera: punto.hilera,
        numplanta: punto.numplanta,
        hileraTexto: formatHilera(punto.hilera),
        plantaTexto: formatPlanta(punto.numplanta),
        comentario: punto.observaciones,
        comentarioTexto: formatComentario(punto.observaciones),
      })),
      tieneDuplicados: (context.mismoDia?.total || 0) > 1,
      mensaje: 'Este cuartel tiene mas de una calicata registrada en la misma fecha. Estas calicatas pertenecen al mismo levantamiento y no se usan como revision anterior entre si.',
    },
  };
}

function buildClosestPreviousComparison(current, previous, previousRows = [], context = {}) {
  if (!previous) return null;

  const puntos = buildPointComparisonRows(current.detalleConductividad, previousRows);

  return {
    estado: buildComparisonState(context),
    header: buildHeaderComparison(current, previous),
    agua: buildWaterComparison(current, previous),
    puntos,
    matrizPuntos: {
      columnas: PROFUNDIDADES_ORDEN.map((profundidad) => ({
        profundidad,
        profundidadLabel: formatDepthLabel(profundidad),
      })),
      filas: buildPointComparisonMatrix(puntos),
    },
  };
}

function compareCalicatas(a, b) {
  const dateDiff = new Date(b.fecha) - new Date(a.fecha);
  if (dateDiff !== 0) {
    return dateDiff;
  }

  return b.id_calicata - a.id_calicata;
}

function normalizeAlertType(tipoAlerta = '') {
  if (tipoAlerta === 'conductividad' || tipoAlerta === 'nota_radicular') {
    return tipoAlerta;
  }

  return '';
}

function matchesSelectedAlert(calicata, tipoAlerta) {
  if (!tipoAlerta) {
    return calicata.alertaConductividad || calicata.alertaNotaRadicular;
  }

  if (tipoAlerta === 'conductividad') {
    return calicata.alertaConductividad;
  }

  if (tipoAlerta === 'nota_radicular') {
    return calicata.alertaNotaRadicular;
  }

  return calicata.alertaConductividad || calicata.alertaNotaRadicular;
}

function buildAlertPanel(rows = [], options = {}) {
  const tipoAlerta = normalizeAlertType(options.tipoAlerta);

  return groupRowsByCalicata(rows)
    .map(buildAlertSummary)
    .filter((calicata) => matchesSelectedAlert(calicata, tipoAlerta))
    .sort(compareCalicatas);
}

module.exports = {
  buildAlertPanel,
  buildClosestPreviousComparison,
  buildComparisonState,
  normalizeAlertType,
  DELTA_CONDUCTIVIDAD_ALERTA,
  UMBRAL_NOTA_RADICULAR,
  PROFUNDIDADES_ORDEN,
  LADOS_ORDEN,
  SIN_COMENTARIO_REGISTRADO,
};
