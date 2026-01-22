// routes/plagas.js
const express = require('express');
const router = express.Router();
const { ensureAuthenticated, ensureAdmin, ensureMonitoreo } = require('./auth');
const { sql, poolPromise } = require('../db');
const calicatasModel = require('../models/calicatasModels');
const ExcelJS = require('exceljs');


const PDFDocument = require('pdfkit'); // 
// 👇 NUEVO: optimización de imágenes
const sharp = require('sharp');

async function optimizeImageBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) return null;
  try {
    const base = sharp(buf, { limitInputPixels: 268e6 });
    const meta = await base.metadata();

    let pipe = sharp(buf, { limitInputPixels: 268e6 });

    if ((meta.width || 0) > 1600) {
      pipe = pipe.resize({ width: 1600, withoutEnlargement: true });
    }
    if (meta.hasAlpha) {
      pipe = pipe.flatten({ background: '#ffffff' }); // elimina transparencia
    }

    // JPEG liviano
    const out = await pipe.jpeg({ quality: 70, mozjpeg: true }).toBuffer();
    return out;
  } catch (e) {
    console.warn('optimizeImageBuffer: uso original por error →', e?.message);
    return buf;
  }
}

const multer = require('multer');
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 } // 5 MB
});

/* =========================
 * Menú de Monitoreo
 * ========================= */
router.get('/monitoreos', ensureAuthenticated, ensureMonitoreo, (req, res) => {
  const usuario = req.session?.usuario || req.user || null;
  return res.render('plagas/menu_monitoreo', { usuario });
});

router.get('/logoBase64', ensureAuthenticated, async (req, res) => {
  try {
    const dataUrl = await calicatasModel.getLogoBase64(); // 'data:image/png;base64,...' o null
    res.json({ dataUrl: dataUrl || null });
  } catch (e) {
    console.error('❌ /plagas/logoBase64:', e);
    res.json({ dataUrl: null });
  }
});


/* =========================
 * Registro (carga inicial de combos base)
 * ========================= */
router.get('/registro', ensureAuthenticated, ensureMonitoreo, async (req, res) => {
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
});

/* =========================
 * SELECTS DEPENDIENTES (JSON) — usa calicatasModels y mapea al front
 * ========================= */

// Campos por FUNDO -> [{ id_campo, nombre_campo }] (front espera gen_campo/Nombre pero ya mapeamos)
router.get('/getCampos/:gen_fundo', ensureAuthenticated, async (req, res) => {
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
});

// Variedades por CAMPO -> [{ id_variedad, nombre_variedad }]
router.get('/getVariedades/:gen_campo', ensureAuthenticated, async (req, res) => {
  try {
    const idCampo = parseInt(req.params.gen_campo, 10);
    if (Number.isNaN(idCampo)) return res.status(400).send('gen_campo inválido');

    const rows = await calicatasModel.getVariedadesPorCampo(idCampo);
    res.json(rows); // ya trae { id_variedad, nombre_variedad }
  } catch (e) {
    console.error('❌ getVariedades:', e);
    res.status(500).send('Error obteniendo variedades');
  }
});

// Cuarteles por FUNDO + CAMPO + VARIEDAD -> [{ id_cuartel, CODIGO }]
router.get('/getCuarteles/:gen_fundo/:gen_campo/:gen_variedad', ensureAuthenticated, async (req, res) => {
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
});

// GET /plagas/getMonitoreadores  → JSON [{ id_monitoreador, nombre_monitoreador }]
router.get('/getMonitoreadores', ensureAuthenticated, ensureMonitoreo, async (req, res) => {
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
});
/* =========================
 * Helpers de columnas y utilidades
 * ========================= */
async function getTableCols(tx, table) {
  const rs = await new sql.Request(tx)
    .input('tbl', sql.NVarChar(256), table)
    .query(`SELECT LOWER(name) AS name FROM sys.columns WHERE object_id = OBJECT_ID(@tbl)`);
  return rs.recordset.map(r => r.name);
}
function hasCol(cols, name) {
  return cols.includes(String(name).toLowerCase());
}
async function findCol(tx, table, candidates) {
  const cols = await getTableCols(tx, table);
  return (candidates || []).find(c => hasCol(cols, c)) || null;
}

// Detección simple de MIME a partir del buffer
function detectImageMime(buf) {
  if (!buf || buf.length < 4) return 'image/jpeg'; // default
  // JPEG: FF D8
  if (buf[0] === 0xFF && buf[1] === 0xD8) return 'image/jpeg';
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return 'image/png';
  return 'image/jpeg';
}

/* =========================
 * Resolver cuartel / SDP
 * ========================= */
// Resolver por CODIGO (sin usar gen_cuartel en la entrada) – intersección estricta
// Resolver por CODIGO (sin usar gen_cuartel en la entrada) – intersección estricta
async function resolveCodigoYSdpByCodigo(tx, f, c, v, codigoInput) {
  const codigoTrim = String(codigoInput || '').trim();
  if (!codigoTrim) return { codigoCuartel: null, gen_cuartel: null, sdp: null, csg: null };

  // 1) Ubicar el cuartel exacto por F/C/V + CODIGO (normalizado)
  const cuRow = await new sql.Request(tx)
    .input('f', sql.Int, f)
    .input('c', sql.Int, c)
    .input('v', sql.Int, v)
    .input('codigo', sql.NVarChar(100), codigoTrim)
    .query(`
      SELECT TOP 1 
        gen_cuartel,
        LTRIM(RTRIM(CODIGO)) AS CODIGO
      FROM GEN_CUARTEL
      WHERE gen_fundo=@f AND gen_campo=@c AND gen_variedad=@v
        AND UPPER(LTRIM(RTRIM(CODIGO))) = UPPER(LTRIM(RTRIM(@codigo)))
    `);

  const gen_cuartel = cuRow.recordset[0]?.gen_cuartel ?? null;
  const codigoCuartel = cuRow.recordset[0]?.CODIGO || null;
  if (!gen_cuartel || !codigoCuartel) {
    return { codigoCuartel: null, gen_cuartel: null, sdp: null, csg: null };
  }

  // 2) Descubrir columnas reales en tablas de SDP / CSG
  const tablaPrueba = 'MONI_SDPPRUEBA2';
  const tablaMapeo  = 'MONI_CUARTELSDPMONI2';

  const sdpPruebaCol = await findCol(tx, tablaPrueba, ['sdp','id_sdp','cod_sdp','codigo_sdp','sdp_moni']);
  const sdpMapCol    = await findCol(tx, tablaMapeo,  ['sdp','id_sdp','cod_sdp','codigo_sdp','sdp_moni']);
  const codeMapCol   = await findCol(tx, tablaMapeo,  ['codigo_cuartel','cod_cuartel','cuartel_codigo','codigo','codigocuartel']);
  const csgMapCol    = await findCol(tx, tablaMapeo,  ['csg','CSG','csg_moni']);  //  CSG

  if (!sdpPruebaCol || !sdpMapCol || !codeMapCol) {
    // no podemos resolver con seguridad
    return { codigoCuartel, gen_cuartel, sdp: null, csg: null };
  }

  // Por si acaso, si no encontramos CSG, igual resolvemos SDP
  const selectCsg = csgMapCol ? `, M.${csgMapCol} AS csg` : '';

  // 3) Intersección estricta: (F/C/V) de PRUEBA ∩ (código) de MAPEO
  const match = await new sql.Request(tx)
    .input('f', sql.Int, f)
    .input('c', sql.Int, c)
    .input('v', sql.Int, v)
    .input('codigo', sql.NVarChar(100), codigoCuartel)
    .query(`
      ;WITH SDPS AS (
        SELECT DISTINCT UPPER(LTRIM(RTRIM(CAST(${sdpPruebaCol} AS NVARCHAR(100))))) AS sdp
        FROM ${tablaPrueba}
        WHERE gen_fundo=@f AND gen_campo=@c AND gen_variedad=@v
      )
      SELECT TOP 1 
        M.${sdpMapCol} AS sdp
        ${selectCsg}
      FROM ${tablaMapeo} M
      JOIN SDPS S
        ON UPPER(LTRIM(RTRIM(CAST(M.${sdpMapCol} AS NVARCHAR(100))))) = S.sdp
      WHERE UPPER(LTRIM(RTRIM(CAST(M.${codeMapCol} AS NVARCHAR(100))))) = UPPER(LTRIM(RTRIM(@codigo)))
      ORDER BY TRY_CONVERT(INT, M.${sdpMapCol}) ASC, M.${sdpMapCol} ASC
    `);

  const row = match.recordset[0] || {};
  const sdp = row.sdp || null;
  const csg = row.csg || null;

  return { codigoCuartel, gen_cuartel, sdp, csg };
}

