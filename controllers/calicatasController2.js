const calicatasModel = require('../models/calicatasModels');
const db = require('../db'); // Tu conexión a la base de datos

// Mostrar el formulario
exports.showForm = async (req, res) => {
  try {
    // Obtener los campos desde la base de datos
    const campos = await calicatasModel.getCampos();

    // Obtener las variedades desde la base de datos
    const variedades = await calicatasModel.getVariedades();

    // Obtener los valores de vigor desde la base de datos
    const vigor = await calicatasModel.getVigor();

    // Obtener los valores de estado fenológico desde la base de datos
    const estadoFenologico = await calicatasModel.getEstadoFenologico();

    // Obtener los métodos desde la base de datos
    const metodos = await calicatasModel.getMetodos();

    // Renderizar la vista 'form.ejs' con los datos obtenidos
    res.render('form', { campos, variedades, vigor, estadoFenologico, metodos });
  } catch (err) {
    console.error('Error cargando el formulario:', err);
    res.status(500).send('Error cargando el formulario');
  }
};

// Obtener todos los campos
exports.getCampos = async (req, res) => {
  try {
    const campos = await calicatasModel.getCampos(); // Obtener los campos desde el modelo
    res.json(campos); // Enviar los campos en formato JSON
  } catch (err) {
    console.error('Error fetching campos:', err);
    res.status(500).send('Error fetching campos');
  }
};

// Obtener sectores por id de campo

exports.getSectores = async (req, res) => {
  try {
    console.log('Solicitud para obtener sectores con idCampo:', req.params.idCampo);
    const idCampo = req.params.idCampo;
    if (!idCampo) {
      return res.status(400).send('Campo no proporcionado');
    }
    const sectores = await calicatasModel.getSectores(idCampo);
    res.json(sectores);
  } catch (error) {
    console.error('Error obteniendo sectores:', error);
    res.status(500).send('Error obteniendo sectores');
  }
};


// Controlador para obtener cuarteles por sector
exports.getCuarteles = async (req, res) => {
  try {
    const idSector = req.params.idSector;
    if (!idSector) {
      return res.status(400).send('Sector no proporcionado');
    }
    const cuarteles = await calicatasModel.getCuarteles(idSector); // Esta función debería estar en tu modelo
    res.json(cuarteles);
  } catch (error) {
    console.error('Error obteniendo cuarteles:', error);
    res.status(500).send('Error obteniendo cuarteles');
  }
};

// Obtener todas las variedades de uva
exports.getVariedades = async (req, res) => {
  try {
    const variedades = await calicatasModel.getVariedades(); // Obtener las variedades desde el modelo
    res.json(variedades); // Enviar las variedades en formato JSON
  } catch (err) {
    console.error('Error fetching variedades:', err);
    res.status(500).send('Error fetching variedades');
  }
};

exports.getVigor = async (req, res) => {
  try {
    const vigor = await calicatasModel.getVigor();
    res.json(vigor);
  } catch (err) {
    res.status(500).send('Error obteniendo el vigor de la planta');
  }
};

// Obtener estado fenológico
exports.getEstadoFenologico = async (req, res) => {
  try {
    const estadoFenologico = await calicatasModel.getEstadoFenologico();
    res.json(estadoFenologico);
  } catch (err) {
    res.status(500).send('Error obteniendo el estado fenológico');
  }
};

// Obtener métodos
exports.getMetodos = async (req, res) => {
  try {
    const metodos = await calicatasModel.getMetodos();
    res.json(metodos);
  } catch (err) {
    res.status(500).send('Error obteniendo los métodos');
  }
};

exports.insertCalicata = async (req, res) => {
  try {
    console.log("Datos del formulario recibidos:", req.body);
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

    // Insertar la calicata y obtener el ID generado
    const result = await calicatasModel.insertCalicata({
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
      metodo,
      id_usuario
    });

    // Validación: ¿result tiene datos?
    if (!result || !result.recordset || result.recordset.length === 0) {
      throw new Error("No se pudo insertar la calicata o no se obtuvo el ID.");
    }

    const id_calicata = result.recordset[0].id_calicata;

    // Obtener los nombres del campo, sector y cuartel basados en sus IDs
    const campoData = await calicatasModel.getCampoById(campo);
    const sectorData = await calicatasModel.getSectorById(sector);
    const cuartelData = await calicatasModel.getCuartelById(cuartel);

    res.render('datoscalicata_form', {
      campo: campoData,
      sector: sectorData,
      cuartel: cuartelData,
      fecha,
      id_calicata // Asegurarnos de pasar el id_calicata al siguiente formulario
    });
  } catch (err) {
    console.error('Error insertando calicata:', err);
    res.status(500).send('Error insertando calicata');
  }
};

/* 06022025
// Insertar los datos de calicata en la base de datos
exports.insertDatosCalicata = async (req, res) => {
    try {
        const { id_calicata, datos } = req.body;

        if (!id_calicata) {
            throw new Error("ID de calicata no proporcionado.");
        }

        for (let profundidad in datos) {
            for (let lado in datos[profundidad]) {
                const humedad = parseFloat(datos[profundidad][lado]['humedad']) || 0;
                const ph = parseFloat(datos[profundidad][lado]['ph']) || 0;
                const conductividad_electrica = parseFloat(datos[profundidad][lado]['conductividad_electrica']) || 0;

                const id_lado = await calicatasModel.getIdLadoByNombre(lado); // Obtener el ID del lado (OLR, PLT, LLR)
                const id_profundidad = await calicatasModel.getIdProfundidadByRango(profundidad); // Obtener el ID de la profundidad

                await calicatasModel.insertDatosCalicata({
                    id_calicata,
                    id_lado,
                    id_profundidad,
                    humedad,
                    ph,
                    conductividad_electrica
                });
            }
        }

        res.redirect('/form');
    } catch (err) {
        console.error('Error insertando datos de calicata:', err);
        res.status(500).send('Error insertando datos de calicata');
    }
};*/


