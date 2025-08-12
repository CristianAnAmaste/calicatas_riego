// routes/plagas.js
const express = require('express');
const router = express.Router();
const { ensureAuthenticated, ensureAdmin } = require('./auth');
const { sql, poolPromise } = require('../db');

// --- VISTAS ---
// Form registro
// routes/plagas.js ESTO ES SOLO MINTRAS PARA MOSTRAR LA PANTALLA DE REGISTRO DE DATOS.
router.get('/registro', ensureAuthenticated, async (req, res) => {
  try {
    // si no quieres consultar BD aún, manda arrays vacíos
    res.render('plagas/registro', {
      usuario: req.user || req.session?.usuario,
      fundos: [],
      campos: [],
      variedades: [],
      cuarteles: [],
      tiposuelo: [],  // <-- ESTA ES LA CLAVE
      estadoFenologico: [],
      vigor: [],
      metodos: []   
    });
  } catch (e) {
    console.error(e);
    res.status(500).send('Error cargando formulario de plagas');
  }
});


// Historial (con filtros)
router.get('/historial', ensureAuthenticated, async (req, res) => {
  try {
    const { gen_fundo, gen_campo, id_variedad, fecha_inicio, fecha_fin, pagina = 1, limite = 25 } = req.query;
    const pool = await poolPromise;
    const reqDb = pool.request();

    let q = `
      SELECT MP.id_monitoreo, MP.fecha,
             F.Nombre AS nombre_fundo, C.Nombre AS nombre_campo,
             V.Nombre AS nombre_variedad, Q.CODIGO AS codigo_cuartel,
             MP.observaciones
      FROM MonitoreoPlagas MP
      JOIN GEN_FUNDO F ON MP.gen_fundo = F.gen_fundo
      JOIN GEN_CAMPO  C ON MP.gen_campo  = C.gen_campo
      JOIN GEN_VARIEDAD V ON MP.id_variedad = V.gen_variedad
      JOIN GEN_CUARTEL Q ON MP.gen_cuartel = Q.gen_cuartel
      WHERE MP.id_usuario = @id_usuario
    `;
    reqDb.input('id_usuario', sql.Int, req.user.id);

    if (gen_fundo) { q += ' AND MP.gen_fundo = @gen_fundo'; reqDb.input('gen_fundo', sql.Int, gen_fundo); }
    if (gen_campo) { q += ' AND MP.gen_campo  = @gen_campo'; reqDb.input('gen_campo', sql.Int, gen_campo); }
    if (id_variedad) { q += ' AND MP.id_variedad = @id_variedad'; reqDb.input('id_variedad', sql.Int, id_variedad); }
    if (fecha_inicio) { q += ' AND MP.fecha >= @fi'; reqDb.input('fi', sql.Date, fecha_inicio); }
    if (fecha_fin) { q += ' AND MP.fecha <= @ff'; reqDb.input('ff', sql.Date, fecha_fin); }

    q += ` ORDER BY MP.fecha DESC
           OFFSET ${(pagina - 1) * limite} ROWS FETCH NEXT ${Number(limite)} ROWS ONLY;`;

    const data = (await reqDb.query(q)).recordset;

    // filtros iniciales
    const fundos = (await pool.request().query('SELECT gen_fundo, Nombre FROM GEN_FUNDO ORDER BY Nombre')).recordset;

    res.render('plagas/historial', {
      usuario: req.user,
      monitoreos: data,
      filtros: { gen_fundo, gen_campo, id_variedad, fecha_inicio, fecha_fin },
      fundos
    });
  } catch (e) {
    console.error('❌ Historial plagas:', e);
    res.status(500).send('Error cargando historial');
  }
});