// Resolver por ID de cuartel si te llega gen_cuartel (estricto también)
async function resolveCodigoYSdpById(tx, f, c, v, cu) {
  const codeRow = await new sql.Request(tx)
    .input('f', sql.Int, f)
    .input('c', sql.Int, c)
    .input('v', sql.Int, v)
    .input('cu', sql.Int, cu)
    .query(`
      SELECT TOP 1 LTRIM(RTRIM(CODIGO)) AS CODIGO
      FROM GEN_CUARTEL
      WHERE gen_fundo=@f AND gen_campo=@c AND gen_variedad=@v AND gen_cuartel=@cu
    `);

  const codigoCuartel = codeRow.recordset[0]?.CODIGO || null;
  if (!codigoCuartel) {
    return { codigoCuartel: null, gen_cuartel: cu, sdp: null, csg: null };
  }

  const tablaPrueba = 'MONI_SDPPRUEBA2';
  const tablaMapeo  = 'MONI_CUARTELSDPMONI2';

  const sdpPruebaCol = await findCol(tx, tablaPrueba, ['sdp','id_sdp','cod_sdp','codigo_sdp','sdp_moni']);
  const sdpMapCol    = await findCol(tx, tablaMapeo,  ['sdp','id_sdp','cod_sdp','codigo_sdp','sdp_moni']);
  const codeMapCol   = await findCol(tx, tablaMapeo,  ['codigo_cuartel','cod_cuartel','cuartel_codigo','codigo','codigocuartel']);
  const csgMapCol    = await findCol(tx, tablaMapeo,  ['csg','CSG','csg_moni']);  //  CSG

  if (!sdpPruebaCol || !sdpMapCol || !codeMapCol) {
    return { codigoCuartel, gen_cuartel: cu, sdp: null, csg: null };
  }

  const selectCsg = csgMapCol ? `, M.${csgMapCol} AS csg` : '';

  const match = await new sql.Request(tx)
    .input('f', sql.Int, f)
    .input('c', sql.Int, c)
    .input('v', sql.Int, v)
    .input('codigo', sql.NVarChar(100), codigoCuartel)
    .query(`
      ;WITH SDPS AS (
        SELECT DISTINCT UPPER(LTRIM(RTRIM(CAST(${sdpPruebaCol} AS NVARCHAR(100))))) AS sdp
        FROM ${tablaPrueba}
        WHERE gen_fundo=@f AND gen_campo=@c AND gen_variedad=@v
      )
      SELECT TOP 1 
        M.${sdpMapCol} AS sdp
        ${selectCsg}
      FROM ${tablaMapeo} M
      JOIN SDPS S
        ON UPPER(LTRIM(RTRIM(CAST(M.${sdpMapCol} AS NVARCHAR(100))))) = S.sdp
      WHERE UPPER(LTRIM(RTRIM(CAST(M.${codeMapCol} AS NVARCHAR(100))))) = UPPER(LTRIM(RTRIM(@codigo)))
      ORDER BY TRY_CONVERT(INT, M.${sdpMapCol}) ASC, M.${sdpMapCol} ASC
    `);

  const row = match.recordset[0] || {};
  const sdp = row.sdp || null;
  const csg = row.csg || null;

  return { codigoCuartel, gen_cuartel: cu, sdp, csg };
}

/* =========================
 * INSERT CABECERA + DETALLE
 * ========================= */
