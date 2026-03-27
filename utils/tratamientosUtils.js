const MAX_TREATMENTS = 5;

function toTrimmedString(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

function normalizeDate(value) {
  const trimmed = toTrimmedString(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

function normalizePositiveInteger(value) {
  const trimmed = toTrimmedString(value);
  if (!trimmed) return null;

  const parsed = Number.parseInt(trimmed, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : Number.NaN;
}

function toArray(input) {
  if (!input) return [];
  if (Array.isArray(input)) return input;
  if (typeof input === 'object') return Object.values(input);
  return [];
}

function extractTreatmentsFromFlatBody(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return [];

  const grouped = {};

  Object.entries(input).forEach(([key, value]) => {
    const match = key.match(/^tratamientos\[(\d+)\]\[([^\]]+)\]$/);
    if (!match) return;

    const [, index, field] = match;
    if (!grouped[index]) grouped[index] = {};
    grouped[index][field] = value;
  });

  return Object.keys(grouped)
    .sort((a, b) => Number(a) - Number(b))
    .map((key) => grouped[key]);
}

function isEmptyTreatment(item) {
  return !item.tipo_tratamiento
    && !item.producto
    && item.numero_repeticion === null
    && !item.fecha_aplicacion
    && !item.observacion;
}

function normalizeTreatments(input) {
  const extractedTreatments = extractTreatmentsFromFlatBody(input);
  const source = input && typeof input === 'object' && !Array.isArray(input) && input.tratamientos
    ? input.tratamientos
    : extractedTreatments.length > 0
      ? extractedTreatments
      : input;

  return toArray(source)
    .slice(0, MAX_TREATMENTS)
    .map((item) => ({
      tipo_tratamiento: toTrimmedString(item?.tipo_tratamiento),
      producto: toTrimmedString(item?.producto),
      numero_repeticion: normalizePositiveInteger(item?.numero_repeticion),
      fecha_aplicacion: normalizeDate(item?.fecha_aplicacion),
      observacion: toTrimmedString(item?.observacion),
    }))
    .filter((item) => !isEmptyTreatment(item));
}

function validateTreatments(treatments = []) {
  const errors = [];

  treatments.forEach((item, index) => {
    const rowNumber = index + 1;

    if (!item.tipo_tratamiento) {
      errors.push(`Tratamiento ${rowNumber}: el tipo de tratamiento es obligatorio.`);
    }

    if (!item.producto) {
      errors.push(`Tratamiento ${rowNumber}: el producto o nombre comercial es obligatorio.`);
    }

    if (Number.isNaN(item.numero_repeticion)) {
      errors.push(`Tratamiento ${rowNumber}: el numero de repeticion debe ser un entero positivo.`);
    }

    if (item.numero_repeticion === null) {
      errors.push(`Tratamiento ${rowNumber}: el numero de repeticion es obligatorio.`);
    }

    if (!item.fecha_aplicacion) {
      errors.push(`Tratamiento ${rowNumber}: la fecha de aplicacion es obligatoria.`);
    }

    if (item.observacion.length > 300) {
      errors.push(`Tratamiento ${rowNumber}: la observacion no puede superar 300 caracteres.`);
    }
  });

  return errors;
}

function buildTreatmentPersistencePayload(idCalicata, treatments = []) {
  return treatments.map((item) => ({
    id_calicata_origen: idCalicata,
    tipo_tratamiento: item.tipo_tratamiento,
    producto: item.producto,
    numero_repeticion: item.numero_repeticion,
    fecha_aplicacion: item.fecha_aplicacion,
    observacion: item.observacion || null,
  }));
}

module.exports = {
  MAX_TREATMENTS,
  normalizeTreatments,
  validateTreatments,
  buildTreatmentPersistencePayload,
};
