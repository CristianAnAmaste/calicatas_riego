const express = require('express');
const router = express.Router();
const sfrController = require('../controllers/sfrController');
const calicatasModel = require('../models/calicatasModels'); // <- para cargar fundos y estado fenológico
const { ensureAuthenticated } = require('./auth');

router.get('/registroSFR', async (req, res) => {
  try {
    const fundos = await calicatasModel.getFundos();
    const estadoFenologico = await calicatasModel.getEstadoFenologico();
    res.render('registro_sfr', { fundos, estadoFenologico });
  } catch (err) {
    console.error('❌ Error al cargar la vista SFR:', err);
    res.status(500).send('Error al cargar el formulario');
  }
});

// otras rutas como getCampos, getVariedades, getCuarteles
router.get('/getCampos/:idFundo', sfrController.cargarCampos);
router.get('/getVariedades/:idCampo', sfrController.cargarVariedades);
router.get('/getCuarteles/:idFundo/:idCampo/:idVariedad', sfrController.cargarCuarteles);

// guardar SFR
router.post('/guardarSFR', ensureAuthenticated, sfrController.guardarSFR);

router.get('/sfr_insertado', ensureAuthenticated, (req, res) => {
    const id_sfr = req.query.id;
    res.render('sfr_insertado', { id_sfr });
  });


module.exports = router;

