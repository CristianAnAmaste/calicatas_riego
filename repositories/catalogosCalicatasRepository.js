const { sql, poolPromise } = require('../db');

async function getFundos() {
  try {
    console.log('🟢 Entrando a la función getFundos()');
    const pool = await poolPromise;
    const result = await pool.request().query(`
                SELECT Gen_Fundo AS id_fundo, Nombre AS nombre_fundo
                FROM GEN_FUNDO
                WHERE estado = 1
                AND ES_PACKING = 0
                AND ES_ROL_PRIVADO = 0
                AND Gen_Fundo NOT IN (2, 5, 17, 39)
                ORDER BY Nombre
                `);
    console.log('Fundos obtenidos:', result.recordset);            
    return result.recordset;
  } catch (err) {
    console.error('Error obteniendo campos:', err);
    throw err;
  }
}

async function getEspecies() {
  const pool = await poolPromise;
  const result = await pool.request().query(`
    SELECT
      Gen_especie AS gen_especie,
      Nombre AS nombre_especie
    FROM GEN_ESPECIE
    WHERE estado = 1
    ORDER BY Nombre
  `);
  return result.recordset;
}

async function getCampos(idFundo) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('idFundo', idFundo)
      .query(`
        SELECT Gen_Campo AS id_campo, Nombre AS nombre_campo 
        FROM GEN_CAMPO
        WHERE Gen_Fundo = @idFundo
        AND gen_campo <> 9
        AND estado = 1
        ORDER BY Nombre
      `);
    return result.recordset;
  } catch (err) {
    console.error('❌ Error obteniendo campos:', err);
    throw err;
  }
}

//obtener variedades por campo

async function getVariedadesPorCampo(idCampo) {
  try {
      const pool = await poolPromise;
      const result = await pool.request()
          .input('idCampo', sql.Int, idCampo)
          .query(`
              SELECT DISTINCT 
              GEN_VARIEDAD.GEN_VARIEDAD AS id_variedad, 
              GEN_VARIEDAD.NOMBRE AS nombre_variedad
              FROM GEN_VARIEDAD_CAMPO
              INNER JOIN GEN_VARIEDAD ON GEN_VARIEDAD.GEN_VARIEDAD = GEN_VARIEDAD_CAMPO.GEN_VARIEDAD
              WHERE GEN_VARIEDAD_CAMPO.GEN_CAMPO = @idCampo
              AND GEN_VARIEDAD.Es_fruta_comercial = 1
              AND GEN_VARIEDAD_CAMPO.estado = 1
              ORDER BY Nombre
               `);

      return result.recordset;
  } catch (err) {
      console.error('❌ Error obteniendo variedades por campo:', err);
      throw err;
                }
}


// Obtener cuarteles por idSector ------------ hay cuarteles que son genericos que tienen sobre 100 por eso la restriccion.
// se realiza cambio en el select para poder obtener id_cuartel para el sfr

async function getCuarteles(idFundo, idCampo, idVariedad) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('idFundo', idFundo)
      .input('idCampo', idCampo)
      .input('idVariedad', idVariedad)
      .query(`
        SELECT GEN_CUARTEL AS id_cuartel, CODIGO
        FROM GEN_CUARTEL
        WHERE 
          gen_fundo = @idFundo 
          AND gen_campo = @idCampo 
          AND gen_variedad = @idVariedad
          AND estado = 1 
          AND considerar_hectareaje = 1
          AND (
            TRY_CAST(CODIGO AS INT) IS NULL
            OR TRY_CAST(CODIGO AS INT) < 100
          )
        ORDER BY CODIGO
      `);
    return result.recordset;
  } catch (err) {
    console.error('❌ Error obteniendo cuarteles:', err);
    throw err;
  }
}
// Obtener los tipos de suelo

async function getTipoSuelo() {
  try {
    const pool = await poolPromise;                  
    const result = await pool.request()
      .query('SELECT id_tiposuelo, nomtiposuelo FROM TipoSuelo');
    return result.recordset;
  } catch (error) {
    console.error('❌ Error al obtener tipos de suelo:', error);
    throw error;
  }
}

// Obtener todos los valores de vigor

async function getVigor() {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query('SELECT id_vigor, nombre_vigor FROM vigor_planta');
    return result.recordset;
  } catch (err) {
    console.error('Error obteniendo vigor:', err);
    throw err;
  }
}

// Obtener todos los valores de estado fenológico

async function getEstadoFenologico() {
  try {
    return obtenerTodosLosEstadosFenologicos();
  } catch (err) {
    console.error('Error obteniendo estado fenológico:', err);
    throw err;
  }
}

// Obtener todos los métodos

