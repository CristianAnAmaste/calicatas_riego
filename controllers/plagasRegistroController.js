const { poolPromise } = require('../db');
const calicatasModel = require('../models/calicatasModels');

async function showRegistro(req, res) {
  try {
    const [fundos, estadoFenologico] = await Promise.all([
      calicatasModel.getFundos(), // { id_fundo, nombre_fundo }
      (async () => {
        const pool = await poolPromise;
        return (await pool.request().query(`
          SELECT id_estadofenologico, nom_estadofenologico
          FROM estado_fenologico
          ORDER BY nom_estadofenologico
        `)).recordset;
      })()
    ]);

    res.render('plagas/registro', {
      usuario: req.user || req.session?.usuario,
      fundos,
      estadoFenologico,
      campos: [],
      variedades: [],
      cuarteles: []
    });
  } catch (e) {
    console.error('❌ Error cargando /plagas/registro:', e);
    res.status(500).send('Error cargando formulario de plagas');
  }
}

module.exports = {
  showRegistro,
};
