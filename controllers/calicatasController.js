// controllers/calicatasController.js
const calicatasModel = require('../models/calicatasModels');
const multer = require('multer');
const sfrModel = require('../models/sfrModels'); // si lo usas para insertar SFR
const calicataAlertasService = require('../services/calicataAlertasService');

// Multer (si subes imagen en el formulario)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

// =============================
// VISTA: Formulario de Calicatas
// =============================
async function showForm(req, res) {
  try {
    const [
      fundos,
      vigor,
      estadoFenologico,
      metodos,
      tiposuelo
    ] = await Promise.all([
      calicatasModel.getFundos(),
      calicatasModel.getVigor(),
      calicatasModel.getEstadoFenologico(),
      calicatasModel.getMetodos(),
      calicatasModel.getTipoSuelo()
    ]);

    // En el primer render los combos dependientes van vacíos
    res.render('form', {
      usuario: req.session?.usuario || req.user || null,
      fundos,
      vigor,
      estadoFenologico,
      metodos,
      tiposuelo,
      campos: [],
      variedades: [],
      cuarteles: []
    });
  } catch (err) {
    console.error('Error cargando el formulario:', err);
    res.status(500).send('Error cargando el formulario');
  }
}

// =============================
// JSON: Selects dependientes
// =============================

// 1) Fundos (si lo necesitas vía JSON; si no, puedes no usarlo)
async function getFundos(req, res) {
  try {
    const fundos = await calicatasModel.getFundos();
    res.json(fundos);
  } catch (err) {
    console.error('Error fetching fundos:', err);
    res.status(500).send('Error fetching fundos');
  }
}

// 2) Campos por Fundo
async function getCampos(req, res) {
  try {
    const idFundo = req.params.idFundo;
    if (!idFundo) return res.status(400).send('Fundo no proporcionado');

    const campos = await calicatasModel.getCampos(idFundo);
    res.json(campos);
  } catch (error) {
    console.error('Error obteniendo campos:', error);
    res.status(500).send('Error obteniendo campos');
  }
}

// 3) Variedades por Campo
async function getVariedadesPorCampo(req, res) {
  try {
    const idCampo = req.params.idCampo;
    if (!idCampo) return res.status(400).send('Campo no proporcionado');

    const variedades = await calicatasModel.getVariedadesPorCampo(idCampo);
    res.json(variedades);
  } catch (err) {
    console.error('Error obteniendo variedades:', err);
    res.status(500).send('Error obteniendo variedades');
  }
}

// 4) Cuarteles por Fundo + Campo + Variedad
async function getCuarteles(req, res) {
  try {
    const { idFundo, idCampo, idVariedad } = req.params;
    if (!idFundo || !idCampo || !idVariedad) {
      return res.status(400).send('Parámetros insuficientes (fundo, campo, variedad)');
    }

    const cuarteles = await calicatasModel.getCuarteles(idFundo, idCampo, idVariedad);
    res.json(cuarteles);
  } catch (error) {
    console.error('Error obteniendo cuarteles:', error);
    res.status(500).send('Error obteniendo cuarteles');
  }
}

// (Catálogos sueltos si los pides vía AJAX)
async function getVigor(req, res) {
  try {
    const vigor = await calicatasModel.getVigor();
    res.json(vigor);
  } catch (err) {
    res.status(500).send('Error obteniendo el vigor de la planta');
  }
}

async function getEstadoFenologico(req, res) {
  try {
    const estadoFenologico = await calicatasModel.getEstadoFenologico();
    res.json(estadoFenologico);
  } catch (err) {
    res.status(500).send('Error obteniendo el estado fenológico');
  }
}

async function getMetodos(req, res) {
  try {
    const metodos = await calicatasModel.getMetodos();
    res.json(metodos);
  } catch (err) {
    res.status(500).send('Error obteniendo los métodos');
  }
}