router.post(
  '/insert',
  ensureAuthenticated,
  ensureMonitoreo,
  // ⬇️ ACEPTA 3 ARCHIVOS: imagen, seg_imagen, terc_imagen
  upload.fields([
    { name: 'imagen',      maxCount: 1 },
    { name: 'seg_imagen',  maxCount: 1 },
    { name: 'terc_imagen', maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const {
        gen_fundo, gen_campo, gen_variedad,
        codigo_cuartel, gen_cuartel,
        fecha_monitoreo, cant_plantas, id_estadofenologico, observaciones,
        id_monitoreador
      } = body;

      // Buffers de imágenes
      const img1 = req.files?.imagen?.[0]?.buffer || null;

      
      const img2 = req.files?.seg_imagen?.[0]?.buffer || null;
      const img3 = req.files?.terc_imagen?.[0]?.buffer || null;

      // 🔽 NUEVO: versiones optimizadas (más livianas)
      const [img1Opt, img2Opt, img3Opt] = await Promise.all([
        optimizeImageBuffer(img1),
        optimizeImageBuffer(img2),
        optimizeImageBuffer(img3),
      ]);

      // (opcional) logs
      try {
        console.log('[INSERT imgs orig/opt]', {
          i1: img1?.length || 0, i1o: img1Opt?.length || 0,
          i2: img2?.length || 0, i2o: img2Opt?.length || 0,
          i3: img3?.length || 0, i3o: img3Opt?.length || 0,
        });
      } catch {}

      let detalles = body.detalles;
      if (typeof detalles === 'string') {
        try { detalles = JSON.parse(detalles); } catch { detalles = []; }
      }
      if (!Array.isArray(detalles)) detalles = [];

      const pool = await poolPromise;
      const tx = new sql.Transaction(pool);
      await tx.begin();

      try {
        const f = Number(gen_fundo);
        const c = Number(gen_campo);
        const v = Number(gen_variedad);

        // Resolver cuartel + SDP + CSG 
        let codigoCuartel, sdp, csg, cuResolved;
        if (codigo_cuartel && String(codigo_cuartel).trim()) {
          const r = await resolveCodigoYSdpByCodigo(tx, f, c, v, codigo_cuartel);
          codigoCuartel = r.codigoCuartel;
          sdp           = r.sdp;
          csg           = r.csg;
          cuResolved    = r.gen_cuartel;
        } else if (gen_cuartel) {
          const r = await resolveCodigoYSdpById(tx, f, c, v, Number(gen_cuartel));
          codigoCuartel = r.codigoCuartel;
          sdp           = r.sdp;
          csg           = r.csg;
          cuResolved    = r.gen_cuartel;
        } else {
          throw new Error('Debe enviar "codigo_cuartel" o "gen_cuartel".');
        }

        if (!codigoCuartel || !cuResolved) {
          throw new Error('No se pudo resolver el cuartel con los datos entregados (F/C/V + código).');
        }

        // Detectar columnas reales en cabecera
        const cabCols       = await getTableCols(tx, 'moni_cabeceramonitoreo');
        const hasSdpInCab   = hasCol(cabCols, 'sdp');
        const hasCsgInCab   = hasCol(cabCols, 'csg'); //  mirar CSG en cabecera
        const hasMoniInCab  = hasCol(cabCols, 'id_monitoreador');
        const codigoCabCol  = (await findCol(tx, 'moni_cabeceramonitoreo',
                                 ['codigo_cuartel','codigo','cod_cuartel','codigocuartel'])) || 'codigo_cuartel';

        // Request con parámetros ( usa img1 para la primera columna)
        const reqIns = new sql.Request(tx)
          .input('id_usuario',           sql.Int,               (req.user || req.session?.usuario)?.id)
          .input('gen_fundo',            sql.Int,               f)
          .input('gen_campo',            sql.Int,               c)
          .input('gen_variedad',         sql.Int,               v)
          .input('gen_cuartel',          sql.Int,               cuResolved)
          .input('codigo_cuartel',       sql.NVarChar(50),      codigoCuartel)
          .input('cant_plantas',         sql.Int,               Number(cant_plantas) || 0)
          .input('id_estadofenologico',  sql.Int,               Number(id_estadofenologico) || null)
          .input('fecha_monitoreo',      sql.Date,              fecha_monitoreo)
          .input('observaciones',        sql.NVarChar(sql.MAX), observaciones || null)


        if (hasSdpInCab) {
          reqIns.input('sdp', sql.VarChar(50), (sdp != null ? String(sdp) : null));
        }
        if (hasCsgInCab) { //  param CSG
          reqIns.input('csg', sql.VarChar(50), (csg != null ? String(csg) : null));
        }
        if (hasMoniInCab) {
          reqIns.input('id_monitoreador', sql.Int, Number(id_monitoreador) || null);
        }


        // Construcción dinámica de columnas/valores (evita duplicar SQL)
        const cols = [
          'id_usuario',
          ...(hasMoniInCab ? ['id_monitoreador'] : []),
          'gen_fundo','gen_campo','gen_variedad','gen_cuartel', codigoCabCol,
          ...(hasSdpInCab ? ['sdp'] : []),
          ...(hasCsgInCab ? ['csg'] : []), // ⭐ columna CSG
          'cant_plantas','id_estadofenologico','fecha_monitoreo','fecha_registro',
          'observaciones',
        ];

        const vals = [
          '@id_usuario',
          ...(hasMoniInCab ? ['@id_monitoreador'] : []),
          '@gen_fundo','@gen_campo','@gen_variedad','@gen_cuartel','@codigo_cuartel',
          ...(hasSdpInCab ? ['@sdp'] : []),
          ...(hasCsgInCab ? ['@csg'] : []), // ⭐ valor CSG
          '@cant_plantas','@id_estadofenologico','@fecha_monitoreo','SYSDATETIME()',
          '@observaciones',
         ];

        const sqlInsertCab = `
          INSERT INTO moni_cabeceramonitoreo
            (${cols.join(', ')})
          OUTPUT INSERTED.id_monitoreo
          VALUES
            (${vals.join(', ')})
        `;

        const cabRes = await reqIns.query(sqlInsertCab);
        const id_monitoreo = cabRes.recordset[0].id_monitoreo;

                  // =========================
          // PASO 3: Guardar imágenes + comentario en dbo.MONI_IMAGENES (0..3)
          // =========================
          const com1 = (body.comentario_imagen || '').trim() || null;
          const com2 = (body.comentario_seg_imagen || '').trim() || null;
          const com3 = (body.comentario_terc_imagen || '').trim() || null;

          // solo guarda si hay buffer
          const imgsToSave = [
            { orden: 1, buf: img1Opt, comentario: com1 },
            { orden: 2, buf: img2Opt, comentario: com2 },
            { orden: 3, buf: img3Opt, comentario: com3 },
          ].filter(x => Buffer.isBuffer(x.buf) && x.buf.length > 0);

          for (const it of imgsToSave) {
            const mime = detectImageMime(it.buf);

            await new sql.Request(tx)
              .input('id_monitoreo', sql.Int, id_monitoreo)
              .input('orden', sql.TinyInt, it.orden)
              .input('imagen', sql.VarBinary(sql.MAX), it.buf)
              .input('mime', sql.VarChar(30), mime)
              .input('comentario', sql.NVarChar(400), it.comentario)
              .query(`
                MERGE dbo.MONI_IMAGENES AS T
                USING (SELECT @id_monitoreo AS id_monitoreo, @orden AS orden) AS S
                ON T.id_monitoreo = S.id_monitoreo AND T.orden = S.orden
                WHEN MATCHED THEN
                  UPDATE SET imagen=@imagen, mime=@mime, comentario=@comentario
                WHEN NOT MATCHED THEN
                  INSERT (id_monitoreo, orden, imagen, mime, comentario)
                  VALUES (@id_monitoreo, @orden, @imagen, @mime, @comentario);
              `);
          }


        // Detalle
        for (const d of detalles) {
          await new sql.Request(tx)
            .input('id_monitoreo',       sql.Int, id_monitoreo)
            .input('id_estadomonitoreo', sql.Int, Number(d.id_estadomonitoreo))
            .input('id_estadoposicion',  sql.Int, Number(d.id_estadoposicion))
            .input('cantidad_bichos',    sql.Int, Number(d.cantidad_bichos) || 0)
            .query(`
              INSERT INTO moni_detallemonitoreo
                (id_monitoreo, id_estadomonitoreo, id_estadoposicion, cantidad_bichos)
              VALUES (@id_monitoreo, @id_estadomonitoreo, @id_estadoposicion, @cantidad_bichos)
            `);
        }

        await tx.commit();
        console.log(
          `[PLAGAS] Monitoreo ${id_monitoreo} → CODIGO=${codigoCuartel} ` +
          `→ SDP=${sdp ?? '(null)'} → CSG=${csg ?? '(null)'} (sdp_en_cab=${hasSdpInCab})`
        );
        res.redirect(`/plagas/datosmonitoreo?id=${id_monitoreo}`);
      } catch (errTx) {
        await tx.rollback();
        throw errTx;
      }
    } catch (e) {
      console.error('❌ Insert monitoreo:', e);
      res.status(500).send('Error guardando monitoreo');
    }
  }
);
/* =========================
 * Historial (con filtros)
 * ========================= */
// ✅ en routes/plagas.js (ruta /historial)
router.get('/historial', ensureAuthenticated, ensureMonitoreo, async (req, res) => {
  try {
    let {
      gen_fundo, gen_campo, gen_variedad,
      fecha_inicio, fecha_fin,
      id_monitoreador,
      sdp,       // 👈 NUEVO
      filtrar,
      pagina = '1'
    } = req.query;

    const pageSize = 10;
    const page = Math.max(1, parseInt(pagina, 10) || 1);

    const pool = await poolPromise;

    // Combo de fundos (igual que antes)
    const fundos = (await pool.request().query(`
      SELECT Gen_Fundo AS id_fundo, Nombre AS nombre_fundo
      FROM GEN_FUNDO
      WHERE estado = 1
        AND ES_PACKING = 0
        AND ES_ROL_PRIVADO = 0
        AND Gen_Fundo NOT IN (2,5,17,35,39)
      ORDER BY Nombre
    `)).recordset;

    // ✅ Combo de monitoreadores (para el select)
    const monitoreadores = (await pool.request().query(`
      SELECT id_monitoreador, nombre_monitoreador
      FROM dbo.moni_monitoreadores
      WHERE ISNULL(activo, 1) = 1
      ORDER BY nombre_monitoreador
    `)).recordset;

    const hayFiltros = Boolean(gen_fundo || gen_campo || gen_variedad || fecha_inicio || fecha_fin || id_monitoreador || sdp);

    const r = pool.request();
    let qBase = `
  FROM moni_cabeceramonitoreo MC
  JOIN GEN_FUNDO    F ON F.gen_fundo    = MC.gen_fundo
  JOIN GEN_CAMPO    C ON C.gen_campo    = MC.gen_campo
  JOIN GEN_VARIEDAD V ON V.gen_variedad = MC.gen_variedad
  JOIN GEN_CUARTEL  Q ON Q.gen_cuartel  = MC.gen_cuartel
  LEFT JOIN estado_fenologico EF ON EF.id_estadofenologico = MC.id_estadofenologico
  LEFT JOIN dbo.moni_monitoreadores M ON M.id_monitoreador = MC.id_monitoreador
  OUTER APPLY (
    SELECT SUM(D.cantidad_bichos) AS total_bichos
    FROM moni_detallemonitoreo D
    WHERE D.id_monitoreo = MC.id_monitoreo
  ) B
  WHERE 1 = 1
`;
    // Filtros existentes
    if (gen_fundo)    { qBase += ' AND MC.gen_fundo    = @f';  r.input('f',  sql.Int, Number(gen_fundo)); }
    if (gen_campo)    { qBase += ' AND MC.gen_campo    = @c';  r.input('c',  sql.Int, Number(gen_campo)); }
    if (gen_variedad) { qBase += ' AND MC.gen_variedad = @v';  r.input('v',  sql.Int, Number(gen_variedad)); }
    if (fecha_inicio) { qBase += ' AND MC.fecha_monitoreo >= @fi'; r.input('fi', sql.Date, fecha_inicio); }
    if (fecha_fin)    { qBase += ' AND MC.fecha_monitoreo <= @ff'; r.input('ff', sql.Date, fecha_fin); }
    // ✅ NUEVO filtro por monitoreador
    if (id_monitoreador) { qBase += ' AND MC.id_monitoreador = @idm'; r.input('idm', sql.Int, Number(id_monitoreador)); }
    // ✅ NUEVO filtro por SDP
    if (sdp) {
      qBase += ' AND MC.sdp = @sdp';
      r.input('sdp', sql.VarChar(50), sdp.trim());
    }


    let registros = [];
    let hasNext = false;

    if (!hayFiltros && !filtrar) {
      registros = [];
    } else {
      let q = `
  SELECT
    MC.id_monitoreo,
    MC.fecha_monitoreo,
    MC.cant_plantas,
    MC.id_estadofenologico,
    EF.nom_estadofenologico AS nombre_estadofenologico,
    MC.sdp,
    MC.CSG AS csg,                    -- 👈 NUEVO AGREGADO AQUÍ
    F.Nombre AS nombre_fundo,
    C.Nombre AS nombre_campo,
    V.Nombre AS nombre_variedad,
    Q.CODIGO AS codigo_cuartel,
    M.nombre_monitoreador AS nombre_monitoreador,
    ISNULL(B.total_bichos,0) AS total_bichos,
    CASE WHEN NULLIF(MC.cant_plantas,0) IS NULL THEN NULL
         ELSE CAST(ISNULL(B.total_bichos,0) AS DECIMAL(18,4)) / NULLIF(MC.cant_plantas,0)
    END AS presion_bichos
  ${qBase}
  ORDER BY MC.fecha_monitoreo DESC
`;

      if (!hayFiltros) {
        q += ` OFFSET ${(page - 1) * pageSize} ROWS FETCH NEXT ${pageSize} ROWS ONLY`;
      }

      registros = (await r.query(q)).recordset;
      if (!hayFiltros) hasNext = registros.length === pageSize;
    }

    res.render('plagas/historial', {
      fundos,
      monitoreadores,         // 👈 pasar al EJS
      registros,
      filtros: {
        gen_fundo: gen_fundo || '',
        gen_campo: gen_campo || '',
        gen_variedad: gen_variedad || '',
        fecha_inicio: fecha_inicio || '',
        fecha_fin: fecha_fin || '',
        id_monitoreador: id_monitoreador || '', // 👈 guardar selección
        sdp: sdp || '' 
      },
      filtrar: !!filtrar,
      pagina: page,
      hasNext
    });
  } catch (e) {
    console.error('❌ Historial plagas:', e);
    res.status(500).send('Error cargando historial');
  }
});



/* =========================
 * Detalle (matriz 3×4) por monitoreo → JSON para el collapse del historial
 * ========================= */
router.get('/detalle/:id', ensureAuthenticated, ensureMonitoreo, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).send('id inválido');

    const pool = await poolPromise;

    // ==========================
    // 1) Traer matriz (como ya lo hacías)
    // ==========================
    const rs = await pool.request()
      .input('id', sql.Int, id)
      .query(`
        SELECT
          LOWER(LTRIM(RTRIM(e.nombre_estado)))   AS estado,
          LOWER(LTRIM(RTRIM(p.nombre_posicion))) AS posicion,
          SUM(d.cantidad_bichos)                 AS cantidad
        FROM dbo.moni_detallemonitoreo d
        JOIN dbo.MONI_ESTADOCHANCHITO e ON e.id_estado  = d.id_estadomonitoreo
        JOIN dbo.MONI_ESTADOPOSICION  p ON p.id_posicion = d.id_estadoposicion
        WHERE d.id_monitoreo = @id
        GROUP BY e.nombre_estado, p.nombre_posicion
      `);

    // Matriz base con ceros
    const matriz = {
      ovisaco: { bc: 0, bb: 0, h: 0, r: 0 },
      ninfa:   { bc: 0, bb: 0, h: 0, r: 0 },
      adulto:  { bc: 0, bb: 0, h: 0, r: 0 },
    };

    // Normalización de posiciones
    const posMap = {
      'base corteza': 'bc', 'bc': 'bc',
      'base brote'  : 'bb', 'bb': 'bb',
      'hoja'        : 'h',  'h' : 'h',
      'racimo'      : 'r',  'r' : 'r',
    };

    for (const row of rs.recordset) {
      const estado = (row.estado || '').replace(/s$/, ''); // ovisacos→ovisaco
      const posKey = posMap[row.posicion || ''] || null;
      const cant   = Number(row.cantidad) || 0;
      if (matriz[estado] && posKey) matriz[estado][posKey] = cant;
    }

    // ==========================
    // 2) Traer comentarios de imágenes desde MONI_IMAGENES
    // ==========================
    const imgRs = await pool.request()
      .input('id', sql.Int, id)
      .query(`
        SELECT
          orden,
          LTRIM(RTRIM(ISNULL(comentario,''))) AS comentario,
          CASE WHEN imagen IS NULL OR DATALENGTH(imagen) = 0 THEN 0 ELSE 1 END AS tiene_imagen
        FROM dbo.MONI_IMAGENES
        WHERE id_monitoreo = @id
        ORDER BY orden ASC
      `);

    const imagenes = (imgRs.recordset || []).map(r => ({
      orden: Number(r.orden),
      comentario: r.comentario || '',
      tiene_imagen: Number(r.tiene_imagen) === 1
    }));

    //  Respuesta final
    return res.json({ id_monitoreo: id, matriz, imagenes });
  } catch (e) {
    console.error('❌ GET /plagas/detalle/:id', e);
    res.status(500).send('Error obteniendo detalle');
  }
});


