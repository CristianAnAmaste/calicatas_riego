const { sql, poolPromise } = require('../db');


// Obtener todos los campos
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
    const pool = await poolPromise;
    const result = await pool.request().query('SELECT id_estadofenologico, nom_estadofenologico FROM estado_fenologico');
    return result.recordset;
  } catch (err) {
    console.error('Error obteniendo estado fenológico:', err);
    throw err;
  }
}

// Obtener todos los métodos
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
async function getLogoBase64() {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .query("SELECT TOP 1 logo FROM ParametrosSistema WHERE id = 1");

    if (!result.recordset[0]?.logo) return null;

    const buffer = result.recordset[0].logo;
    return `data:image/png;base64,${buffer.toString('base64')}`;
  } catch (err) {
    console.error('❌ Error al obtener el logo:', err);
    return null;
  }
}



async function insertMultipleDatosCalicata(datosAInsertar) {
  try {
    const pool = await poolPromise;
    const transaction = pool.transaction();
    await transaction.begin();

    const request = transaction.request();

    datosAInsertar.forEach((dato, index) => {
      request.input(`id_calicata_${index}`, dato.id_calicata);
      request.input(`id_lado_${index}`, dato.id_lado);
      request.input(`id_profundidad_${index}`, dato.id_profundidad);
      request.input(`humedad_${index}`, dato.humedad);
      request.input(`ph_${index}`, dato.ph);
      request.input(`conductividad_${index}`, dato.conductividad_electrica);
    });

    let values = datosAInsertar.map((_, index) => 
      `(@id_calicata_${index}, @id_lado_${index}, @id_profundidad_${index}, @humedad_${index}, @ph_${index}, @conductividad_${index})`
    ).join(',');

    await request.query(`
      INSERT INTO DatosCalicata (id_calicata, id_lado, id_profundidad, humedad, ph, conductividad_electrica) 
      VALUES ${values}
    `);

    await transaction.commit();
  } catch (err) {
    console.error("❌ Error en la inserción de datos de calicata:", err);
    throw err;
  }
}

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

