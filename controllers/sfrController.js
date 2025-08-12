const { sql, poolPromise } = require('../db');
const sfrModel = require('../models/sfrModels');
const calicatasModel = require('../models/calicatasModels');

// 👉 Carga de datos jerárquicos
const cargarCampos = async (req, res) => {
  try {
    const idFundo = parseInt(req.params.idFundo);
    const campos = await calicatasModel.getCampos(idFundo);
    res.json(campos);
  } catch (error) {
    console.error('Error al cargar campos:', error);
    res.status(500).send('Error interno del servidor');
  }
};

const cargarVariedades = async (req, res) => {
  try {
    const idCampo = parseInt(req.params.idCampo);
    const variedades = await calicatasModel.getVariedadesPorCampo(idCampo);
    res.json(variedades);
  } catch (error) {
    console.error('Error al cargar variedades:', error);
    res.status(500).send('Error interno del servidor');
  }
};

const cargarCuarteles = async (req, res) => {
  try {
    const { idFundo, idCampo, idVariedad } = req.params;
    const cuarteles = await calicatasModel.getCuarteles(idFundo, idCampo, idVariedad);
    res.json(cuarteles);
  } catch (error) {
    console.error('Error al cargar cuarteles:', error);
    res.status(500).send('Error interno del servidor');
  }
};


// 👉 Guardar datos del formulario SFR
const guardarSFR = async (req, res) => {
    try {
      const {
        fecha,
        ce_sfr,
        ph_sfr,
        conductividad_agua,
        ph_agua,
        horas_riego,
        frecuencia_riego,
        id_estadofenologico,
        observaciones,
        gen_fundo,
        gen_campo,
        gen_variedad,
        gen_cuartel
      } = req.body;
  
      if (!req.user || !req.user.id) {
        throw new Error("⚠️ Usuario no autenticado.");
      }
  
      const id_usuario = req.user.id;
  
      // ✅ Usamos la función que devuelve el ID
      const id_sfr = await sfrModel.insertarSFR({
        fecha,
        ce_sfr,
        ph_sfr,
        conductividad_agua,
        ph_agua,
        horas_riego,
        frecuencia_riego,
        id_estadofenologico,
        observaciones: observaciones || '',
        gen_fundo,
        gen_campo,
        gen_variedad,
        gen_cuartel: parseInt(gen_cuartel),
        id_usuario
      });
  
      // En lugar de redirigir, renderizamos con el ID
      res.render('sfr_insertado', { id_sfr });
  
    } catch (error) {
      console.error('❌ Error al guardar datos SFR:', error);
      res.status(500).send('Error al guardar los datos');
    }
  };
  
  
  

module.exports = {
  cargarCampos,
  cargarVariedades,
  cargarCuarteles,
  guardarSFR
};