/* =========================
 * Servir imágenes BLOB de cabecera
 * ========================= */
// GET /plagas/imagen/:id/:n  → n ∈ {1,2,3}
router.get('/imagen/:id/:n', ensureAuthenticated, ensureMonitoreo, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const n  = parseInt(req.params.n, 10);
    if (Number.isNaN(id) || ![1,2,3].includes(n)) return res.status(400).send('Parámetros inválidos');

    const pool = await poolPromise;

    // =========================
    // 1) NUEVO estándar: buscar en dbo.MONI_IMAGENES
    // =========================
    try {
      const rNew = await pool.request()
        .input('id', sql.Int, id)
        .input('orden', sql.TinyInt, n)
        .query(`
          SELECT TOP 1 imagen AS img, mime
          FROM dbo.MONI_IMAGENES
          WHERE id_monitoreo = @id AND orden = @orden
        `);

      const bufNew  = rNew.recordset?.[0]?.img  || null;
      const mimeNew = rNew.recordset?.[0]?.mime || null;

      if (bufNew) {
        res.setHeader('Content-Type', mimeNew || detectImageMime(bufNew));
        res.setHeader('Cache-Control', 'private, max-age=86400');
        return res.send(bufNew);
      }
    } catch (eNew) {
      // Si la tabla no existe aún o hay permisos, NO mates la ruta.
      // Caemos al fallback antiguo.
      console.warn('⚠️ MONI_IMAGENES no disponible, usando fallback:', eNew?.message);
    }

    // =========================
    // 2) FALLBACK: tu método antiguo en moni_cabeceramonitoreo
    // =========================
    const cols = (await pool.request().query(`
      SELECT LOWER(name) AS name FROM sys.columns 
      WHERE object_id = OBJECT_ID('dbo.moni_cabeceramonitoreo')
    `)).recordset.map(r => r.name);

    const colMap = {
      1: ['imagenmonitoreo', 'imagen', 'img', 'foto', 'foto1'],
      2: ['seg_imagenmonitoreo','imagen2','img2','foto2','segunda_imagen'],
      3: ['terc_imagenmonitoreo','imagen3','img3','foto3','tercera_imagen']
    };

    const chosenCol = (colMap[n].find(c => cols.includes(c)) || null);
    if (!chosenCol) return res.status(404).send('Columna de imagen no encontrada');

    const rs = await pool.request()
      .input('id', sql.Int, id)
      .query(`SELECT ${chosenCol} AS img FROM dbo.moni_cabeceramonitoreo WHERE id_monitoreo = @id`);

    const bufOld = rs.recordset?.[0]?.img || null;
    if (!bufOld) return res.status(404).send('Imagen no disponible');

    const mimeOld = detectImageMime(bufOld);
    res.setHeader('Content-Type', mimeOld);
    res.setHeader('Cache-Control', 'private, max-age=86400');
    return res.send(bufOld);

  } catch (e) {
    console.error('❌ GET /plagas/imagen:', e);
    return res.status(500).send('Error sirviendo imagen');
  }
});


/* =========================
 * Ver detalle
 * ========================= */
router.get('/ver/:id_monitoreo', ensureAuthenticated, async (req, res) => {
  try {
    const { id_monitoreo } = req.params;
    const pool = await poolPromise;

    const cab = (await pool.request()
      .input('id', sql.Int, id_monitoreo)
      .query(`
        SELECT
          MC.id_monitoreo,
          MC.fecha_monitoreo,
          MC.gen_fundo, MC.gen_campo, MC.gen_variedad, MC.gen_cuartel,
          COALESCE(MC.codigo_cuartel, Q.CODIGO) AS codigo_cuartel,
          F.Nombre AS nombre_fundo,
          C.Nombre AS nombre_campo,
          V.Nombre AS nombre_variedad,
          MC.sdp,
          MC.cant_plantas,
          MC.id_usuario,
          MC.id_estadofenologico,
          MC.observaciones
        FROM moni_cabeceramonitoreo MC
        JOIN GEN_FUNDO    F ON MC.gen_fundo    = F.gen_fundo
        JOIN GEN_CAMPO    C ON MC.gen_campo    = C.gen_campo
        JOIN GEN_VARIEDAD V ON MC.gen_variedad = V.gen_variedad
        LEFT JOIN GEN_CUARTEL Q ON MC.gen_cuartel = Q.gen_cuartel
        WHERE MC.id_monitoreo = @id
      `)
    ).recordset[0];

    if (!cab) return res.status(404).send('Monitoreo no encontrado');

    const det = (await pool.request()
      .input('id', sql.Int, id_monitoreo)
      .query(`
        SELECT D.id_datomonitoreo, D.id_monitoreo, D.id_estadomonitoreo, D.id_estadoposicion, D.cantidad_bichos
        FROM moni_detallemonitoreo D
        WHERE D.id_monitoreo = @id
        ORDER BY D.id_datomonitoreo
      `)
    ).recordset;

    res.render('plagas/ver', { cab, det });
  } catch (e) {
    console.error('❌ Ver plaga:', e);
    res.status(500).send('Error cargando monitoreo');
  }
});

