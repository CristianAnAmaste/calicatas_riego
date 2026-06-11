function showMenu(req, res) {
  const usuario = req.session?.usuario || req.user || null;
  return res.render('plagas/menu_monitoreo', { usuario });
}

module.exports = {
  showMenu,
};