async function getCalicataById(id_calicata) {
  try {
      const pool = await poolPromise;
      const result = await pool.request()
          .input('id_calicata', sql.Int, id_calicata)
          .query(`
              SELECT 
                  c.fecha,
                  f.Nombre AS nombre_fundo,  -- Cambiado a Nombre desde GEN_FUNDO
                  ca.Nombre AS nombre_campo, -- Cambiado a Nombre desde GEN_CAMPO
                  cu.Codigo AS nombre_cuartel -- Cambiado a Codigo desde GEN_CUARTEL
              FROM Calicatas_Nueva c
              INNER JOIN GEN_FUNDO f ON c.gen_fundo = f.gen_fundo
              INNER JOIN GEN_CAMPO ca ON c.gen_campo = ca.gen_campo
              INNER JOIN GEN_CUARTEL cu ON c.gen_cuartel = cu.gen_cuartel
              WHERE c.id_calicata = @id_calicata
          `);

      return result.recordset.length > 0 ? result.recordset[0] : null;
  } catch (err) {
      console.error('❌ Error obteniendo la calicata:', err);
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


// Insertar una nueva calicata
async function insertCalicata(calicataData) {
  try {
    const pool = await poolPromise;
    const {
      gen_fundo,
      gen_campo,
      gen_cuartel,
      fecha,
      id_variedad,
      fecha_ultimo_riego,
      horas_riego,
      frecuencia_riego,
      id_vigor,
      ppmmhrs,
      id_estadofenologico,
      id_metodo,
      id_usuario,
      hilera,
      numplanta,
      tipo_linea_riego,
      observaciones,
      imagen,
      ph,
      conductividad_agua,
      sfr_medido,
      phsfr,
      conductividad_sfr,
      id_tiposuelo,
      nota_sistema_radicular
    } = calicataData;

    const result = await pool.request()
      .input('gen_fundo', sql.SmallInt, gen_fundo)
      .input('gen_campo', sql.SmallInt, gen_campo)
      .input('gen_cuartel', sql.Int, gen_cuartel)
      .input('fecha', sql.Date, fecha)
      .input('id_variedad', sql.Int, id_variedad)
      .input('fecha_ultimo_riego', sql.Date, fecha_ultimo_riego)
      .input('horas_riego', sql.Numeric(5, 2), horas_riego)
      .input('frecuencia_riego', sql.Int, frecuencia_riego)
      .input('id_vigor', sql.Int, id_vigor)
      .input('ppmmhrs', sql.Numeric(8, 2), ppmmhrs)
      .input('id_estadofenologico', sql.Int, id_estadofenologico)
      .input('id_metodo', sql.Int, id_metodo)
      .input('id_usuario', sql.Int, id_usuario)
      .input('hilera', sql.SmallInt, hilera)
      .input('numplanta', sql.SmallInt, numplanta)
      .input('tipo_linea_riego', sql.VarChar(10), tipo_linea_riego)
      .input('observaciones', sql.NVarChar(140), observaciones || 'No hay info')
      .input('imagen', sql.VarBinary(sql.MAX), imagen)
      .input('ph', sql.Decimal(5, 2), ph || null)
      .input('conductividad_agua', sql.Decimal(5, 2), conductividad_agua || null)
      .input('sfr_medido', sql.VarChar(2), sfr_medido)
      .input('phsfr', sql.Decimal(5, 2), phsfr)
      .input('conductividad_sfr', sql.Decimal(5, 2), conductividad_sfr)
      .input('id_tiposuelo', sql.Int, id_tiposuelo)
      .input('nota_sistema_radicular', sql.Decimal(3, 1), nota_sistema_radicular) // agregado nota sistema
      .query(`
        INSERT INTO Calicatas_Nueva (
          gen_fundo,
          gen_campo,
          gen_cuartel,
          fecha,
          id_variedad,
          fecha_ultimo_riego,
          horas_riego,
          frecuencia_riego,
          id_vigor,
          ppmmhrs,
          id_estadofenologico,
          id_metodo,
          id_usuario,
          hilera,
          numplanta,
          tipo_linea_riego,
          observaciones,
          imagen,
          ph,
          conductividad_agua,
          sfr_medido,
          phsfr,
          conductividad_sfr,
          id_tiposuelo,
          nota_sistema_radicular 
        )
        OUTPUT INSERTED.id_calicata
        VALUES (
          @gen_fundo,
          @gen_campo,
          @gen_cuartel,
          @fecha,
          @id_variedad,
          @fecha_ultimo_riego,
          @horas_riego,
          @frecuencia_riego,
          @id_vigor,
          @ppmmhrs,
          @id_estadofenologico,
          @id_metodo,
          @id_usuario,
          @hilera,
          @numplanta,
          @tipo_linea_riego,
          @observaciones,
          @imagen,
          @ph,
          @conductividad_agua,
          @sfr_medido,
          @phsfr,
          @conductividad_sfr,
          @id_tiposuelo,
          @nota_sistema_radicular 
        )
      `);

    return result;
  } catch (err) {
    console.error('❌ Error insertando calicata:', err);
    throw err;
  }
}


// Insertar datos de calicata
async function insertDatosCalicata(datosCalicata) {
  try {
    const pool = await poolPromise;
    const {
      id_calicata,
      id_profundidad,
      id_lado,
      humedad,
      ph,
      conductividad_electrica
    } = datosCalicata;

    await pool.request()
    .input('id_calicata', sql.Int, id_calicata)
    .input('id_profundidad', sql.Int, id_profundidad)
    .input('id_lado', sql.Int, id_lado)
    .input('humedad', sql.Decimal(5,2), humedad) // ✅ DECIMAL(5,2)
    .input('ph', sql.Decimal(5,2), ph) // ✅ DECIMAL(5,2)
    .input('conductividad_electrica', sql.Decimal(5,2), conductividad_electrica)
      .query(`
        INSERT INTO DatosCalicata (
          id_calicata,
          id_profundidad,
          id_lado,
          humedad,
          ph,
          conductividad_electrica
        )
        VALUES (
          @id_calicata,
          @id_profundidad,
          @id_lado,
          @humedad,
          @ph,
          @conductividad_electrica
        )
      `);
    console.log(`Datos insertados en DatosCalicata para id_calicata: ${id_calicata}`);
  } catch (err) {
    console.error('Error insertando datos de calicata:', err);
    throw err;
  }
}

async function existeDatosCalicata(id_calicata) {
  try {
      const pool = await poolPromise;
      const result = await pool.request()
          .input('id_calicata', id_calicata)
          .query('SELECT COUNT(*) as count FROM DatosCalicata WHERE id_calicata = @id_calicata');

      return result.recordset[0].count > 0; // Devuelve true si ya existen datos
  } catch (err) {
      console.error("❌ Error verificando existencia de datos en DatosCalicata:", err);
      return false; // Si hay un error, asumimos que no existen los datos
  }
}


async function countDatosCalicata(id_calicata) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('id_calicata', sql.Int, id_calicata)
      .query(`SELECT COUNT(*) AS total FROM DatosCalicata WHERE id_calicata = @id_calicata`);

    return result.recordset[0].total;
  } catch (err) {
    console.error('❌ Error contando datos de calicata:', err);
    throw err;
  }
}