/* =========================
 * Descargar PDF del monitoreo
 * ========================= */
// Asegúrate arriba del archivo:
router.get('/downloadPDFMonitoreo/:id', ensureAuthenticated, ensureMonitoreo, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).send('id inválido');

    const pool = await poolPromise;

    // ===== Cabecera (incluye nombre del monitoreador) =====
    const cab = (await pool.request()
      .input('id', sql.Int, id)
      .query(`
        SELECT
          MC.id_monitoreo,
          MC.fecha_monitoreo,
          MC.gen_fundo, MC.gen_campo, MC.gen_variedad, MC.gen_cuartel,
          COALESCE(MC.codigo_cuartel, Q.CODIGO) AS codigo_cuartel,
          F.Nombre AS nombre_fundo,
          C.Nombre AS nombre_campo,
          V.Nombre AS nombre_variedad,
          MC.sdp,
          MC.cant_plantas,
          MC.id_estadofenologico,
          EF.nom_estadofenologico AS nombre_estadofenologico,
          MC.observaciones,
          MC.id_monitoreador,
          M.nombre_monitoreador
        FROM dbo.moni_cabeceramonitoreo MC
        JOIN dbo.GEN_FUNDO    F ON MC.gen_fundo    = F.gen_fundo
        JOIN dbo.GEN_CAMPO    C ON MC.gen_campo    = C.gen_campo
        JOIN dbo.GEN_VARIEDAD V ON MC.gen_variedad = V.gen_variedad
        LEFT JOIN dbo.GEN_CUARTEL   Q  ON MC.gen_cuartel = Q.gen_cuartel
        LEFT JOIN dbo.estado_fenologico EF ON EF.id_estadofenologico = MC.id_estadofenologico
        LEFT JOIN dbo.moni_monitoreadores M ON M.id_monitoreador = MC.id_monitoreador
        WHERE MC.id_monitoreo = @id
      `)
    ).recordset[0];

    if (!cab) return res.status(404).send('Monitoreo no encontrado');

    // ===== Detalle (matriz) =====
    const det = (await pool.request()
      .input('id', sql.Int, id)
      .query(`
        SELECT
          LOWER(LTRIM(RTRIM(e.nombre_estado)))   AS estado,
          LOWER(LTRIM(RTRIM(p.nombre_posicion))) AS posicion,
          SUM(d.cantidad_bichos)                 AS cantidad
        FROM dbo.moni_detallemonitoreo d
        JOIN dbo.MONI_ESTADOCHANCHITO e ON e.id_estado  = d.id_estadomonitoreo
        JOIN dbo.MONI_ESTADOPOSICION  p ON p.id_posicion = d.id_estadoposicion
        WHERE d.id_monitoreo = @id
        GROUP BY e.nombre_estado, p.nombre_posicion
      `)
    ).recordset;

    // ===== Imágenes desde tabla nueva MONI_IMAGENES =====
    const imagenes = (await pool.request()
      .input('id', sql.Int, id)
      .query(`
        SELECT orden, imagen, comentario, mime
        FROM dbo.MONI_IMAGENES
        WHERE id_monitoreo = @id
        ORDER BY orden ASC
      `)
    ).recordset || [];

    // LOG útil (no obligatorio, pero recomendado)
    console.log('[PDF] MONI_IMAGENES rows:', imagenes.map(x => ({
      orden: x.orden,
      comentarioLen: (x.comentario || '').length,
      tipo: x.imagen ? Object.prototype.toString.call(x.imagen) : null,
      isBuffer: Buffer.isBuffer(x.imagen),
      len: x.imagen?.length ?? x.imagen?.byteLength ?? null,
      mime: x.mime || null
    })));

    // Normaliza matriz 3x4
    const m = {
      ovisaco: { 'base corteza':0,'base brote':0,'hoja':0,'racimo':0 },
      ninfa:   { 'base corteza':0,'base brote':0,'hoja':0,'racimo':0 },
      adulto:  { 'base corteza':0,'base brote':0,'hoja':0,'racimo':0 }
    };
    for (const r of det) {
      const e = (r.estado || '').replace(/s$/, '');
      const p = r.posicion || '';
      const v = Number(r.cantidad)||0;
      if (m[e] && p in m[e]) m[e][p] = v;
    }

    // ===== Logo desde DB (ParametrosSistema.logo) =====
    let logoBuf = null;
    try {
      const logoDataUrl = await calicatasModel.getLogoBase64();
      if (logoDataUrl) {
        const base64 = logoDataUrl.split(',')[1] || '';
        logoBuf = Buffer.from(base64, 'base64');
      }
    } catch (e) {
      console.warn('Logo no disponible:', e.message || e);
    }

    // ===== PDF (tamaño carta) =====
    const doc = new PDFDocument({
      size: 'LETTER',
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
      compress: true
    });
    const filename = `Monitoreo_${id}.pdf`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/pdf');
    doc.pipe(res);

    // ===== Logo SOLO en la primera página =====
    if (logoBuf) {
      const maxW = 140;
      const maxH = 48;
      const x = doc.page.width - doc.page.margins.right - maxW;
      const y = doc.page.margins.top - 10;
      try { doc.image(logoBuf, x, y, { fit: [maxW, maxH] }); } catch {}
    }

    // ===== Título y cabecera =====
    doc.fontSize(18).text('Monitoreo de Plagas', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(10).text(`ID: ${cab.id_monitoreo}`);
    doc.text(`Fecha: ${cab.fecha_monitoreo ? new Date(cab.fecha_monitoreo).toISOString().split('T')[0] : ''}`);
    doc.text(`Fundo/Campo/Variedad: ${cab.nombre_fundo} / ${cab.nombre_campo} / ${cab.nombre_variedad}`);
    doc.text(`Cuartel: ${cab.codigo_cuartel || ''}   SDP: ${cab.sdp ?? ''}`);
    doc.text(`Estado fenológico: ${cab.nombre_estadofenologico || ''}`);
    doc.text(`Plantas monitoreadas: ${cab.cant_plantas ?? 0}`);
    if (cab.nombre_monitoreador) doc.text(`Monitoreador: ${cab.nombre_monitoreador}`);

    if (cab.observaciones) {
      doc.moveDown(0.3);
      doc.text('Observaciones:', { underline: true });
      doc.text(String(cab.observaciones), { align: 'justify' });
    }
    doc.moveDown();

    // ===== Tabla 3x4 =====
    const colW = [140, 80, 80, 80, 80];
    const x0 = doc.x, y0 = doc.y;
    const rowH = 20;

    const drawCell = (x,y,w,h,txt,bold=false) => {
      doc.rect(x,y,w,h).stroke();
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
      doc.fontSize(10).text(String(txt), x+4, y+4, { width: w-8 });
    };

    const headers = ['Estado','Base corteza','Base brote','Hoja','Racimo'];
    let x = x0, y = y0;
    for (let i=0;i<headers.length;i++) { drawCell(x, y, colW[i], rowH, headers[i], true); x += colW[i]; }
    y += rowH;

    const rows = [
      ['Ovisaco', m.ovisaco['base corteza'], m.ovisaco['base brote'], m.ovisaco['hoja'], m.ovisaco['racimo']],
      ['Ninfa',   m.ninfa['base corteza'],   m.ninfa['base brote'],   m.ninfa['hoja'],   m.ninfa['racimo']],
      ['Adulto',  m.adulto['base corteza'],  m.adulto['base brote'],  m.adulto['hoja'],  m.adulto['racimo']],
    ];
    for (const row of rows) {
      x = x0;
      for (let i=0;i<row.length;i++) { drawCell(x, y, colW[i], rowH, row[i], i===0); x += colW[i]; }
      y += rowH;
    }
    doc.y = y + 12;

    // ======================================================================
    // ✅ NUEVO BLOQUE: Evidencias desde MONI_IMAGENES + comentario
    // (REEMPLAZA totalmente tu bloque antiguo que usaba cab.imagenmonitoreo...)
    // ======================================================================

    const imgs = (imagenes || [])
      .map((row, idx) => {
        let buf = row.imagen;

        // Normaliza a Buffer sí o sí
        if (buf && !Buffer.isBuffer(buf)) {
          try {
            if (buf instanceof Uint8Array) buf = Buffer.from(buf);
            else if (buf?.buffer instanceof ArrayBuffer) buf = Buffer.from(buf.buffer);
            else buf = Buffer.from(buf);
          } catch (e) {
            console.warn('[PDF] No pude convertir imagen a Buffer:', e?.message);
            buf = null;
          }
        }

        const len = buf?.length || 0;
        return {
          orden: row.orden ?? (idx + 1),
          comentario: (row.comentario || '').trim(),
          mime: row.mime || null,
          buf,
          len
        };
      })
      .filter(x => x.buf && x.len > 0)
      .slice(0, 3);

    console.log('[PDF] imgs filtradas:', imgs.map(x => ({ orden: x.orden, len: x.len, comentarioLen: x.comentario.length, mime: x.mime })));

    if (imgs.length) {
      doc.addPage();
      doc.font('Helvetica-Bold').fontSize(14).text('Evidencias fotográficas');
      doc.moveDown(0.5);

      const pageW   = doc.page.width;
      const marginL = doc.page.margins.left;
      const marginR = doc.page.margins.right;
      const marginB = doc.page.margins.bottom;

      const contentW = pageW - marginL - marginR;
      const blockW   = Math.min(420, contentW);
      const blockH   = 230;
      const padY     = 12;

      const xImg = marginL + (contentW - blockW) / 2;
      let yImg   = doc.y;

      for (const it of imgs) {
        const titulo = `Imagen ${it.orden}`;
        const comentarioTxt = it.comentario ? `Observaciones: ${it.comentario}` : '';
        const commentH = comentarioTxt ? doc.heightOfString(comentarioTxt, { width: blockW }) : 0;

        const needed = 14 + blockH + (comentarioTxt ? (6 + commentH) : 0) + padY;

        if (yImg + needed > doc.page.height - marginB) {
          doc.addPage();
          doc.font('Helvetica-Bold').fontSize(14).text('Evidencias fotográficas (cont.)');
          doc.moveDown(0.5);
          yImg = doc.y;
        }

        doc.font('Helvetica-Bold').fontSize(10).text(titulo, marginL, yImg);
        yImg += 14;

        try {
          doc.image(it.buf, xImg, yImg, { fit: [blockW, blockH] });
        } catch (err) {
          console.error('[PDF] doc.image error (orden=' + it.orden + '):', err?.message);
          doc.font('Helvetica').fontSize(10).text('⚠ No se pudo renderizar esta imagen en el PDF.', xImg, yImg, { width: blockW });
        }
        yImg += blockH;

        if (comentarioTxt) {
          yImg += 6;
          doc.font('Helvetica').fontSize(10).text(comentarioTxt, xImg, yImg, { width: blockW });
          yImg += commentH;
        }

        yImg += padY;
      }

      doc.y = yImg;
    }

    doc.end();
  } catch (e) {
    console.error('❌ GET /plagas/downloadPDFMonitoreo:', e);
    return res.status(500).send('Error generando PDF');
  }
});


