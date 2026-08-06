const dashboardHomeService = require('../services/dashboardHomeService');

async function showMenu(req, res) {
  const usuario = req.session?.usuario || req.user || null;
  const dashboardResumen = await dashboardHomeService.getDashboardResumenHome(usuario);
  return res.render('plagas/menu_monitoreo', { usuario, dashboardResumen });
}

module.exports = {
  showMenu,
};
