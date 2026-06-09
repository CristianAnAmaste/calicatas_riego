const express = require('express');
const router = express.Router();
const { ensureAuthenticated } = require('./auth');

// Página principal del dashboard con botones
router.get('/dashboard', ensureAuthenticated, (req, res) => {
    res.render('dashboardmenu/dashboard', { usuario: req.session.usuario });
});

router.get('/graficocalidad', ensureAuthenticated, (req, res) => {
    res.render('dashboardmenu/graficocalidad', { usuario: req.session.usuario });
});

router.get('/graficofrigorifico', ensureAuthenticated, (req, res) => {
    res.render('dashboardmenu/graficofrigorifico', { usuario: req.session.usuario });
});

router.get('/graficoriego', ensureAuthenticated, (req, res) => {
    res.render('dashboardmenu/graficoriego', { usuario: req.session.usuario });
});

router.get('/grafiprogramaconsumo', ensureAuthenticated, (req, res) => {
    res.render('dashboardmenu/grafiprogramaconsumo', { usuario: req.session.usuario });
});



module.exports = router;

