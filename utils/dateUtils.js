function isDateOnlyString(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function toUtcParts(value) {
  if (!value) return null;

  if (isDateOnlyString(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return { year, month, day };
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function formatDateForInput(value) {
  const parts = toUtcParts(value);
  if (!parts) return '';

  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

function formatDateForDisplay(value) {
  const parts = toUtcParts(value);
  if (!parts) return '';

  return `${pad(parts.day)}-${pad(parts.month)}-${parts.year}`;
}

function formatTodayForInput(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

module.exports = {
  formatDateForDisplay,
  formatDateForInput,
  formatTodayForInput,
};