// Ver detalle
router.get('/ver/:id_monitoreo', ensureAuthenticated, async (req, res) => {
  try {
    const { id_monitoreo } = req.params;
    const pool = await poolPromise;

    const cab = (await pool.request()
      .input('id', sql.Int, id_monitoreo)
      .query(`
        SELECT MP.*, F.Nombre AS nombre_fundo, C.Nombre AS nombre_campo,
               V.Nombre AS nombre_variedad, Q.CODIGO AS codigo_cuartel
        FROM MonitoreoPlagas MP
        JOIN GEN_FUNDO F ON MP.gen_fundo = F.gen_fundo
        JOIN GEN_CAMPO  C ON MP.gen_campo  = C.gen_campo
        JOIN GEN_VARIEDAD V ON MP.id_variedad = V.gen_variedad
        JOIN GEN_CUARTEL Q ON MP.gen_cuartel = Q.gen_cuartel
        WHERE MP.id_monitoreo = @id`)).recordset[0];

    if (!cab) return res.status(404).send('Monitoreo no encontrado');

    const det = (await pool.request()
      .input('id', sql.Int, id_monitoreo)
      .query(`
        SELECT D.*, P.nombre_plaga
        FROM MonitoreoPlagasDetalle D
        JOIN Plaga P ON D.id_plaga = P.id_plaga
        WHERE D.id_monitoreo = @id
        ORDER BY P.nombre_plaga`)).recordset;

    res.render('plagas/ver', { cab, det });
  } catch (e) {
    console.error('❌ Ver plaga:', e);
    res.status(500).send('Error cargando monitoreo');
  }
});

// Buscar por ID (form simple como el de calicatas)
router.get('/buscar', ensureAuthenticated, (req, res) => {
  res.render('plagas/buscar', { monitoreo: null, buscado: false });
});
router.post('/buscar', ensureAuthenticated, async (req, res) => {
  try {
    const { id_monitoreo } = req.body;
    const pool = await poolPromise;
    const cab = (await pool.request()
      .input('id', sql.Int, id_monitoreo)
      .query('SELECT * FROM MonitoreoPlagas WHERE id_monitoreo = @id')).recordset[0];
    res.render('plagas/buscar', { monitoreo: cab || null, buscado: true });
  } catch (e) {
    console.error('❌ Buscar plaga:', e);
    res.status(500).send('Error interno');
  }
});

// --- SELECTS DEPENDIENTES (JSON) ---
router.get('/getCampos/:gen_fundo', ensureAuthenticated, async (req, res) => {
  try {
    const pool = await poolPromise;
    const rows = (await pool.request()
      .input('f', sql.Int, req.params.gen_fundo)
      .query('SELECT gen_campo, Nombre FROM GEN_CAMPO WHERE gen_fundo = @f ORDER BY Nombre')).recordset;
    res.json(rows);
  } catch (e) { res.status(500).send('Error obteniendo campos'); }
});

router.get('/getVariedades/:gen_campo', ensureAuthenticated, async (req, res) => {
  try {
    const pool = await poolPromise;
    const rows = (await pool.request()
      .input('c', sql.Int, req.params.gen_campo)
      .query('SELECT gen_variedad AS id_variedad, Nombre FROM GEN_VARIEDAD WHERE gen_campo = @c ORDER BY Nombre')).recordset;
    res.json(rows);
  } catch (e) { res.status(500).send('Error obteniendo variedades'); }
});

router.get('/getCuarteles/:gen_fundo/:gen_campo/:id_variedad', ensureAuthenticated, async (req, res) => {
  try {
    const { gen_fundo, gen_campo, id_variedad } = req.params;
    const pool = await poolPromise;
    const rows = (await pool.request()
      .input('f', sql.Int, gen_fundo)
      .input('c', sql.Int, gen_campo)
      .input('v', sql.Int, id_variedad)
      .query(`
        SELECT gen_cuartel, CODIGO
        FROM GEN_CUARTEL
        WHERE gen_fundo = @f AND gen_campo = @c AND id_variedad = @v
        ORDER BY CODIGO`)).recordset;
    res.json(rows);
  } catch (e) { res.status(500).send('Error obteniendo cuarteles'); }
});