async function obtenerTodosLosEstadosFenologicos() {
  const pool = await poolPromise;
  const result = await pool.request().query(`
    SELECT id_estadofenologico, nom_estadofenologico
    FROM estado_fenologico
    ORDER BY nom_estadofenologico
  `);
  return result.recordset;
}

async function obtenerEstadosFenologicosPorEspecie(genEspecie) {
  const especieId = Number.parseInt(genEspecie, 10);

  if (!Number.isInteger(especieId) || especieId <= 0) {
    return obtenerTodosLosEstadosFenologicos();
  }

  const pool = await poolPromise;
  const result = await pool.request()
    .input('gen_especie', sql.Int, especieId)
    .query(`
      SELECT
        ef.id_estadofenologico,
        ef.nom_estadofenologico,
        MIN(gfe.orden) AS orden
      FROM gen_especie_grupo_fenologico gegf
      INNER JOIN grupo_fenologico gf
        ON gf.id_grupo_fenologico = gegf.id_grupo_fenologico
        AND gf.estado = 1
      INNER JOIN grupo_fenologico_estado gfe
        ON gfe.id_grupo_fenologico = gf.id_grupo_fenologico
        AND gfe.estado = 1
      INNER JOIN estado_fenologico ef
        ON ef.id_estadofenologico = gfe.id_estadofenologico
      WHERE gegf.gen_especie = @gen_especie
        AND gegf.estado = 1
      GROUP BY ef.id_estadofenologico, ef.nom_estadofenologico
      ORDER BY
        CASE WHEN MIN(gfe.orden) IS NULL THEN 1 ELSE 0 END,
        MIN(gfe.orden),
        ef.nom_estadofenologico
    `);

  if (!result.recordset.length) {
    return obtenerTodosLosEstadosFenologicos();
  }

  return result.recordset.map(({ id_estadofenologico, nom_estadofenologico }) => ({
    id_estadofenologico,
    nom_estadofenologico,
  }));
}

async function obtenerEstadosFenologicosPorVariedad(idVariedad) {
  const variedadId = Number.parseInt(idVariedad, 10);

  if (!Number.isInteger(variedadId) || variedadId <= 0) {
    return obtenerTodosLosEstadosFenologicos();
  }

  const pool = await poolPromise;
  const especieResult = await pool.request()
    .input('id_variedad', sql.Int, variedadId)
    .query(`
      SELECT TOP 1 gen_especie
      FROM GEN_VARIEDAD
      WHERE gen_variedad = @id_variedad
    `);

  const genEspecie = especieResult.recordset[0]?.gen_especie;

  if (!genEspecie) {
    return obtenerTodosLosEstadosFenologicos();
  }

  return obtenerEstadosFenologicosPorEspecie(genEspecie);
}

async function getMetodos() {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query('SELECT id_metodo, nombre_metodo FROM metodo');
    return result.recordset;
  } catch (err) {
    console.error('Error obteniendo métodos:', err);
    throw err;
  }
}

// Obtener los detalles de un fundo por ID

async function getFundoById(idFundo) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('idFundo', idFundo)
      .query('SELECT GEN_FUNDO, NOMBRE FROM GEN_FUNDO WHERE GEN_FUNDO = @idFundo');
    return result.recordset[0];
  } catch (err) {
    console.error('Error obteniendo el fundo por ID:', err);
    throw err;
  }
}

// Obtener los detalles de un sector por ID

async function getCampoById(idCampo) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('idCampo', idCampo)
      .query('SELECT GEN_CAMPO, NOMBRE FROM GEN_CAMPO WHERE GEN_CAMPO = @idCampo');
    return result.recordset[0];
  } catch (err) {
    console.error('Error obteniendo el campo por ID:', err);
    throw err;
  }
}

// Obtener los detalles de un cuartel por ID

async function getCuartelById(idCuartel) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('idCuartel', idCuartel)
      .query('SELECT GEN_CUARTEL, CODIGO FROM GEN_CUARTEL WHERE GEN_CUARTEL = @idCuartel');
    return result.recordset[0];
  } catch (err) {
    console.error('Error obteniendo el cuartel por ID:', err);
    throw err;
  }
}

// OBTENER EL LOGO PARA LOS PDF

async function getIdLadoByNombre(nombreLado) {
  try {
      console.log(`🔍 Buscando ID para Lado: ${nombreLado}`);
      const pool = await poolPromise;
      const result = await pool.request()
          .input('nombreLado', sql.NVarChar, nombreLado)
          .query('SELECT id_lado FROM LadoPlanta WHERE nombre_lado = @nombreLado');

      if (result.recordset.length > 0) {
          console.log(`✅ ID encontrado para Lado ${nombreLado}: ${result.recordset[0].id_lado}`);
          return result.recordset[0].id_lado;
      } else {
          console.log(`❌ No se encontró ID para Lado ${nombreLado}`);
          return null;
      }
  } catch (err) {
      console.error('❌ Error obteniendo ID de lado:', err);
      throw err;
  }
}

