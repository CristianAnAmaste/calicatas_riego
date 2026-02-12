const express = require('express');
const router = express.Router();
const { ensureAuthenticated } = require('./auth');

// Página principal del dashboard con botones
router.get('/dashboard', ensureAuthenticated, (req, res) => {
    res.render('dashboard', { usuario: req.session.usuario });
});

router.get('/graficocalidad', ensureAuthenticated, (req, res) => {
    res.render('graficocalidad', { usuario: req.session.usuario });
});

router.get('/graficofrigorifico', ensureAuthenticated, (req, res) => {
    res.render('graficofrigorifico', { usuario: req.session.usuario });
});

router.get('/graficoriego', ensureAuthenticated, (req, res) => {
    res.render('dashboardmenu/graficoriego', { usuario: req.session.usuario });
});



module.exports = router;