// =========================
// Export Excel (historial) - mismos filtros que /api/monitoreos
// =========================
router.get('/exportExcel', ensureAuthenticated, ensureMonitoreo, async (req, res) => {
  try {
    const {
      gen_fundo,
      gen_campo,
      gen_variedad,
      id_variedad,      // compat
      fecha_inicio,
      fecha_fin,
      id_monitoreador   // nuevo filtro por monitoreador (opcional)
    } = req.query;

    const pool = await poolPromise;
    const r = pool.request();

    let q = `
      SELECT
        MC.id_monitoreo,
        MC.fecha_monitoreo,
        F.Nombre AS nombre_fundo,
        C.Nombre AS nombre_campo,
        V.Nombre AS nombre_variedad,
        COALESCE(MC.codigo_cuartel, Q.CODIGO) AS codigo_cuartel,
        MC.sdp,
        MC.cant_plantas,
        EF.nom_estadofenologico AS nombre_estadofenologico,
        MC.observaciones,
        MC.id_monitoreador,
        M.nombre_monitoreador,

        -- total de plaga (suma de bichos)
        ISNULL((
          SELECT SUM(D.cantidad_bichos)
          FROM dbo.moni_detallemonitoreo D
          WHERE D.id_monitoreo = MC.id_monitoreo
        ), 0) AS total_bichos,

        CASE WHEN NULLIF(MC.cant_plantas,0) IS NULL THEN NULL
             ELSE CAST(ISNULL((
                    SELECT SUM(D2.cantidad_bichos)
                    FROM dbo.moni_detallemonitoreo D2
                    WHERE D2.id_monitoreo = MC.id_monitoreo
                  ),0) AS DECIMAL(18,4)) / NULLIF(MC.cant_plantas,0)
        END AS presion_bichos
      FROM dbo.moni_cabeceramonitoreo MC
      JOIN dbo.GEN_FUNDO    F ON MC.gen_fundo    = F.gen_fundo
      JOIN dbo.GEN_CAMPO    C ON MC.gen_campo    = C.gen_campo
      JOIN dbo.GEN_VARIEDAD V ON MC.gen_variedad = V.gen_variedad
      LEFT JOIN dbo.GEN_CUARTEL Q  ON MC.gen_cuartel = Q.gen_cuartel
      LEFT JOIN dbo.estado_fenologico EF ON EF.id_estadofenologico = MC.id_estadofenologico
      LEFT JOIN dbo.moni_monitoreadores M ON M.id_monitoreador = MC.id_monitoreador
      WHERE 1=1
    `;

    if (gen_fundo) { q += ' AND MC.gen_fundo = @f'; r.input('f', sql.Int, gen_fundo); }
    if (gen_campo) { q += ' AND MC.gen_campo = @c'; r.input('c', sql.Int, gen_campo); }
    const _var = gen_variedad || id_variedad;
    if (_var)   { q += ' AND MC.gen_variedad = @v'; r.input('v', sql.Int, _var); }
    if (fecha_inicio) { q += ' AND MC.fecha_monitoreo >= @fi'; r.input('fi', sql.Date, fecha_inicio); }
    if (fecha_fin)    { q += ' AND MC.fecha_monitoreo <= @ff'; r.input('ff', sql.Date, fecha_fin); }
    if (id_monitoreador) { q += ' AND MC.id_monitoreador = @idm'; r.input('idm', sql.Int, id_monitoreador); }

    q += ' ORDER BY MC.fecha_monitoreo DESC';

    const rows = (await r.query(q)).recordset;

    // ===== Crear Excel
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Sistema Monitoreo';
    wb.created = new Date();

    const ws = wb.addWorksheet('Historial', {
      properties: { defaultRowHeight: 18 }
    });

    // Encabezados
    ws.columns = [
      { header: 'ID',                 key: 'id',               width: 10 },
      { header: 'Fecha',              key: 'fecha',            width: 12 },
      { header: 'Fundo',              key: 'fundo',            width: 26 },
      { header: 'Productor',          key: 'campo',            width: 22 },
      { header: 'Variedad',           key: 'variedad',         width: 22 },
      { header: 'Cód. cuartel',       key: 'cuartel',          width: 14 },
      { header: 'SDP',                key: 'sdp',              width: 10 },
      { header: 'Monitoreador',       key: 'monitoreador',     width: 22 },
      { header: 'Cant. plantas',      key: 'plantas',          width: 14 },
      { header: 'Total plaga',        key: 'total',            width: 12 },
      { header: 'Presión (plaga/planta)',  key: 'presion',          width: 16 },
      { header: 'Estado fenológico',  key: 'fenologico',       width: 24 },
      { header: 'Observaciones',      key: 'obs',              width: 42 },
    ];

    // Estilo header
    ws.getRow(1).font = { bold: true };
    ws.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };

    // Filas
    const fmt = (d) => {
      try { if (!d) return ''; const t = new Date(d); return isNaN(t) ? String(d).slice(0,10) : t.toISOString().split('T')[0]; }
      catch { return String(d || ''); }
    };

    rows.forEach(r => {
      ws.addRow({
        id: r.id_monitoreo,
        fecha: fmt(r.fecha_monitoreo),
        fundo: r.nombre_fundo || '',
        campo: r.nombre_campo || '',
        variedad: r.nombre_variedad || '',
        cuartel: r.codigo_cuartel || '',
        sdp: (r.sdp != null && r.sdp !== '') ? r.sdp : '',
        monitoreador: r.nombre_monitoreador || '',
        plantas: r.cant_plantas != null ? r.cant_plantas : '',
        total: r.total_bichos != null ? Number(r.total_bichos) : '',
        presion: (r.presion_bichos == null ? '' : Number(r.presion_bichos).toFixed(2)),
        fenologico: r.nombre_estadofenologico || '',
        obs: r.observaciones || ''
      });
    });

    // Bordes suaves & alineación numérica
    ws.eachRow((row, idx) => {
      row.eachCell(cell => {
        cell.border = {
          top: {style:'thin', color:{argb:'FFDADADA'}},
          left:{style:'thin', color:{argb:'FFDADADA'}},
          bottom:{style:'thin', color:{argb:'FFDADADA'}},
          right:{style:'thin', color:{argb:'FFDADADA'}}
        };
      });
      if (idx > 1) { // datos
        row.getCell('plantas').alignment = { horizontal: 'right' };
        row.getCell('total').alignment   = { horizontal: 'right' };
        row.getCell('presion').alignment = { horizontal: 'right' };
      }
    });

    // Nombre de archivo
    const ts = new Date();
    const pad = n => String(n).padStart(2,'0');
    const fname = `historial_monitoreos_${ts.getFullYear()}${pad(ts.getMonth()+1)}${pad(ts.getDate())}_${pad(ts.getHours())}${pad(ts.getMinutes())}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (e) {
    console.error('❌ exportExcel:', e);
    res.status(500).send('Error generando Excel');
  }
});

/* =========================
 * Buscar por ID (form simple)
 * ========================= */
router.get('/buscar', ensureAuthenticated, (req, res) => {
  res.render('plagas/buscar', { monitoreo: null, buscado: false });
});
router.post('/buscar', ensureAuthenticated, async (req, res) => {
  try {
    const { id_monitoreo } = req.body;
    const pool = await poolPromise;
    const cab = (await pool.request()
      .input('id', sql.Int, id_monitoreo)
      .query('SELECT * FROM moni_cabeceramonitoreo WHERE id_monitoreo = @id')
    ).recordset[0];

    res.render('plagas/buscar', { monitoreo: cab || null, buscado: true });
  } catch (e) {
    console.error('❌ Buscar plaga:', e);
    res.status(500).send('Error interno');
  }
});

/* =========================
 * ADMIN
 * ========================= */
router.get('/admin', ensureAuthenticated, ensureAdmin, (req, res) => {
  res.render('plagas/control', { usuario: req.user || req.session?.usuario, monitoreo: null, datos: [], buscado: false });
});

router.post('/admin/buscar', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const { id_monitoreo } = req.body;
    const pool = await poolPromise;
    const cab = (await pool.request()
      .input('id', sql.Int, id_monitoreo)
      .query('SELECT * FROM moni_cabeceramonitoreo WHERE id_monitoreo = @id')
    ).recordset[0];
    const det = (await pool.request()
      .input('id', sql.Int, id_monitoreo)
      .query('SELECT * FROM moni_detallemonitoreo WHERE id_monitoreo = @id')
    ).recordset;

    res.render('plagas/control', {
      usuario: req.user || req.session?.usuario,
      monitoreo: cab || null,
      datos: det,
      buscado: true
    });
  } catch (e) {
    console.error('❌ Admin buscar:', e);
    res.status(500).send('Error interno');
  }
});

router.post('/admin/eliminar/:id', ensureAuthenticated, ensureAdmin, async (req, res) => {
  try {
    const pool = await poolPromise;
    await pool.request().input('id', sql.Int, req.params.id)
      .query('DELETE FROM moni_detallemonitoreo WHERE id_monitoreo = @id');
    await pool.request().input('id', sql.Int, req.params.id)
      .query('DELETE FROM moni_cabeceramonitoreo WHERE id_monitoreo = @id');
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
      .input('observaciones', sql.NVarChar(sql.MAX), observaciones || null)
      .query('UPDATE moni_cabeceramonitoreo SET observaciones = @observaciones WHERE id_monitoreo = @id');
    res.redirect(`/plagas/ver/${id}`);
  } catch (e) {
    console.error('❌ Actualizar:', e);
    res.status(500).send('Error actualizando');
  }
});

// Monitoreo listo (pantalla de confirmación)
router.get('/monitoreolisto', ensureAuthenticated, ensureMonitoreo, async (req, res) => {
  try {
    const id = parseInt(req.query.id, 10);
    const error = req.query.error === '1';

    let cab = null;
    if (!Number.isNaN(id)) {
      const pool = await poolPromise;
      const rs = await pool.request()
        .input('id', sql.Int, id)
        .query(`
          SELECT TOP 1
            MC.id_monitoreo,
            MC.fecha_monitoreo,
            MC.codigo_cuartel,
            MC.sdp,
            F.Nombre AS nombre_fundo,
            C.Nombre AS nombre_campo,
            V.Nombre AS nombre_variedad
          FROM moni_cabeceramonitoreo MC
          JOIN GEN_FUNDO    F ON F.gen_fundo    = MC.gen_fundo
          JOIN GEN_CAMPO    C ON C.gen_campo    = MC.gen_campo
          JOIN GEN_VARIEDAD V ON V.gen_variedad = MC.gen_variedad
          WHERE MC.id_monitoreo = @id
        `);
      cab = rs.recordset[0] || null;
    }

    return res.render('plagas/monitoreolisto', {
      id_monitoreo: Number.isNaN(id) ? null : id,
      cab,          // datos resumidos (opcional)
      error         // si viene ?error=1
    });
  } catch (e) {
    console.error('❌ GET /plagas/monitoreolisto:', e);
    return res.status(500).send('Error cargando confirmación');
  }
});
// =========================
// API JSON  (incluye monitoreador)
// =========================
// ✅ en routes/plagas.js (ruta /api/monitoreos)
router.get('/api/monitoreos', ensureAuthenticated, async (req, res) => {
  try {
    const { gen_fundo, gen_campo, gen_variedad, id_variedad, fecha_inicio, fecha_fin, id_monitoreador, sdp } = req.query; // 👈 añade id_monitoreador
    const pool = await poolPromise;
    const r = pool.request();

let q = `
  SELECT
    MC.id_monitoreo,
    MC.fecha_monitoreo AS fecha,
    MC.gen_fundo, MC.gen_campo, MC.gen_variedad, MC.gen_cuartel,
    F.Nombre AS nombre_fundo,
    C.Nombre AS nombre_campo,
    V.Nombre AS nombre_variedad,
    COALESCE(MC.codigo_cuartel, Q.CODIGO) AS codigo_cuartel,
    MC.sdp,
    MC.CSG AS csg, 
    MC.cant_plantas,
    MC.id_estadofenologico,
    EF.nom_estadofenologico AS nombre_estadofenologico,
    MC.observaciones,

    MC.id_monitoreador,
    M.nombre_monitoreador,

    -- ✅ SIN OUTER APPLY: subconsulta correlacionada
    ISNULL((
      SELECT SUM(D.cantidad_bichos)
      FROM dbo.moni_detallemonitoreo D
      WHERE D.id_monitoreo = MC.id_monitoreo
    ), 0) AS total_bichos,

    CASE WHEN NULLIF(MC.cant_plantas,0) IS NULL THEN NULL
         ELSE CAST(ISNULL((
                SELECT SUM(D2.cantidad_bichos)
                FROM dbo.moni_detallemonitoreo D2
                WHERE D2.id_monitoreo = MC.id_monitoreo
              ),0) AS DECIMAL(18,4)) / NULLIF(MC.cant_plantas,0)
    END AS presion_bichos,

    JSON_QUERY((
      SELECT
        D.id_datomonitoreo,
        D.id_estadomonitoreo,
        D.id_estadoposicion,
        D.cantidad_bichos
      FROM dbo.moni_detallemonitoreo D
      WHERE D.id_monitoreo = MC.id_monitoreo
      FOR JSON PATH
    )) AS detalles

  FROM dbo.moni_cabeceramonitoreo MC
  JOIN dbo.GEN_FUNDO    F ON MC.gen_fundo    = F.gen_fundo
  JOIN dbo.GEN_CAMPO    C ON MC.gen_campo    = C.gen_campo
  JOIN dbo.GEN_VARIEDAD V ON MC.gen_variedad = V.gen_variedad
  LEFT JOIN dbo.GEN_CUARTEL Q  ON MC.gen_cuartel = Q.gen_cuartel
  LEFT JOIN dbo.estado_fenologico EF ON EF.id_estadofenologico = MC.id_estadofenologico
  LEFT JOIN dbo.moni_monitoreadores M ON M.id_monitoreador = MC.id_monitoreador
  WHERE 1=1
`;

    if (gen_fundo)    { q += ' AND MC.gen_fundo    = @f';  r.input('f',  sql.Int, gen_fundo); }
    if (gen_campo)    { q += ' AND MC.gen_campo    = @c';  r.input('c',  sql.Int, gen_campo); }
    const _variedad = gen_variedad || id_variedad;
    if (_variedad) { q += ' AND MC.gen_variedad = @v'; r.input('v', sql.Int, _variedad); }
    if (fecha_inicio) { q += ' AND MC.fecha_monitoreo >= @fi'; r.input('fi', sql.Date, fecha_inicio); }
    if (fecha_fin)    { q += ' AND MC.fecha_monitoreo <= @ff'; r.input('ff', sql.Date, fecha_fin); }
    // ✅ NUEVO filtro por monitoreador
    if (id_monitoreador) { q += ' AND MC.id_monitoreador = @idm'; r.input('idm', sql.Int, Number(id_monitoreador)); }
    if (sdp != null && String(sdp).trim() !== '') {
      q += ' AND LTRIM(RTRIM(MC.sdp)) = LTRIM(RTRIM(@sdp))';
      r.input('sdp', sql.VarChar(50), String(sdp).trim());
    }

    q += ' ORDER BY MC.fecha_monitoreo DESC';

    const rows = (await r.query(q)).recordset.map(x => ({
      ...x,
      fecha: x.fecha ? new Date(x.fecha).toISOString().split('T')[0] : null,
      detalles: x.detalles ? JSON.parse(x.detalles) : []
    }));

    res.json(rows);
  } catch (e) {
    console.error('❌ API monitoreos:', e);
    res.status(500).json({ error: 'Error obteniendo datos' });
  }
});


/* =========================
 * Vista prototipo de datos monitoreo
 * ========================= */
router.get('/datosmonitoreo', ensureAuthenticated, ensureMonitoreo, async (req, res) => {
  try {
    const id = parseInt(req.query.id, 10);

    if (Number.isNaN(id)) {
      return res.render('plagas/datosmonitoreo', { cab: null, det: [], id: null });
    }

    const pool = await poolPromise;

    const cab = (await pool.request()
      .input('id', sql.Int, id)
      .query(`
        SELECT
          MC.id_monitoreo,
          MC.fecha_monitoreo,
          MC.gen_fundo, MC.gen_campo, MC.gen_variedad, MC.gen_cuartel,
          COALESCE(MC.codigo_cuartel, Q.CODIGO) AS codigo_cuartel,
          F.Nombre AS nombre_fundo,
          C.Nombre AS nombre_campo,
          V.Nombre AS nombre_variedad,
          MC.sdp,
          MC.cant_plantas,
          MC.id_usuario,
          MC.id_estadofenologico,
          MC.observaciones
        FROM moni_cabeceramonitoreo MC
        JOIN GEN_FUNDO    F ON MC.gen_fundo    = F.gen_fundo
        JOIN GEN_CAMPO    C ON MC.gen_campo    = C.gen_campo
        JOIN GEN_VARIEDAD V ON MC.gen_variedad = V.gen_variedad
        LEFT JOIN GEN_CUARTEL Q ON MC.gen_cuartel = Q.gen_cuartel
        WHERE MC.id_monitoreo = @id
      `)
    ).recordset[0];

    const det = (await pool.request()
      .input('id', sql.Int, id)
      .query(`
        SELECT id_datomonitoreo, id_monitoreo, id_estadomonitoreo, id_estadoposicion, cantidad_bichos
        FROM moni_detallemonitoreo
        WHERE id_monitoreo = @id
        ORDER BY id_datomonitoreo
      `)
    ).recordset;

    res.render('plagas/datosmonitoreo', { cab: cab || null, det, id });
  } catch (e) {
    console.error('❌ datosmonitoreo:', e);
    res.status(500).send('Error cargando datos de monitoreo');
  }
});

// POST clásico desde formulario (como calicatas)
router.post('/insert-detalle-form', ensureAuthenticated, ensureMonitoreo, async (req, res) => {
  try {
    const { id_monitoreo } = req.body;
    const items = req.body.items || {}; // { ovisacos:{bc:'',...}, ninfas:{...}, adultos:{...} }

    if (!id_monitoreo) return res.redirect('/plagas/registro');

    // Posiciones y estados que esperamos SIEMPRE (12 combinaciones)
    const POS_ALIAS = { bc: 'base corteza', bb: 'base brote', h: 'hoja', r: 'racimo' };
    const ESTADOS_KEYS = ['ovisacos', 'ninfas', 'adultos'];

    const toInt0 = (v) => {
      const n = parseInt(v, 10);
      return Number.isNaN(n) ? 0 : n;
    };

    // Construye SIEMPRE los 12 items (con 0 si no hay valor)
    const payload = [];
    for (const estado of ESTADOS_KEYS) {
      const grupo = items[estado] || {};
      for (const posKey of Object.keys(POS_ALIAS)) {
        const cantidad = toInt0(grupo[posKey]);
        payload.push({
          estado,                      // 'ovisacos' | 'ninfas' | 'adultos'
          posicion: POS_ALIAS[posKey], // 'base corteza' | 'base brote' | 'hoja' | 'racimo'
          cantidad                     // 0, 1, 2...
        });
      }
    }

    const pool = await poolPromise;
    const tx = new sql.Transaction(pool);
    await tx.begin();

    try {
      // Catálogos
      const estadosRs = await new sql.Request(tx).query(`
        SELECT id_estado, nombre_estado FROM dbo.MONI_ESTADOCHANCHITO
      `);
      const posicionesRs = await new sql.Request(tx).query(`
        SELECT id_posicion, nombre_posicion FROM dbo.MONI_ESTADOPOSICION
      `);

      const estadoMap = new Map(); // 'ovisaco'|'ninfa'|'adulto' -> id_estado
      estadosRs.recordset.forEach(r => {
        estadoMap.set(String(r.nombre_estado).trim().toLowerCase(), r.id_estado);
      });

      const posMap = new Map(); // 'base corteza'|'base brote'|'hoja'|'racimo' -> id_posicion
      posicionesRs.recordset.forEach(r => {
        posMap.set(String(r.nombre_posicion).trim().toLowerCase(), r.id_posicion);
      });

      const estadoNombre = (k) =>
        k === 'ovisacos' ? 'ovisaco' : k === 'ninfas' ? 'ninfa' : k === 'adultos' ? 'adulto' : k;

      // Limpia detalle previo
      await new sql.Request(tx)
        .input('id', sql.Int, Number(id_monitoreo))
        .query('DELETE FROM dbo.moni_detallemonitoreo WHERE id_monitoreo = @id');

      // Inserta las 12 filas
      for (const it of payload) {
        const id_estado   = estadoMap.get(estadoNombre(it.estado));
        const id_posicion = posMap.get(String(it.posicion).toLowerCase());
        if (!id_estado || !id_posicion) continue;

        await new sql.Request(tx)
          .input('id_monitoreo',       sql.Int, Number(id_monitoreo))
          .input('id_estadomonitoreo', sql.Int, Number(id_estado))
          .input('id_estadoposicion',  sql.Int, Number(id_posicion))
          .input('cantidad_bichos',    sql.Int, Number(it.cantidad)) // 0 permitido
          .query(`
            INSERT INTO dbo.moni_detallemonitoreo
              (id_monitoreo, id_estadomonitoreo, id_estadoposicion, cantidad_bichos)
            VALUES
              (@id_monitoreo, @id_estadomonitoreo, @id_estadoposicion, @cantidad_bichos)
          `);
      }

      await tx.commit();

      // ✅ Al terminar, redirige a "monitoreolisto" con el id
      return res.redirect(`/plagas/monitoreolisto?id=${encodeURIComponent(id_monitoreo)}`);
    } catch (err) {
      await tx.rollback();
      console.error('❌ insert-detalle-form TX error:', err);

      // ❗ También redirige a monitoreolisto, pero indicando error
      return res.redirect(`/plagas/monitoreolisto?id=${encodeURIComponent(id_monitoreo)}&error=1`);
    }
  } catch (e) {
    console.error('❌ insert-detalle-form:', e);
    return res.redirect('/plagas/registro');
  } 
});

module.exports = router;
