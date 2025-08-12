const calicatasModel = require('../models/calicatasModels');

// ==========================
// Funciones de obtención de datos
// ==========================

// Mostrar el formulario inicial con listas desplegables
async function showForm(req, res) {
  try {
    const fundos = await calicatasModel.getFundos();
    const variedades = await calicatasModel.getVariedades();
    const vigor = await calicatasModel.getVigor();
    const estadoFenologico = await calicatasModel.getEstadoFenologico();
    const metodos = await calicatasModel.getMetodos();

    res.render('form', { fundos, variedades, vigor, estadoFenologico, metodos });
  } catch (err) {
    console.error('Error cargando el formulario:', err);
    res.status(500).send('Error cargando el formulario');
  }
}

// Obtener todos los fundos (campos principales)
async function getFundos(req, res) {
  try {
    const fundos = await calicatasModel.getFundos();
    res.json(fundos);
  } catch (err) {
    console.error('Error obteniendo fundos:', err);
    res.status(500).send('Error obteniendo fundos');
  }
}

// Obtener sectores por ID de fundo
async function getSectores(req, res) {
  try {
    console.log('Solicitud para obtener sectores del fundo:', req.params.idFundo);
    const idFundo = req.params.idFundo;
    if (!idFundo) {
      return res.status(400).send('Fundo no proporcionado');
    }
    const sectores = await calicatasModel.getSectores(idFundo);
    res.json(sectores);
  } catch (err) {
    console.error('Error obteniendo sectores:', err);
    res.status(500).send('Error obteniendo sectores');
  }
}

// Obtener cuarteles por ID de sector
async function getCuarteles(req, res) {
  try {
    console.log('Solicitud para obtener cuarteles del sector:', req.params.idSector);
    const idSector = req.params.idSector;
    if (!idSector) {
      return res.status(400).send('Sector no proporcionado');
    }
    const cuarteles = await calicatasModel.getCuarteles(idSector);
    res.json(cuarteles);
  } catch (err) {
    console.error('Error obteniendo cuarteles:', err);
    res.status(500).send('Error obteniendo cuarteles');
  }
}

// Obtener todas las variedades de uva
async function getVariedades(req, res) {
  try {
    const variedades = await calicatasModel.getVariedades();
    res.json(variedades);
  } catch (err) {
    console.error('Error obteniendo variedades:', err);
    res.status(500).send('Error obteniendo variedades');
  }
}

// Obtener todos los valores de vigor de planta
async function getVigor(req, res) {
  try {
    const vigor = await calicatasModel.getVigor();
    res.json(vigor);
  } catch (err) {
    console.error('Error obteniendo el vigor de la planta:', err);
    res.status(500).send('Error obteniendo el vigor de la planta');
  }
}

// Obtener todos los estados fenológicos
async function getEstadoFenologico(req, res) {
  try {
    const estadoFenologico = await calicatasModel.getEstadoFenologico();
    res.json(estadoFenologico);
  } catch (err) {
    console.error('Error obteniendo el estado fenológico:', err);
    res.status(500).send('Error obteniendo el estado fenológico');
  }
}

// Obtener todos los métodos de calicata
async function getMetodos(req, res) {
  try {
    const metodos = await calicatasModel.getMetodos();
    res.json(metodos);
  } catch (err) {
    console.error('Error obteniendo los métodos:', err);
    res.status(500).send('Error obteniendo los métodos');
  }
}

// ==========================
// Funciones de inserción de datos
// ==========================

// Insertar una nueva calicata y mostrar formulario de detalles
async function insertCalicata(req, res) {
  try {
    console.log("📥 Datos del formulario recibidos:", req.body);
    const {
      fecha,
      campo,
      sector,
      cuartel,
      variedad,
      fecha_ultimo_riego,
      horas_riego,
      frecuencia_riego,
      vigor,
      ppmmhrs,
      estado_fenologico,
      metodo
    } = req.body;

    if (!req.user || !req.user.id) {
      throw new Error("Usuario no autenticado.");
    }
    const id_usuario = req.user.id;

    // Insertar la calicata en la base de datos
    const result = await calicatasModel.insertCalicata({
      fecha, campo, sector, cuartel, variedad,
      fecha_ultimo_riego, horas_riego, frecuencia_riego,
      vigor, ppmmhrs, estado_fenologico, metodo, id_usuario
    });

    if (!result || !result.recordset || result.recordset.length === 0) {
      throw new Error("No se pudo insertar la calicata o no se obtuvo el ID.");
    }

    // Obtener el ID de la calicata recién insertada
    const id_calicata = result.recordset[0].id_calicata;

    // Obtener datos de texto para mostrar en la vista de confirmación
    const campoData = await calicatasModel.getCampoById(campo);
    const sectorData = await calicatasModel.getSectorById(sector);
    const cuartelData = await calicatasModel.getCuartelById(cuartel);

    // Renderizar el formulario de ingreso de datos de la calicata (segunda parte)
    res.render('datoscalicata_form', {
      campo: campoData,
      sector: sectorData,
      cuartel: cuartelData,
      fecha,
      id_calicata
    });
  } catch (err) {
    console.error('❌ Error insertando calicata:', err);
    res.status(500).send('Error insertando calicata');
  }
}

// Insertar los datos detallados de la calicata en la base de datos
async function insertDatosCalicata(req, res) {
  try {
    console.log("📩 Datos recibidos en insertDatosCalicata:", JSON.stringify(req.body, null, 2));
    const { id_calicata, datos } = req.body;

    if (!id_calicata) {
      throw new Error("ID de calicata no proporcionado.");
    }

    // Verificar si ya existen datos para esta calicata (evitar duplicados)
    const registrosExistentes = await calicatasModel.countDatosCalicata(id_calicata);
    if (registrosExistentes > 0) {
      console.warn(`⚠️ Los datos para la calicata ${id_calicata} ya existen. No se insertarán nuevamente.`);
      return res.redirect(`/confirmacion/${id_calicata}`);
    }

    let datosAInsertar = [];
    // Mapas para almacenar IDs de lados y profundidades ya obtenidos (evita búsquedas repetidas)
    let idsLados = {};
    let idsProfundidades = {};

    // Recorrer cada profundidad y sus lados para preparar los datos a insertar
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
        // Convertir valores a número o 0 si están vacíos
        const humedad = parseFloat(datos[profundidad][lado].humedad) || 0;
        const ph = parseFloat(datos[profundidad][lado].ph) || 0;
        const conductividad_electrica = parseFloat(datos[profundidad][lado].conductividad_electrica) || 0;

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

    // Realizar inserción múltiple si hay datos recopilados
    if (datosAInsertar.length > 0) {
      await calicatasModel.insertMultipleDatosCalicata(datosAInsertar);
      console.log(`✅ ${datosAInsertar.length} registros insertados correctamente.`);
    } else {
      console.warn(`⚠️ No se insertaron datos para la calicata ${id_calicata}.`);
    }

    // Redirigir a la página de confirmación con el ID de calicata
    res.redirect(`/calicatas/confirmacion/${id_calicata}`);
  } catch (err) {
    console.error('❌ Error insertando datos de calicata:', err);
    res.status(500).send('Error insertando datos de calicata');
  }
}

// 📌 **EXPORTAMOS TODAS LAS FUNCIONES**
module.exports = {
  showForm,
  getFundos,
  getSectores,
  getCuarteles,
  getVariedades,
  getVigor,
  getEstadoFenologico,
  getMetodos,
  insertCalicata,
  insertDatosCalicata
};
