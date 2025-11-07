const calicatasModel = require('../models/calicatasModels');
const db = require('../db'); // Tu conexión a la base de datos
const multer = require('multer');
const sfrModel = require('../models/sfrModels'); // Ajusta la ruta si es diferente


// Mostrar el formulario
async function showForm(req, res) {
  try {
    const campos = await calicatasModel.getCampos();
    const variedades = await calicatasModel.getVariedades();
    const vigor = await calicatasModel.getVigor();
    const estadoFenologico = await calicatasModel.getEstadoFenologico();
    const metodos = await calicatasModel.getMetodos();
    const tiposuelo = await calicatasModel.getTipoSuelo();

    res.render('form', { campos, variedades, vigor, estadoFenologico, metodos, tiposuelo });
  } catch (err) {
    console.error('Error cargando el formulario:', err);
    res.status(500).send('Error cargando el formulario');
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 } // Limitar a 5 MB
});

// Obtener todos los campos
async function getFundos(req, res) {
  try {
    console.log('🟢 Entrando en getFundos() en el controlador');
    const fundos = await calicatasModel.getFundos();
    console.log('✅ Fundos obtenidos:', fundos);  // DEBUG
    res.json(fundos);
  } catch (err) {
    console.error('Error fetching fundos:', err);
    res.status(500).send('Error fetching fundos');
  }
}

// Obtener sectores por id de campo
async function getCampos(req, res) {
  try {
    console.log('Solicitud para obtener campos con idFundo:', req.params.idFundo);
    const idFundo = req.params.idFundo;
    if (!idFundo) {
      return res.status(400).send('Fundo no proporcionado');
    }
    const campos = await calicatasModel.getCampos(idFundo);
    res.json(campos);
  } catch (error) {
    console.error('Error obteniendo campos:', error);
    res.status(500).send('Error obteniendo campos');
  }
}

// Obtener cuarteles por sector
async function getCuarteles(req, res) {
  try {
    const idSector = req.params.idSector;
    if (!idSector) {
      return res.status(400).send('Sector no proporcionado');
    }
    const cuarteles = await calicatasModel.getCuarteles(idSector);
    res.json(cuarteles);
  } catch (error) {
    console.error('Error obteniendo cuarteles:', error);
    res.status(500).send('Error obteniendo cuarteles');
  }
}

// Obtener todas las variedades de uva
async function getVariedades(req, res) {
  try {
    const variedades = await calicatasModel.getVariedades();
    res.json(variedades);
  } catch (err) {
    console.error('Error fetching variedades:', err);
    res.status(500).send('Error fetching variedades');
  }
}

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


// Insertar una nueva calicata
async function insertCalicata(req, res) {
  try {
    console.log("📩 Datos del formulario recibidos:", req.body);

    const {
      fecha,
      fundo,
      campo,
      variedad,
      cuartel,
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
      sfr_medido, // checkbox: solo llega si se marcó
      id_tiposuelo, //nuevo para el suelo
      nota_sistema_radicular
    } = req.body;

    if (!req.user || !req.user.id) {
      throw new Error("⚠️ Usuario no autenticado.");
    }

    const id_usuario = req.user.id;
    const sfrSi = sfr_medido === 'si';

    const cuartelData = await calicatasModel.getCuartelId({
      gen_fundo: fundo,
      gen_campo: campo,
      gen_variedad: variedad,
      codigo: cuartel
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
      id_tiposuelo: parseInt(id_tiposuelo) || null, // se agrega a insertar calicata
      nota_sistema_radicular: parseFloat(nota_sistema_radicular) || null //nota sistema radicular
    });

    if (!result?.recordset?.length) {
      throw new Error("⚠️ No se pudo insertar la calicata.");
    }

    const id_calicata = result.recordset[0].id_calicata;
    console.log(`✅ Calicata insertada con éxito: ID ${id_calicata}`);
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
          gen_cuartel: parseInt(id_cuartel), // ya tienes el ID real aquí
          id_usuario
        });
        console.log("✅ SFR insertado correctamente en DatosSFR");
      } catch (sfrErr) {
        console.error("❌ Error al insertar datos SFR:", sfrErr);
        // Si quieres que el proceso continúe aunque falle, no lances error
      }
    }
    


    res.redirect(`/calicatas/datos/${id_calicata}`);
  } catch (err) {
    console.error('❌ Error insertando calicata:', err);
    res.status(500).send('Error insertando calicata');
  }
}

// INSERTAR EL LOGO DE LA EMPRESA

async function showReporteGeneral(req, res) {
  try {
    const logoBase64 = await calicatasModel.getLogoBase64();

    // Carga tus datos habituales para el filtro
    const fundos = await calicatasModel.getFundos(); // o tu lógica

    res.render('reporte_general', {
      logoBase64,
      fundos
    });
  } catch (err) {
    console.error('❌ Error al cargar el reporte general:', err);
    res.status(500).send('Error al cargar el reporte general');
  }
}


// Insertar los datos de calicata en la base de datos
async function insertDatosCalicata(req, res) {
  try {
    console.log("📩 Datos recibidos en insertDatosCalicata:", JSON.stringify(req.body, null, 2));

    const { id_calicata, datos } = req.body;

    if (!id_calicata) {
      throw new Error("ID de calicata no proporcionado.");
    }

    // Verificar si ya existen datos en la tabla DatosCalicata para este id_calicata
    const registrosExistentes = await calicatasModel.countDatosCalicata(id_calicata);

    if (registrosExistentes > 0) {
      console.warn(`⚠️ Los datos para la calicata ${id_calicata} ya existen. No se insertarán nuevamente.`);
      return res.redirect(`/confirmacion/${id_calicata}`);
    }

    let datosAInsertar = [];

    // Obtener todos los IDs de lado y profundidad antes de iterar
    let idsLados = {};
    let idsProfundidades = {};

    for (let profundidad in datos) {
      if (!(profundidad in idsProfundidades)) {
        idsProfundidades[profundidad] = await calicatasModel.getIdProfundidadByRango(profundidad);
        if (!idsProfundidades[profundidad]) {
          console.error(`❌ No se encontró ID para Profundidad (${profundidad})`);
          continue;
        }
      }

      for (let lado in datos[profundidad]) {
        if (!(lado in idsLados)) {
          idsLados[lado] = await calicatasModel.getIdLadoByNombre(lado);
          if (!idsLados[lado]) {
            console.error(`❌ No se encontró ID para Lado (${lado})`);
            continue;
          }
        }

        const humedad = parseFloat(datos[profundidad][lado]['humedad']) || 0;
        const ph = parseFloat(datos[profundidad][lado]['ph']) || 0;
        const conductividad_electrica = parseFloat(datos[profundidad][lado]['conductividad_electrica']) || 0;

        datosAInsertar.push({
          id_calicata,
          id_lado: idsLados[lado],
          id_profundidad: idsProfundidades[profundidad],
          humedad,
          ph,
          conductividad_electrica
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

// **EXPORTAMOS TODAS LAS FUNCIONES**
module.exports = {
  showForm,
  getFundos,//get fundos
  getCampos,//get campos
  getCuarteles,
  getVariedades,
  getVigor,
  getEstadoFenologico,
  getMetodos,
  insertCalicata,
  showReporteGeneral,
  insertDatosCalicata
};
