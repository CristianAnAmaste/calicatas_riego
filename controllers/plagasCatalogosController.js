const calicatasModel = require('../models/calicatasModels');
const { poolPromise } = require('../db');

async function getLogoBase64(req, res) {
  try {
    const dataUrl = await calicatasModel.getLogoBase64(); // 'data:image/png;base64,...' o null
    res.json({ dataUrl: dataUrl || null });
  } catch (e) {
    console.error('❌ /plagas/logoBase64:', e);
    res.json({ dataUrl: null });
  }
}

async function getCampos(req, res) {
  try {
    const idFundo = parseInt(req.params.gen_fundo, 10);
    if (Number.isNaN(idFundo)) return res.status(400).send('gen_fundo inválido');

    const rows = await calicatasModel.getCampos(idFundo); // { id_campo, nombre_campo }
    // Para el front actual: value = id_campo, label = nombre_campo
    res.json(rows);
  } catch (e) {
    console.error('❌ getCampos:', e);
    res.status(500).send('Error obteniendo campos');
  }
}

async function getVariedades(req, res) {
  try {
    const idCampo = parseInt(req.params.gen_campo, 10);
    if (Number.isNaN(idCampo)) return res.status(400).send('gen_campo inválido');

    const rows = await calicatasModel.getVariedadesPorCampo(idCampo);
    res.json(rows); // ya trae { id_variedad, nombre_variedad }
  } catch (e) {
    console.error('❌ getVariedades:', e);
    res.status(500).send('Error obteniendo variedades');
  }
}

async function getCuarteles(req, res) {
  try {
    const f = parseInt(req.params.gen_fundo, 10);
    const c = parseInt(req.params.gen_campo, 10);
    const v = parseInt(req.params.gen_variedad, 10);
    if ([f, c, v].some(Number.isNaN)) return res.status(400).send('Parámetros inválidos');

    const rows = await calicatasModel.getCuarteles(f, c, v); // { id_cuartel, CODIGO }
    res.json(rows);
  } catch (e) {
    console.error('❌ getCuarteles:', e);
    res.status(500).send('Error obteniendo cuarteles');
  }
}

async function getMonitoreadores(req, res) {
  try {
    const pool = await poolPromise;                 // ✅ usa tu poolPromise
    if (!pool?.request) throw new Error('Pool SQL no inicializado');

    const q = `
      SELECT id_monitoreador, nombre_monitoreador
      FROM dbo.moni_monitoreadores
      WHERE ISNULL(activo, 1) = 1
      ORDER BY nombre_monitoreador
    `;

    const rs = await pool.request().query(q);
    res.json(rs.recordset || []);
  } catch (err) {
    console.error('getMonitoreadores error:', err);
    // no reveles detalles a cliente
    res.status(500).send('Error al obtener monitoreadores');
  }
}

module.exports = {
  getLogoBase64,
  getCampos,
  getVariedades,
  getCuarteles,
  getMonitoreadores,
};