async function getCalicataById(id_calicata) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('id', sql.Int, id_calicata)
      .query(`
          SELECT 
            c.id_calicata AS id_calicata,
            c.fecha,
            c.gen_fundo,
            c.gen_campo,
            c.id_variedad,
            c.gen_cuartel,
            f.Nombre AS fundo,
            ca.Nombre AS campo,
            v.Nombre AS variedad,
            g.CODIGO AS cuartel,
            c.hilera,
            c.numplanta,
            c.observaciones,
            c.ph,
            c.conductividad_agua,
            c.nota_sistema_radicular
          FROM Calicatas_Nueva c
          JOIN GEN_FUNDO f ON c.gen_fundo = f.gen_fundo
          JOIN GEN_CAMPO ca ON c.gen_campo = ca.gen_campo
          JOIN GEN_VARIEDAD v ON c.id_variedad = v.gen_variedad
          JOIN GEN_CUARTEL g ON c.gen_cuartel = g.gen_cuartel
          WHERE c.id_calicata = @id
      `);
      
    return result.recordset[0]; // devuelve solo un objeto
  } catch (err) {
    console.error('❌ Error obteniendo calicata por ID:', err);
    throw err;
  }
}

async function getPreviousCalicataByContext(id_calicata) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('id', sql.Int, id_calicata)
      .query(`
        WITH Actual AS (
          SELECT
            id_calicata,
            fecha,
            gen_fundo,
            gen_campo,
            id_variedad,
            gen_cuartel
          FROM Calicatas_Nueva
          WHERE id_calicata = @id
        )
        SELECT TOP 1
          prev.id_calicata,
          prev.fecha,
          prev.conductividad_agua,
          prev.nota_sistema_radicular,
          prev.ph,
          prev.hilera,
          prev.numplanta
        FROM Calicatas_Nueva prev
        CROSS JOIN Actual actual
        WHERE prev.gen_fundo = actual.gen_fundo
          AND prev.gen_campo = actual.gen_campo
          AND prev.id_variedad = actual.id_variedad
          AND prev.gen_cuartel = actual.gen_cuartel
          AND (
            prev.fecha < actual.fecha
            OR (prev.fecha = actual.fecha AND prev.id_calicata < actual.id_calicata)
          )
        ORDER BY prev.fecha DESC, prev.id_calicata DESC
      `);

    return result.recordset[0] || null;
  } catch (err) {
    console.error('❌ Error obteniendo la calicata anterior comparable:', err);
    throw err;
  }
}

async function getDatosCalicataById(id_calicata) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('id_calicata', sql.Int, id_calicata)
      .query(`
        SELECT 
          d.id_dato,
          d.humedad,
          d.ph,
          d.conductividad_electrica,
          p.rango_profundidad,
          lp.nombre_lado
        FROM DatosCalicata d
        JOIN Profundidad p ON d.id_profundidad = p.id_profundidad
        JOIN LadoPlanta lp ON d.id_lado = lp.id_lado
        WHERE d.id_calicata = @id_calicata
        ORDER BY p.id_profundidad, lp.id_lado
      `);
    return result.recordset;
  } catch (err) {
    console.error('❌ Error obteniendo datos de calicata:', err);
    throw err;
  }
}

