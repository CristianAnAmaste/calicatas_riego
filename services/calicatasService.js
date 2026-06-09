function toArray(value) {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null) return [];
  return [value];
}

function toNullableNumber(value) {
  if (value === undefined || value === null || value === '') return null;

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function expandDatosEdicionRow(row, fallbackId) {
  if (!row || typeof row !== 'object') return [];

  const hasArrayValues = ['id_dato', 'humedad', 'ph', 'conductividad']
    .some((field) => Array.isArray(row[field]));

  if (!hasArrayValues) {
    return [{
      id_dato: row.id_dato ?? fallbackId,
      humedad: row.humedad,
      ph: row.ph,
      conductividad: row.conductividad,
    }];
  }

  const ids = toArray(row.id_dato);
  const humedades = toArray(row.humedad);
  const phValues = toArray(row.ph);
  const conductividades = toArray(row.conductividad);
  const rowCount = Math.max(ids.length, humedades.length, phValues.length, conductividades.length);

  return Array.from({ length: rowCount }, (_, index) => ({
    id_dato: ids[index] ?? fallbackId,
    humedad: humedades[index],
    ph: phValues[index],
    conductividad: conductividades[index],
  }));
}

function normalizeDatosEdicion(bodyDatos) {
  if (!bodyDatos || typeof bodyDatos !== 'object') return [];

  const entries = Array.isArray(bodyDatos)
    ? bodyDatos.map((row, index) => [String(index), row])
    : Object.entries(bodyDatos);

  return entries
    .flatMap(([key, row]) => expandDatosEdicionRow(row, key))
    .map((row, index) => {
      const idDato = Number(row.id_dato);

      if (!Number.isInteger(idDato) || idDato <= 0) {
        console.warn(`⚠️ Fila de edición ${index} omitida por id_dato inválido:`, row.id_dato);
        return null;
      }

      return {
        id_dato: idDato,
        humedad: toNullableNumber(row.humedad),
        ph: toNullableNumber(row.ph),
        conductividad: toNullableNumber(row.conductividad),
      };
    })
    .filter(Boolean);
}

module.exports = {
  normalizeDatosEdicion,
};