// =============================
// INSERT: Cabecera de Calicata
// =============================
async function insertCalicata(req, res) {
  try {
    console.log('📩 Datos del formulario recibidos:', req.body);

    const {
      fecha,
      fundo,
      campo,
      variedad,
      cuartel,                // código visible del cuartel (no id)
      fecha_ultimo_riego,
      horas_riego,
      frecuencia_riego,
      vigor,
      ppmmhrs,
      estado_fenologico,
      metodo,
      hilera,
      numplanta,
      tipo_linea_riego,
      observaciones,
      ph,
      conductividad_agua,
      phsfr,
      conductividad_sfr,
      sfr_medido,             // 'si' si marcado
      id_tiposuelo,
      nota_sistema_radicular
    } = req.body;

    const id_usuario =
      (req.user && req.user.id) ||
      (req.session?.usuario && req.session.usuario.id);

    if (!id_usuario) {
      throw new Error('⚠️ Usuario no autenticado.');
    }

    const sfrSi = sfr_medido === 'si';

    // Obtener ID real del cuartel desde código
    const cuartelData = await calicatasModel.getCuartelId({
      gen_fundo: fundo,
      gen_campo: campo,
      gen_variedad: variedad,
      codigo: cuartel,
    });

    if (!cuartelData || !cuartelData.id_cuartel) {
      throw new Error(`❌ No se encontró el cuartel con código "${cuartel}"`);
    }

    const imagen = req.file ? req.file.buffer : null;
    const id_cuartel = cuartelData.id_cuartel;

    const result = await calicatasModel.insertCalicata({
      fecha,
      gen_fundo: fundo,
      gen_campo: campo,
      gen_cuartel: id_cuartel,
      id_variedad: variedad,
      fecha_ultimo_riego,
      horas_riego,
      frecuencia_riego,
      id_vigor: vigor,
      ppmmhrs,
      id_estadofenologico: estado_fenologico,
      id_metodo: metodo,
      id_usuario,
      hilera,
      numplanta,
      tipo_linea_riego,
      observaciones,
      imagen,
      ph,
      conductividad_agua,
      sfr_medido: sfrSi ? 'si' : 'no',
      phsfr: sfrSi ? parseFloat(phsfr) || 0 : 0,
      conductividad_sfr: sfrSi ? parseFloat(conductividad_sfr) || 0 : 0,
      id_tiposuelo: parseInt(id_tiposuelo) || null,
      nota_sistema_radicular: parseFloat(nota_sistema_radicular) || null,
    });

    if (!result?.recordset?.length) {
      throw new Error('⚠️ No se pudo insertar la calicata.');
    }

    const id_calicata = result.recordset[0].id_calicata;
    console.log(`✅ Calicata insertada con éxito: ID ${id_calicata}`);

    // Guardado opcional en tabla SFR
    if (sfrSi) {
      try {
        await sfrModel.insertarSFR({
          fecha,
          ce_sfr: parseFloat(conductividad_sfr) || 0,
          ph_sfr: parseFloat(phsfr) || 0,
          conductividad_agua: parseFloat(conductividad_agua) || 0,
          ph_agua: parseFloat(ph) || 0,
          horas_riego: parseFloat(horas_riego) || 0,
          frecuencia_riego: parseFloat(frecuencia_riego) || 0,
          id_estadofenologico: parseInt(estado_fenologico) || null,
          observaciones: observaciones || '',
          gen_fundo: parseInt(fundo),
          gen_campo: parseInt(campo),
          gen_variedad: parseInt(variedad),
          gen_cuartel: parseInt(id_cuartel),
          id_usuario,
        });
        console.log('✅ SFR insertado correctamente en DatosSFR');
      } catch (sfrErr) {
        console.error('❌ Error al insertar datos SFR:', sfrErr);
      }
    }

    res.redirect(`/calicatas/datos/${id_calicata}`);
  } catch (err) {
    console.error('❌ Error insertando calicata:', err);
    res.status(500).send('Error insertando calicata');
  }
}

// =============================
// Reporte general (logo + filtros)
// =============================
async function showReporteGeneral(req, res) {
  try {
    const logoBase64 = await calicatasModel.getLogoBase64();
    const fundos = await calicatasModel.getFundos();

    res.render('reporte_general', {
      logoBase64,
      fundos,
    });
  } catch (err) {
    console.error('❌ Error al cargar el reporte general:', err);
    res.status(500).send('Error al cargar el reporte general');
  }
}