async function getPanelAlertasData(filters = {}) {
  try {
    const pool = await poolPromise;
    const request = pool.request();
    const conditions = [];

    if (filters.fundo) {
      conditions.push('c.gen_fundo = @fundo');
      request.input('fundo', sql.Int, parseInt(filters.fundo, 10));
    }

    if (filters.campo) {
      conditions.push('c.gen_campo = @campo');
      request.input('campo', sql.Int, parseInt(filters.campo, 10));
    }

    if (filters.variedad) {
      conditions.push('c.id_variedad = @variedad');
      request.input('variedad', sql.Int, parseInt(filters.variedad, 10));
    }

    if (filters.fecha_inicio) {
      conditions.push('c.fecha >= @fecha_inicio');
      request.input('fecha_inicio', sql.Date, filters.fecha_inicio);
    }

    if (filters.fecha_fin) {
      conditions.push('c.fecha <= @fecha_fin');
      request.input('fecha_fin', sql.Date, filters.fecha_fin);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await request.query(`
      SELECT
        c.id_calicata,
        c.fecha,
        c.gen_fundo,
        c.gen_campo,
        c.id_variedad,
        c.gen_cuartel,
        gf.Nombre AS nombre_fundo,
        gc.Nombre AS nombre_campo,
        gv.Nombre AS nombre_variedad,
        gcu.CODIGO AS codigo_cuartel,
        c.ph AS ph_agua,
        c.conductividad_agua,
        c.nota_sistema_radicular,
        dc.id_dato,
        dc.conductividad_electrica,
        p.id_profundidad,
        p.rango_profundidad,
        lp.id_lado,
        lp.nombre_lado
      FROM Calicatas_Nueva c
      INNER JOIN GEN_FUNDO gf ON gf.GEN_FUNDO = c.gen_fundo
      INNER JOIN GEN_CAMPO gc ON gc.GEN_CAMPO = c.gen_campo
      INNER JOIN GEN_VARIEDAD gv ON gv.GEN_VARIEDAD = c.id_variedad
      INNER JOIN GEN_CUARTEL gcu ON gcu.GEN_CUARTEL = c.gen_cuartel
      LEFT JOIN DatosCalicata dc ON dc.id_calicata = c.id_calicata
      LEFT JOIN Profundidad p ON p.id_profundidad = dc.id_profundidad
      LEFT JOIN LadoPlanta lp ON lp.id_lado = dc.id_lado
      ${whereClause}
      ORDER BY c.fecha DESC, c.id_calicata DESC, p.id_profundidad ASC, lp.id_lado ASC
    `);

    return result.recordset;
  } catch (err) {
    console.error('Error obteniendo datos del panel de alertas:', err);
    throw err;
  }
}

async function getPanelAlertasFilterOptions(filters = {}) {
  try {
    const pool = await poolPromise;

    const buildWhere = (exclude) => {
      const conditions = [];

      if (exclude !== 'fundo' && filters.fundo) {
        conditions.push('c.gen_fundo = @fundo');
      }

      if (exclude !== 'campo' && filters.campo) {
        conditions.push('c.gen_campo = @campo');
      }

      if (exclude !== 'variedad' && filters.variedad) {
        conditions.push('c.id_variedad = @variedad');
      }

      return conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    };

    const createRequest = () => {
      const request = pool.request();

      if (filters.fundo) {
        request.input('fundo', sql.Int, parseInt(filters.fundo, 10));
      }

      if (filters.campo) {
        request.input('campo', sql.Int, parseInt(filters.campo, 10));
      }

      if (filters.variedad) {
        request.input('variedad', sql.Int, parseInt(filters.variedad, 10));
      }

      return request;
    };

    const [fundosResult, camposResult, variedadesResult] = await Promise.all([
      createRequest().query(`
        SELECT DISTINCT
          gf.GEN_FUNDO AS id_fundo,
          gf.Nombre AS nombre_fundo
        FROM Calicatas_Nueva c
        INNER JOIN GEN_FUNDO gf ON gf.GEN_FUNDO = c.gen_fundo
        ${buildWhere('fundo')}
        ORDER BY gf.Nombre
      `),
      createRequest().query(`
        SELECT DISTINCT
          gc.GEN_CAMPO AS id_campo,
          gc.Nombre AS nombre_campo
        FROM Calicatas_Nueva c
        INNER JOIN GEN_CAMPO gc ON gc.GEN_CAMPO = c.gen_campo
        ${buildWhere('campo')}
        ORDER BY gc.Nombre
      `),
      createRequest().query(`
        SELECT DISTINCT
          gv.GEN_VARIEDAD AS id_variedad,
          gv.Nombre AS nombre_variedad
        FROM Calicatas_Nueva c
        INNER JOIN GEN_VARIEDAD gv ON gv.GEN_VARIEDAD = c.id_variedad
        ${buildWhere('variedad')}
        ORDER BY gv.Nombre
      `),
    ]);

    return {
      fundos: fundosResult.recordset,
      campos: camposResult.recordset,
      variedades: variedadesResult.recordset,
    };
  } catch (err) {
    console.error('Error obteniendo opciones de filtros del panel de alertas:', err);
    throw err;
  }
}

module.exports = {
  getCampos,
  getFundoById,
  //getSectores,
  getLados,
  getProfundidades,
  getVariedadesPorCampo,
  getFundos,
  getCuarteles,
  getCuartelId,
  //getVariedades,
  getVigor,
  getEstadoFenologico,
  getMetodos,
  getCampoById,
  getTipoSuelo,
  getCalicataById,
  //getSectorById,
  getCuartelById,
  insertCalicata,
  getIdLadoByNombre,
  countDatosCalicata,
  existeDatosCalicata,
  getNombreCampoById,
  getNombreFundoById,
  getNombreCuartelById,
  getLogoBase64,
  insertMultipleDatosCalicata,
  getCalicataById,
  getPreviousCalicataByContext,
  getDatosCalicataById,
  getPanelAlertasData,
  getPanelAlertasFilterOptions,
  getIdProfundidadByRango,
  insertDatosCalicata
};
