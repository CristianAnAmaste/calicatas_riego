// controllers/calicatasController.js
const calicatasModel = require('../models/calicatasModels');
const calicatasRepository = require('../repositories/calicatasRepository');
const { normalizeDatosEdicion } = require('../services/calicatasService');
const multer = require('multer');
const sfrModel = require('../models/sfrModels');
const { formatDateForInput } = require('../utils/dateUtils');
const {
  normalizeTreatments,
  validateTreatments,
  buildTreatmentPersistencePayload,
} = require('../utils/tratamientosUtils');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const ENABLE_TREATMENTS = false;
const TREATMENT_TYPE_OPTIONS = [
  { value: 'desplazador_sales', label: 'Desplazador de sales' },
  { value: 'detergente', label: 'Detergente' },
  { value: 'otro', label: 'Otro' },
];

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
      treatmentsFeatureEnabled: ENABLE_TREATMENTS,
      treatmentTypeOptions: TREATMENT_TYPE_OPTIONS,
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

async function getEstadosFenologicosFiltrados(req, res) {
  try {
    const { variedad, gen_especie } = req.query;
    let estadosFenologicos;

    if (variedad) {
      estadosFenologicos = await calicatasModel.obtenerEstadosFenologicosPorVariedad(variedad);
    } else if (gen_especie) {
      estadosFenologicos = await calicatasModel.obtenerEstadosFenologicosPorEspecie(gen_especie);
    } else {
      estadosFenologicos = await calicatasModel.obtenerTodosLosEstadosFenologicos();
    }

    res.json(estadosFenologicos);
  } catch (err) {
    console.error('Error obteniendo estados fenologicos filtrados:', err);

    try {
      const fallbackEstados = await calicatasModel.obtenerTodosLosEstadosFenologicos();
      return res.json(fallbackEstados);
    } catch (fallbackErr) {
      console.error('Error obteniendo fallback de estados fenologicos:', fallbackErr);
      return res.status(500).json({ error: 'Error obteniendo estados fenologicos.' });
    }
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
    const tratamientos = ENABLE_TREATMENTS ? normalizeTreatments(req.body) : [];
    const treatmentValidationErrors = ENABLE_TREATMENTS ? validateTreatments(tratamientos) : [];

    if (ENABLE_TREATMENTS && treatmentValidationErrors.length > 0) {
      return res.status(400).send(treatmentValidationErrors.join(' '));
    }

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

    // Punto de extensión para la futura trazabilidad formal de tratamientos.
    // Aquí se podrá persistir este payload en seguimiento_salinidad,
    // tratamiento_calicata y/o calicata_relacion sin volver a interpretar req.body.
    const tratamientosPendientes = ENABLE_TREATMENTS
      ? buildTreatmentPersistencePayload(id_calicata, tratamientos)
      : [];
    if (ENABLE_TREATMENTS && tratamientosPendientes.length > 0) {
      console.log(`Tratamientos preparados para futura persistencia: ${tratamientosPendientes.length}`);
    }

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

async function getVariedadesPorCampo(req, res) {
    try {
        const idCampo = req.params.idCampo;
        if (!idCampo) {
            return res.status(400).send('Campo no proporcionado');
        }

        const variedades = await calicatasModel.getVariedadesPorCampo(idCampo);
        res.json(variedades);
    } catch (error) {
        console.error('❌ Error obteniendo variedades:', error);
        res.status(500).send('Error obteniendo variedades');
    }
}

async function getCuarteles(req, res) {
    try {
      const { fundo, campo, variedad } = req.params;
      console.log(`🔍 Buscando cuarteles para Fundo ${fundo}, Campo ${campo}, Variedad ${variedad}`);

      if (!fundo || !campo || !variedad) {
        return res.status(400).send('Fundo, Campo y Variedad son requeridos');
      }

      const cuarteles = await calicatasModel.getCuarteles(fundo, campo, variedad);
      res.json(cuarteles);
    } catch (error) {
      console.error('❌ Error obteniendo cuarteles:', error);
      res.status(500).send('Error obteniendo cuarteles');
    }
}

async function showDatosCalicataForm(req, res) {
    try {
        const id_calicata = req.params.id_calicata;

        if (!id_calicata) {
            return res.status(400).send("ID de calicata no proporcionado.");
        }

        // 🔎 Obtener la información de la calicata desde la base de datos
        const calicata = await calicatasModel.getCalicataById(id_calicata);

        if (!calicata) {
            return res.status(404).send("No se encontró la calicata con el ID proporcionado.");
        }

        // 🔹 Formatear la fecha correctamente
        const fechaFormateada = formatDateForInput(calicata.fecha);

        // 🔹 Obtener los lados y profundidades de la BD
        const lados = await calicatasModel.getLados();
        const profundidades = await calicatasModel.getProfundidades();

        // Verificación en consola
        console.log(`✅ Renderizando datoscalicata_form con id_calicata=${id_calicata}`);

        // 📌 Renderizar la vista con los datos correctos
        res.render('datoscalicata_form', {
            id_calicata,
            fecha: fechaFormateada,
            campo: calicata.nombre_campo,  // ✅ Ahora usa el nombre correcto
            sector: calicata.nombre_fundo,  // ✅ Ahora usa el nombre correcto
            cuartel: calicata.nombre_cuartel,  // ✅ Ahora usa el código del cuartel
            lados,
            profundidades
        });

    } catch (err) {
        console.error('❌ Error cargando el formulario de datos de calicata:', err);
        res.status(500).send('Error cargando el formulario de datos de calicata.');
    }
}

function showConfirmacion(req, res) {
    const id_calicata = req.params.id_calicata;
    res.render('calicata_insertada', { id_calicata });
}

async function buscarCalicataControl(req, res) {
    const { id_calicata } = req.body;


    try {
        const calicata = await calicatasModel.getCalicataById(id_calicata);
        const datos = await calicatasModel.getDatosCalicataById(id_calicata); // si usas los datos

        if (!calicata) {
            return res.render('control_calicata', { calicata: null, datos: [], buscado: true });
        }

        res.render('control_calicata', { calicata, datos, buscado: true });
    } catch (error) {
        console.error('❌ Error buscando calicata:', error);
        res.status(500).send('Error interno');
    }
}

async function buscarCalicataPorId(req, res) {
    const { id_calicata } = req.params;
    try {
        const calicata = await calicatasModel.getCalicataById(id_calicata);
        const datos = await calicatasModel.getDatosCalicataById(id_calicata); // si los tienes
        if (!calicata) return res.status(404).send('Calicata no encontrada');
        res.render('control_calicata', { calicata, datos, buscado: true }); // Vista para mostrar y editar
    } catch (error) {
        console.error('❌ Error buscando calicata:', error);
        res.status(500).send('Error interno');
    }
}

function showControlCalicata(req, res) {
  res.render('control_calicata', {
    calicata: null,
    datos: [],
    usuario: req.user,
    buscado: false
  });
}

async function eliminarCalicata(req, res) {
    const { id_calicata } = req.params;
    try {
        await calicatasRepository.deleteCalicata(id_calicata);
        res.redirect('/calicatas/control');
    } catch (error) {
        console.error('❌ Error eliminando calicata:', error);
        res.status(500).send('Error eliminando calicata');
    }
}

async function showEditarCalicata(req, res) {
    const { id_calicata } = req.params;

    try {
      const calicata = await calicatasModel.getCalicataById(id_calicata);
      const datos = await calicatasModel.getDatosCalicataById(id_calicata);

      if (!calicata) {
        return res.status(404).send('Calicata no encontrada');
      }

      res.render('editar_calicata', { calicata, datos });
    } catch (error) {
      console.error('❌ Error cargando la vista de edición:', error);
      res.status(500).send('Error interno al cargar la calicata');
    }
}

async function showCalicata(req, res) {
  const { id_calicata } = req.params;

  try {
    const calicata = await calicatasModel.getCalicataById(id_calicata);
    const datos = await calicatasModel.getDatosCalicataById(id_calicata);
    const anterior = await calicatasModel.getPreviousCalicataByContext(id_calicata);

    if (!calicata) {
      return res.status(404).send('Calicata no encontrada');
    }

    const comparacionAnterior = anterior
      ? {
          anterior,
          diferencias: {
            conductividadAgua: calicata.conductividad_agua !== null && anterior.conductividad_agua !== null
              ? Number(calicata.conductividad_agua) - Number(anterior.conductividad_agua)
              : null,
            notaRadicular: calicata.nota_sistema_radicular !== null && anterior.nota_sistema_radicular !== null
              ? Number(calicata.nota_sistema_radicular) - Number(anterior.nota_sistema_radicular)
              : null,
          },
        }
      : null;

    res.render('ver_calicata', { calicata, datos, comparacionAnterior });
  } catch (error) {
    console.error('❌ Error cargando la vista de solo lectura:', error);
    res.status(500).send('Error interno');
  }
}

async function buscarCalicataMenu(req, res) {
    const { id_calicata } = req.body;

    try {
        const calicata = await calicatasModel.getCalicataById(id_calicata);
        const datos = await calicatasModel.getDatosCalicataById(id_calicata); // si lo necesitas

        if (!calicata) {
            return res.render('busca_calicata', { calicata: null, buscado: true });
        }

        res.render('busca_calicata', { calicata, buscado: true });
    } catch (error) {
        console.error('❌ Error buscando calicata desde menú:', error);
        res.status(500).send('Error interno');
    }
}

function showBuscarCalicata(req, res) {
    res.render('busca_calicata', { calicata: null, buscado: false });
}

async function actualizarCalicata(req, res) {
    const { id_calicata } = req.params;
    const { hilera, numplanta, observaciones, ph_agua, ce_agua, datos } = req.body;
    console.log("🔍 Body recibido:", req.body);

    try {
    const datosArray = normalizeDatosEdicion(datos);

    if (datosArray.length === 0) {
        return res.status(400).send('No se recibieron filas de medición válidas para actualizar.');
    }

    await calicatasRepository.updateCalicata(
      id_calicata,
      { hilera, numplanta, observaciones, ph_agua, ce_agua },
      datosArray
    );

    res.redirect(`/calicatas/buscar/${id_calicata}`);
} catch (error) {
    console.error('❌ Error actualizando calicata:', error);
    res.status(500).send('Error actualizando calicata');
}
}

module.exports = {
  upload,
  showForm,
  getFundos,
  getCampos,
  getVariedadesPorCampo,
  getCuarteles,
  getVigor,
  getEstadoFenologico,
  getEstadosFenologicosFiltrados,
  getMetodos,
  insertCalicata,
  insertDatosCalicata,
  showDatosCalicataForm,
  showConfirmacion,
  buscarCalicataControl,
  buscarCalicataPorId,
  showControlCalicata,
  eliminarCalicata,
  showEditarCalicata,
  showCalicata,
  buscarCalicataMenu,
  showBuscarCalicata,
  normalizeDatosEdicion,
  actualizarCalicata,
};