//sacar el id del cuartel

async function getCuartelId({ gen_fundo, gen_campo, gen_variedad, codigo }) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('gen_fundo', sql.Int, gen_fundo)
      .input('gen_campo', sql.Int, gen_campo)
      .input('gen_variedad', sql.Int, gen_variedad)
      .input('codigo', sql.NVarChar(10), codigo)  //  Código es el nombre del cuartel
      .query(`
        SELECT GEN_CUARTEL AS id_cuartel
        FROM GEN_CUARTEL
        WHERE gen_fundo = @gen_fundo
          AND gen_campo = @gen_campo
          AND gen_variedad = @gen_variedad
          AND CODIGO = @codigo
      `);

    return result.recordset.length > 0 ? result.recordset[0] : null;
  } catch (err) {
    console.error('❌ Error obteniendo el ID del cuartel:', err);
    throw err;
  }
}

async function getLados() {
  try {
    console.log(`🔍 Obteniendo todos los lados de la tabla LadoPlanta`);
    const pool = await poolPromise;
    const result = await pool.request().query('SELECT id_lado, nombre_lado FROM LadoPlanta');
    
    console.log(`✅ Lados obtenidos:`, result.recordset);
    return result.recordset;
  } catch (err) {
    console.error('❌ Error obteniendo lados:', err);
    throw err;
  }
}

async function getProfundidades() {
  try {
    console.log(`🔍 Obteniendo todas las profundidades de la tabla Profundidad`);
    const pool = await poolPromise;
    const result = await pool.request().query('SELECT id_profundidad, rango_profundidad FROM Profundidad');

    console.log(`✅ Profundidades obtenidas:`, result.recordset);
    return result.recordset;
  } catch (err) {
    console.error('❌ Error obteniendo profundidades:', err);
    throw err;
  }
}

async function getNombreCampoById(idCampo) {
    const pool = await poolPromise;
    const result = await pool.request()
        .input('idCampo', sql.Int, idCampo)
        .query('SELECT gen_campo AS nombre_campo FROM GEN_CAMPO WHERE gen_campo = @idCampo');
    return result.recordset.length > 0 ? result.recordset[0].nombre_campo : "Campo desconocido";
}

async function getNombreFundoById(idFundo) {
    const pool = await poolPromise;
    const result = await pool.request()
        .input('idFundo', sql.Int, idFundo)
        .query('SELECT gen_fundo AS nombre_fundo FROM GEN_FUNDO WHERE gen_fundo = @idFundo');
    return result.recordset.length > 0 ? result.recordset[0].nombre_fundo : "Fundo desconocido";
}

async function getNombreCuartelById(idCuartel) {
    const pool = await poolPromise;
    const result = await pool.request()
        .input('idCuartel', sql.Int, idCuartel)
        .query('SELECT gen_cuartel AS nombre_cuartel FROM GEN_CUARTEL WHERE gen_cuartel = @idCuartel');
    return result.recordset.length > 0 ? result.recordset[0].nombre_cuartel : "Cuartel desconocido";
}


// 🔹 Obtener el ID de la profundidad (00-20, 20-40, etc.)

async function getIdProfundidadByRango(rangoProfundidad) {
  try {
      console.log(`🔍 Buscando ID para Profundidad: ${rangoProfundidad}`);
      const pool = await poolPromise;
      const result = await pool.request()
          .input('rangoProfundidad', sql.NVarChar, rangoProfundidad)
          .query('SELECT id_profundidad FROM Profundidad WHERE rango_profundidad = @rangoProfundidad');

      if (result.recordset.length > 0) {
          console.log(`✅ ID encontrado para Profundidad ${rangoProfundidad}: ${result.recordset[0].id_profundidad}`);
          return result.recordset[0].id_profundidad;
      } else {
          console.log(`❌ No se encontró ID para Profundidad ${rangoProfundidad}`);
          return null;
      }
  } catch (err) {
      console.error('❌ Error obteniendo ID de profundidad:', err);
      throw err;
  }
}

module.exports = {
  getFundos,
  getEspecies,
  getCampos,
  getVariedadesPorCampo,
  getCuarteles,
  getTipoSuelo,
  getVigor,
  getEstadoFenologico,
  obtenerTodosLosEstadosFenologicos,
  obtenerEstadosFenologicosPorEspecie,
  obtenerEstadosFenologicosPorVariedad,
  getMetodos,
  getFundoById,
  getCampoById,
  getCuartelById,
  getIdLadoByNombre,
  getCuartelId,
  getLados,
  getProfundidades,
  getNombreCampoById,
  getNombreFundoById,
  getNombreCuartelById,
  getIdProfundidadByRango
};