// --- INSERT (cabecera + detalles) ---
router.post('/insert', ensureAuthenticated, async (req, res) => {
  // Body esperado:
  // { gen_fundo, gen_campo, id_variedad, gen_cuartel, fecha, observaciones,
  //   detalles: [{ id_plaga, presion_general, ovisacos_bc, ovisacos_bb, ... , aplicaciones }] }
  try {
    const {
      gen_fundo, gen_campo, id_variedad, gen_cuartel, fecha,
      sdp, observaciones, detalles = []
    } = req.body;

    const pool = await poolPromise;
    const tx = new sql.Transaction(await poolPromise);
    await tx.begin();

    try {
      const cabReq = new sql.Request(tx);
      const cabRes = await cabReq
        .input('id_usuario', sql.Int, req.user.id)
        .input('gen_fundo', sql.Int, gen_fundo)
        .input('gen_campo', sql.Int, gen_campo)
        .input('id_variedad', sql.Int, id_variedad)
        .input('gen_cuartel', sql.Int, gen_cuartel)
        .input('fecha', sql.Date, fecha)
        .input('sdp', sql.VarChar(50), sdp || null)
        .input('observaciones', sql.VarChar(sql.MAX), observaciones || null)
        .query(`
          INSERT INTO MonitoreoPlagas
          (id_usuario, gen_fundo, gen_campo, id_variedad, gen_cuartel, fecha, sdp, observaciones)
          OUTPUT INSERTED.id_monitoreo
          VALUES (@id_usuario, @gen_fundo, @gen_campo, @id_variedad, @gen_cuartel, @fecha, @sdp, @observaciones)
        `);

      const id_monitoreo = cabRes.recordset[0].id_monitoreo;

      // Detalles (uno por plaga / conteos)
      for (const d of detalles) {
        await new sql.Request(tx)
          .input('id_monitoreo', sql.Int, id_monitoreo)
          .input('id_plaga', sql.Int, d.id_plaga)
          .input('presion_general', sql.Int, d.presion_general || 0)
          .input('ovisacos_bc', sql.Int, d.ovisacos_bc || 0)
          .input('ovisacos_bb', sql.Int, d.ovisacos_bb || 0)
          .input('ovisacos_h', sql.Int, d.ovisacos_h || 0)
          .input('ovisacos_r', sql.Int, d.ovisacos_r || 0)
          .input('ninfas_bc', sql.Int, d.ninfas_bc || 0)
          .input('ninfas_bb', sql.Int, d.ninfas_bb || 0)
          .input('ninfas_h', sql.Int, d.ninfas_h || 0)
          .input('ninfas_r', sql.Int, d.ninfas_r || 0)
          .input('adultos_bc', sql.Int, d.adultos_bc || 0)
          .input('adultos_bb', sql.Int, d.adultos_bb || 0)
          .input('adultos_h', sql.Int, d.adultos_h || 0)
          .input('adultos_r', sql.Int, d.adultos_r || 0)
          .input('otras_plagas', sql.VarChar(500), d.otras_plagas || null)
          .input('aplicaciones', sql.VarChar(500), d.aplicaciones || null)
          .query(`
            INSERT INTO MonitoreoPlagasDetalle
            (id_monitoreo, id_plaga, presion_general,
             ovisacos_bc, ovisacos_bb, ovisacos_h, ovisacos_r,
             ninfas_bc, ninfas_bb, ninfas_h, ninfas_r,
             adultos_bc, adultos_bb, adultos_h, adultos_r,
             otras_plagas, aplicaciones)
            VALUES
            (@id_monitoreo, @id_plaga, @presion_general,
             @ovisacos_bc, @ovisacos_bb, @ovisacos_h, @ovisacos_r,
             @ninfas_bc, @ninfas_bb, @ninfas_h, @ninfas_r,
             @adultos_bc, @adultos_bb, @adultos_h, @adultos_r,
             @otras_plagas, @aplicaciones)
          `);
      }

      await tx.commit();
      res.redirect(`/plagas/ver/${id_monitoreo}`);
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  } catch (e) {
    console.error('❌ Insert monitoreo:', e);
    res.status(500).send('Error guardando monitoreo');
  }
});

// --- ADMIN: control / editar / eliminar ---
router.get('/admin', ensureAuthenticated, ensureAdmin, (req, res) => {
  res.render('plagas/control', { usuario: req.user, monitoreo: null, datos: [], buscado: false });
});

router.post('/admin/buscar', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const { id_monitoreo } = req.body;
    const pool = await poolPromise;
    const cab = (await pool.request()
      .input('id', sql.Int, id_monitoreo)
      .query('SELECT * FROM MonitoreoPlagas WHERE id_monitoreo = @id')).recordset[0];
    const det = (await pool.request()
      .input('id', sql.Int, id_monitoreo)
      .query('SELECT * FROM MonitoreoPlagasDetalle WHERE id_monitoreo = @id')).recordset;
    res.render('plagas/control', { usuario: req.user, monitoreo: cab || null, datos: det, buscado: true });
  } catch (e) {
    console.error('❌ Admin buscar:', e);
    res.status(500).send('Error interno');
  }
});

