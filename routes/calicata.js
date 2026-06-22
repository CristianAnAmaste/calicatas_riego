const express = require('express');
const multer = require('multer');
const calicatasController = require('../controllers/calicatasController');
const calicatasReportesController = require('../controllers/calicatasReportesController');
const calicatasAlertasController = require('../controllers/calicatasAlertasController');
const { ensureAuthenticated, ensureAdmin } = require('./auth');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

router.get('/form', ensureAuthenticated, calicatasController.showForm);
router.get('/panel-alertas', ensureAuthenticated, calicatasAlertasController.showPanelAlertas);
router.get('/panel-alertas/opciones', ensureAuthenticated, calicatasAlertasController.getPanelAlertasFilterOptions);
router.get('/panel-alertas/pdf', ensureAuthenticated, calicatasAlertasController.exportPanelAlertasPdf);
router.get('/panel-alertas/pdf/:id_calicata', ensureAuthenticated, calicatasAlertasController.exportPanelAlertaComparacionPdf);

router.get('/getFundos', calicatasController.getFundos);
router.get('/getCampos/:idFundo', calicatasController.getCampos);
router.get('/getVariedades/:idCampo', calicatasController.getVariedadesPorCampo);
router.get('/getCuarteles/:fundo/:campo/:variedad', calicatasController.getCuarteles);
router.get('/getVigor', calicatasController.getVigor);
router.get('/getEstadoFenologico', calicatasController.getEstadoFenologico);
router.get('/estados-fenologicos', calicatasController.getEstadosFenologicosFiltrados);
router.get('/getMetodos', calicatasController.getMetodos);

// The former :gen_fundo and :gen_campo declarations used the same Express
// patterns as the routes above, so they were unreachable. These canonical
// handlers preserve the public URLs used by existing forms and fetch calls.

router.get('/registro_calicata', ensureAuthenticated, calicatasReportesController.showRegistroCalicatas);
router.get('/datos/:id_calicata', ensureAuthenticated, calicatasController.showDatosCalicataForm);
router.get('/getCalicatas/:idFundo/:idCampo/:idVariedad', calicatasReportesController.getCalicatas);
router.get('/getDetalles/:idCalicata', calicatasReportesController.getDetallesCalicata);
router.get('/downloadPDF/:idCalicata', calicatasReportesController.downloadCalicataPdf);

router.get('/reporteGeneral', ensureAuthenticated, calicatasReportesController.showReporteGeneral);
router.get('/getOpcionesReporteGeneral', ensureAuthenticated, calicatasReportesController.getOpcionesReporteGeneral);
router.get('/getReporteGeneral', ensureAuthenticated, calicatasReportesController.getReporteGeneral);
router.get('/reporte-cantidad', ensureAuthenticated, calicatasReportesController.showReporteCantidadCalicatas);
router.get('/reporte-cantidad/excel', ensureAuthenticated, calicatasReportesController.exportReporteCantidadCalicatasExcel);
router.get('/reporte-cantidad/pdf', ensureAuthenticated, calicatasReportesController.exportReporteCantidadCalicatasPdf);
router.get('/reporte-cantidad/opciones', ensureAuthenticated, calicatasReportesController.getOpcionesReporteCantidadCalicatas);

router.get('/confirmacion/:id_calicata', ensureAuthenticated, calicatasController.showConfirmacion);
router.post('/insertCalicata', upload.single('imagen'), calicatasController.insertCalicata);
router.post('/insertDatosCalicata', calicatasController.insertDatosCalicata);

router.post('/control/buscar', ensureAuthenticated, calicatasController.buscarCalicataControl);
router.get('/buscar/:id_calicata', ensureAuthenticated, calicatasController.buscarCalicataPorId);
router.get('/control', ensureAuthenticated, ensureAdmin, calicatasController.showControlCalicata);
router.post('/control/eliminar/:id_calicata', ensureAuthenticated, ensureAdmin, calicatasController.eliminarCalicata);
router.get('/control/editar/:id_calicata', ensureAuthenticated, ensureAdmin, calicatasController.showEditarCalicata);
router.get('/ver/:id_calicata', ensureAuthenticated, calicatasController.showCalicata);
router.post('/buscar-calicata', ensureAuthenticated, calicatasController.buscarCalicataMenu);
router.get('/buscar-calicata', ensureAuthenticated, calicatasController.showBuscarCalicata);
router.post('/actualizar/:id_calicata', ensureAuthenticated, calicatasController.actualizarCalicata);

module.exports = router;

