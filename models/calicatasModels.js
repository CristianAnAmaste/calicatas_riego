const catalogosCalicatasRepository = require('../repositories/catalogosCalicatasRepository');
const calicatasRepository = require('../repositories/calicatasRepository');

module.exports = {
  ...catalogosCalicatasRepository,
  getLogoBase64: calicatasRepository.getLogoBase64,
  insertMultipleDatosCalicata: calicatasRepository.insertMultipleDatosCalicata,
  insertCalicata: calicatasRepository.insertCalicata,
  insertDatosCalicata: calicatasRepository.insertDatosCalicata,
  existeDatosCalicata: calicatasRepository.existeDatosCalicata,
  countDatosCalicata: calicatasRepository.countDatosCalicata,
  getCalicataById: calicatasRepository.getCalicataById,
  getPreviousCalicataByContext: calicatasRepository.getPreviousCalicataByContext,
  getCalicataComparisonContext: calicatasRepository.getCalicataComparisonContext,
  getDatosCalicataById: calicatasRepository.getDatosCalicataById,
  getPanelAlertasData: calicatasRepository.getPanelAlertasData,
  getPanelAlertasFilterOptions: calicatasRepository.getPanelAlertasFilterOptions,
};