async function showPanelAlertas(req, res) {
  try {
    const filters = {
      fundo: req.query.fundo || '',
      campo: req.query.campo || '',
      variedad: req.query.variedad || '',
      fecha_inicio: req.query.fecha_inicio || '',
      fecha_fin: req.query.fecha_fin || '',
    };

    const buscar = req.query.buscar === '1';

    const [fundos, campos, variedades] = await Promise.all([
      calicatasModel.getFundos(),
      filters.fundo ? calicatasModel.getCampos(filters.fundo) : Promise.resolve([]),
      filters.campo ? calicatasModel.getVariedadesPorCampo(filters.campo) : Promise.resolve([]),
    ]);

    let alertas = [];

    if (buscar) {
      const rawRows = await calicatasModel.getPanelAlertasData(filters);
      alertas = calicataAlertasService.buildAlertPanel(rawRows);
    }

    res.render('panel_alertas', {
      usuario: req.session?.usuario || req.user || null,
      fundos,
      campos,
      variedades,
      filters,
      buscar,
      alertas,
      reglas: {
        deltaConductividad: calicataAlertasService.DELTA_CONDUCTIVIDAD_ALERTA,
        umbralNotaRadicular: calicataAlertasService.UMBRAL_NOTA_RADICULAR,
      },
    });
  } catch (err) {
    console.error('Error cargando panel de alertas:', err);
    res.status(500).send('Error cargando panel de alertas');
  }
}

// =============================
// INSERT: Detalle de Calicata
// =============================
async function insertDatosCalicata(req, res) {
  try {
    console.log('📩 Datos recibidos en insertDatosCalicata:', JSON.stringify(req.body, null, 2));

    const { id_calicata, datos } = req.body;
    if (!id_calicata) throw new Error('ID de calicata no proporcionado.');

    const registrosExistentes = await calicatasModel.countDatosCalicata(id_calicata);
    if (registrosExistentes > 0) {
      console.warn(`⚠️ Los datos para la calicata ${id_calicata} ya existen. No se insertarán nuevamente.`);
      return res.redirect(`/confirmacion/${id_calicata}`);
    }

    const datosAInsertar = [];
    const idsLados = {};
    const idsProfundidades = {};

    for (const profundidad in datos) {
      if (!(profundidad in idsProfundidades)) {
        idsProfundidades[profundidad] = await calicatasModel.getIdProfundidadByRango(profundidad);
        if (!idsProfundidades[profundidad]) {
          console.error(`❌ No se encontró ID para Profundidad (${profundidad})`);
          continue;
        }
      }

      for (const lado in datos[profundidad]) {
        if (!(lado in idsLados)) {
          idsLados[lado] = await calicatasModel.getIdLadoByNombre(lado);
          if (!idsLados[lado]) {
            console.error(`❌ No se encontró ID para Lado (${lado})`);
            continue;
          }
        }

        const humedad = parseFloat(datos[profundidad][lado]['humedad']) || 0;
        const ph = parseFloat(datos[profundidad][lado]['ph']) || 0;
        const conductividad_electrica =
          parseFloat(datos[profundidad][lado]['conductividad_electrica']) || 0;

        datosAInsertar.push({
          id_calicata,
          id_lado: idsLados[lado],
          id_profundidad: idsProfundidades[profundidad],
          humedad,
          ph,
          conductividad_electrica,
        });
      }
    }

    if (datosAInsertar.length > 0) {
      await calicatasModel.insertMultipleDatosCalicata(datosAInsertar);
      console.log(`✅ ${datosAInsertar.length} registros insertados correctamente.`);
    } else {
      console.warn(`⚠️ No se insertaron datos para la calicata ${id_calicata}.`);
    }

    res.redirect(`/calicatas/confirmacion/${id_calicata}`);
  } catch (err) {
    console.error('❌ Error insertando datos de calicata:', err);
    res.status(500).send('Error insertando datos de calicata');
  }
}

// =============================
// EXPORTS
// =============================
module.exports = {
  upload,                // si lo necesitas en la ruta POST (ej: upload.single('imagen'))
  showForm,

  // JSON para selects dependientes
  getFundos,
  getCampos,
  getVariedadesPorCampo,
  getCuarteles,

  // catálogos via JSON (opcionales)
  getVigor,
  getEstadoFenologico,
  getMetodos,

  // inserts
  insertCalicata,
  insertDatosCalicata,

  // reportes
  showReporteGeneral,
  showPanelAlertas,
};