router.post('/admin/eliminar/:id', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const pool = await poolPromise;
    await pool.request().input('id', sql.Int, req.params.id)
      .query('DELETE FROM MonitoreoPlagasDetalle WHERE id_monitoreo = @id');
    await pool.request().input('id', sql.Int, req.params.id)
      .query('DELETE FROM MonitoreoPlagas WHERE id_monitoreo = @id');
    res.redirect('/plagas/admin');
  } catch (e) {
    console.error('❌ Eliminar:', e);
    res.status(500).send('Error eliminando monitoreo');
  }
});

router.post('/admin/actualizar/:id', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { observaciones } = req.body;
    const pool = await poolPromise;
    await pool.request()
      .input('id', sql.Int, id)
      .input('observaciones', sql.VarChar(sql.MAX), observaciones || null)
      .query('UPDATE MonitoreoPlagas SET observaciones = @observaciones WHERE id_monitoreo = @id');
    res.redirect(`/plagas/ver/${id}`);
  } catch (e) {
    console.error('❌ Actualizar:', e);
    res.status(500).send('Error actualizando');
  }
});

// --- API JSON para front o Power BI ---
router.get('/api/monitoreos', ensureAuthenticated, async (req, res) => {
  try {
    const { gen_fundo, gen_campo, id_variedad, fecha_inicio, fecha_fin } = req.query;
    const pool = await poolPromise;
    const r = pool.request();

    let q = `
      SELECT MP.id_monitoreo, MP.fecha,
             MP.gen_fundo, MP.gen_campo, MP.id_variedad, MP.gen_cuartel,
             F.Nombre AS nombre_fundo, C.Nombre AS nombre_campo, V.Nombre AS nombre_variedad, Q.CODIGO AS codigo_cuartel,
             MP.sdp, MP.observaciones,
             JSON_QUERY((
               SELECT D.id_plaga, P.nombre_plaga,
                      D.presion_general,
                      D.ovisacos_bc, D.ovisacos_bb, D.ovisacos_h, D.ovisacos_r,
                      D.ninfas_bc, D.ninfas_bb, D.ninfas_h, D.ninfas_r,
                      D.adultos_bc, D.adultos_bb, D.adultos_h, D.adultos_r,
                      D.otras_plagas, D.aplicaciones
               FROM MonitoreoPlagasDetalle D
               JOIN Plaga P ON D.id_plaga = P.id_plaga
               WHERE D.id_monitoreo = MP.id_monitoreo
               FOR JSON PATH
             )) AS detalles
      FROM MonitoreoPlagas MP
      JOIN GEN_FUNDO F ON MP.gen_fundo = F.gen_fundo
      JOIN GEN_CAMPO  C ON MP.gen_campo  = C.gen_campo
      JOIN GEN_VARIEDAD V ON MP.id_variedad = V.gen_variedad
      JOIN GEN_CUARTEL Q ON MP.gen_cuartel = Q.gen_cuartel
      WHERE 1=1
    `;

    if (gen_fundo) { q += ' AND MP.gen_fundo = @f'; r.input('f', sql.Int, gen_fundo); }
    if (gen_campo) { q += ' AND MP.gen_campo  = @c'; r.input('c', sql.Int, gen_campo); }
    if (id_variedad) { q += ' AND MP.id_variedad = @v'; r.input('v', sql.Int, id_variedad); }
    if (fecha_inicio) { q += ' AND MP.fecha >= @fi'; r.input('fi', sql.Date, fecha_inicio); }
    if (fecha_fin) { q += ' AND MP.fecha <= @ff'; r.input('ff', sql.Date, fecha_fin); }

    q += ' ORDER BY MP.fecha DESC';

    const rows = (await r.query(q)).recordset.map(x => ({
      ...x,
      fecha: x.fecha?.toISOString().split('T')[0],
      detalles: x.detalles ? JSON.parse(x.detalles) : []
    }));

    res.json(rows);
  } catch (e) {
    console.error('❌ API monitoreos:', e);
    res.status(500).json({ error: 'Error obteniendo datos' });
  }
});

router.get('/datosmonitoreo', (req, res) => {
  res.render('plagas/datosmonitoreo');
});




module.exports = router;
