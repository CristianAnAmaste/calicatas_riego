const { sql, poolPromise } = require('../db');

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
            c.nota_sistema_radicular,
            c.id_metodo,
            m.nombre_metodo
          FROM Calicatas_Nueva c
          JOIN GEN_FUNDO f ON c.gen_fundo = f.gen_fundo
          JOIN GEN_CAMPO ca ON c.gen_campo = ca.gen_campo
          JOIN GEN_VARIEDAD v ON c.id_variedad = v.gen_variedad
          JOIN GEN_CUARTEL g ON c.gen_cuartel = g.gen_cuartel
          LEFT JOIN Metodo m ON c.id_metodo = m.id_metodo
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
            gen_cuartel,
            id_metodo,
            hilera,
            numplanta,
            observaciones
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
          prev.numplanta,
          prev.id_metodo,
          m.nombre_metodo,
          prev.observaciones
        FROM Calicatas_Nueva prev
        CROSS JOIN Actual actual
        LEFT JOIN Metodo m ON prev.id_metodo = m.id_metodo
        WHERE prev.gen_fundo = actual.gen_fundo
          AND prev.gen_campo = actual.gen_campo
          AND prev.id_variedad = actual.id_variedad
          AND prev.gen_cuartel = actual.gen_cuartel
          AND (
            prev.id_metodo = actual.id_metodo
            OR (prev.id_metodo IS NULL AND actual.id_metodo IS NULL)
          )
          AND prev.fecha < actual.fecha
        ORDER BY prev.fecha DESC, prev.fecha_registro DESC, prev.id_calicata DESC
      `);

    return result.recordset[0] || null;
  } catch (err) {
    console.error('❌ Error obteniendo la calicata anterior comparable:', err);
    throw err;
  }
}

async function getCalicataComparisonContext(id_calicata) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('id', sql.Int, id_calicata)
      .query(`
        WITH Actual AS (
          SELECT
            c.id_calicata,
            c.fecha,
            c.gen_fundo,
            c.gen_campo,
            c.id_variedad,
            c.gen_cuartel,
            c.id_metodo,
            c.hilera,
            c.numplanta,
            c.observaciones,
            m.nombre_metodo
          FROM Calicatas_Nueva c
          LEFT JOIN Metodo m ON c.id_metodo = m.id_metodo
          WHERE c.id_calicata = @id
        )
        SELECT
          actual.id_metodo AS actual_id_metodo,
          actual.nombre_metodo AS actual_nombre_metodo,
          actual.observaciones AS actual_observaciones,
          exacta.id_calicata AS exacta_id_calicata,
          exacta.fecha AS exacta_fecha,
          exacta.conductividad_agua AS exacta_conductividad_agua,
          exacta.nota_sistema_radicular AS exacta_nota_sistema_radicular,
          exacta.ph AS exacta_ph,
          exacta.hilera AS exacta_hilera,
          exacta.numplanta AS exacta_numplanta,
          exacta.id_metodo AS exacta_id_metodo,
          exacta.nombre_metodo AS exacta_nombre_metodo,
          exacta.observaciones AS exacta_observaciones,
          referencial.id_calicata AS referencial_id_calicata,
          referencial.fecha AS referencial_fecha,
          referencial.conductividad_agua AS referencial_conductividad_agua,
          referencial.nota_sistema_radicular AS referencial_nota_sistema_radicular,
          referencial.ph AS referencial_ph,
          referencial.hilera AS referencial_hilera,
          referencial.numplanta AS referencial_numplanta,
          referencial.id_metodo AS referencial_id_metodo,
          referencial.nombre_metodo AS referencial_nombre_metodo,
          referencial.observaciones AS referencial_observaciones,
          otroMetodo.id_calicata AS otro_metodo_id_calicata,
          otroMetodo.fecha AS otro_metodo_fecha,
          otroMetodo.hilera AS otro_metodo_hilera,
          otroMetodo.numplanta AS otro_metodo_numplanta,
          otroMetodo.id_metodo AS otro_metodo_id_metodo,
          otroMetodo.nombre_metodo AS otro_metodo_nombre_metodo,
          otroMetodo.observaciones AS otro_metodo_observaciones,
          mismosDia.total_mismo_dia,
          mismosDia.puntos_mismo_dia_json
        FROM Actual actual
        OUTER APPLY (
          SELECT TOP 1
            prev.id_calicata,
            prev.fecha,
            prev.conductividad_agua,
            prev.nota_sistema_radicular,
            prev.ph,
            prev.hilera,
            prev.numplanta,
            prev.id_metodo,
            m.nombre_metodo,
            prev.observaciones
          FROM Calicatas_Nueva prev
          LEFT JOIN Metodo m ON prev.id_metodo = m.id_metodo
          WHERE prev.gen_fundo = actual.gen_fundo
            AND prev.gen_campo = actual.gen_campo
            AND prev.id_variedad = actual.id_variedad
            AND prev.gen_cuartel = actual.gen_cuartel
            AND (
              prev.id_metodo = actual.id_metodo
              OR (prev.id_metodo IS NULL AND actual.id_metodo IS NULL)
            )
            AND ISNULL(CONVERT(VARCHAR(30), prev.hilera), '') = ISNULL(CONVERT(VARCHAR(30), actual.hilera), '')
            AND ISNULL(CONVERT(VARCHAR(30), prev.numplanta), '') = ISNULL(CONVERT(VARCHAR(30), actual.numplanta), '')
            AND prev.fecha < actual.fecha
          ORDER BY prev.fecha DESC, prev.fecha_registro DESC, prev.id_calicata DESC
        ) exacta
        OUTER APPLY (
          SELECT TOP 1
            prev.id_calicata,
            prev.fecha,
            prev.conductividad_agua,
            prev.nota_sistema_radicular,
            prev.ph,
            prev.hilera,
            prev.numplanta,
            prev.id_metodo,
            m.nombre_metodo,
            prev.observaciones
          FROM Calicatas_Nueva prev
          LEFT JOIN Metodo m ON prev.id_metodo = m.id_metodo
          WHERE prev.gen_fundo = actual.gen_fundo
            AND prev.gen_campo = actual.gen_campo
            AND prev.id_variedad = actual.id_variedad
            AND prev.gen_cuartel = actual.gen_cuartel
            AND (
              prev.id_metodo = actual.id_metodo
              OR (prev.id_metodo IS NULL AND actual.id_metodo IS NULL)
            )
            AND prev.fecha < actual.fecha
          ORDER BY prev.fecha DESC, prev.fecha_registro DESC, prev.id_calicata DESC
        ) referencial
        OUTER APPLY (
          SELECT TOP 1
            prev.id_calicata,
            prev.fecha,
            prev.hilera,
            prev.numplanta,
            prev.id_metodo,
            m.nombre_metodo,
            prev.observaciones
          FROM Calicatas_Nueva prev
          LEFT JOIN Metodo m ON prev.id_metodo = m.id_metodo
          WHERE prev.gen_fundo = actual.gen_fundo
            AND prev.gen_campo = actual.gen_campo
            AND prev.id_variedad = actual.id_variedad
            AND prev.gen_cuartel = actual.gen_cuartel
            AND (
              (prev.id_metodo <> actual.id_metodo)
              OR (prev.id_metodo IS NULL AND actual.id_metodo IS NOT NULL)
              OR (prev.id_metodo IS NOT NULL AND actual.id_metodo IS NULL)
            )
            AND prev.fecha < actual.fecha
          ORDER BY prev.fecha DESC, prev.fecha_registro DESC, prev.id_calicata DESC
        ) otroMetodo
        OUTER APPLY (
          SELECT
            COUNT(*) AS total_mismo_dia,
            (
              SELECT
                mismo.id_calicata,
                mismo.hilera,
                mismo.numplanta,
                mismo.observaciones
              FROM Calicatas_Nueva mismo
              WHERE mismo.gen_fundo = actual.gen_fundo
                AND mismo.gen_campo = actual.gen_campo
                AND mismo.id_variedad = actual.id_variedad
                AND mismo.gen_cuartel = actual.gen_cuartel
                AND mismo.fecha = actual.fecha
              ORDER BY mismo.fecha_registro ASC, mismo.id_calicata ASC
              FOR JSON PATH
            ) AS puntos_mismo_dia_json
          FROM Calicatas_Nueva mismo
          WHERE mismo.gen_fundo = actual.gen_fundo
            AND mismo.gen_campo = actual.gen_campo
            AND mismo.id_variedad = actual.id_variedad
            AND mismo.gen_cuartel = actual.gen_cuartel
            AND mismo.fecha = actual.fecha
        ) mismosDia
      `);

    const row = result.recordset[0];
    if (!row) return null;

    const parseJsonArray = (value) => {
      if (!value) return [];

      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
      } catch (err) {
        console.warn('No se pudo parsear puntos del mismo dia para comparacion:', err.message);
        return [];
      }
    };

    const buildPrevious = (prefix) => {
      if (!row[`${prefix}_id_calicata`]) return null;

      return {
        id_calicata: row[`${prefix}_id_calicata`],
        fecha: row[`${prefix}_fecha`],
        conductividad_agua: row[`${prefix}_conductividad_agua`],
        nota_sistema_radicular: row[`${prefix}_nota_sistema_radicular`],
        ph: row[`${prefix}_ph`],
        hilera: row[`${prefix}_hilera`],
        numplanta: row[`${prefix}_numplanta`],
        id_metodo: row[`${prefix}_id_metodo`],
        nombre_metodo: row[`${prefix}_nombre_metodo`],
        observaciones: row[`${prefix}_observaciones`],
      };
    };

    const exacta = buildPrevious('exacta');
    const referencial = buildPrevious('referencial');
    const otroMetodo = row.otro_metodo_id_calicata
      ? {
          id_calicata: row.otro_metodo_id_calicata,
          fecha: row.otro_metodo_fecha,
          hilera: row.otro_metodo_hilera,
          numplanta: row.otro_metodo_numplanta,
          id_metodo: row.otro_metodo_id_metodo,
          nombre_metodo: row.otro_metodo_nombre_metodo,
          observaciones: row.otro_metodo_observaciones,
        }
      : null;

    let tipoComparacion = 'SIN_ANTERIOR_VALIDA';
    let anterior = null;

    if (exacta) {
      tipoComparacion = 'EXACTA_HILERA_PLANTA';
      anterior = exacta;
    } else if (referencial) {
      tipoComparacion = 'REFERENCIAL_CUARTEL_MISMO_METODO';
      anterior = referencial;
    } else if (otroMetodo) {
      tipoComparacion = 'ANTERIOR_CON_METODO_DISTINTO';
    }

    return {
      tipoComparacion,
      anterior,
      anteriorMetodoDistinto: otroMetodo,
      metodoActual: {
        id_metodo: row.actual_id_metodo,
        nombre_metodo: row.actual_nombre_metodo,
        observaciones: row.actual_observaciones,
      },
      mismoDia: {
        total: Number(row.total_mismo_dia || 0),
        puntos: parseJsonArray(row.puntos_mismo_dia_json),
      },
    };
  } catch (err) {
    console.error('Error obteniendo contexto de comparacion de calicata:', err);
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
        c.hilera,
        c.numplanta,
        c.id_metodo,
        m.nombre_metodo,
        c.observaciones,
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
      LEFT JOIN Metodo m ON m.id_metodo = c.id_metodo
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

async function deleteCalicata(idCalicata) {
  const pool = await poolPromise;

  await pool.request()
    .input('id', sql.Int, idCalicata)
    .query(`DELETE FROM DatosCalicata WHERE id_calicata = @id`);

  await pool.request()
    .input('id', sql.Int, idCalicata)
    .query(`DELETE FROM Calicatas_Nueva WHERE id_calicata = @id`);
}

async function updateCalicata(idCalicata, cabecera, datos = []) {
  const pool = await poolPromise;

  await pool.request()
    .input('id', sql.Int, idCalicata)
    .input('hilera', sql.VarChar, cabecera.hilera)
    .input('numplanta', sql.VarChar, cabecera.numplanta)
    .input('observaciones', sql.VarChar, cabecera.observaciones)
    .input('ph_agua', sql.Decimal(5, 2), cabecera.ph_agua || 0)
    .input('ce_agua', sql.Decimal(5, 2), cabecera.ce_agua || 0)
    .query(`
      UPDATE Calicatas_Nueva
      SET hilera = @hilera,
          numplanta = @numplanta,
          observaciones = @observaciones,
          ph = @ph_agua,
          conductividad_agua = @ce_agua
      WHERE id_calicata = @id
    `);

  for (const dato of datos) {
    await pool.request()
      .input('id_dato', sql.Int, dato.id_dato)
      .input('humedad', sql.Decimal(5, 2), dato.humedad)
      .input('ph', sql.Decimal(5, 2), dato.ph)
      .input('conductividad', sql.Decimal(5, 2), dato.conductividad)
      .query(`
        UPDATE DatosCalicata
        SET humedad = @humedad,
            ph = @ph,
            conductividad_electrica = @conductividad
        WHERE id_dato = @id_dato
      `);
  }
}

async function getRegistroCalicatas({ idUsuario, genFundo, genCampo, idVariedad }) {
  const pool = await poolPromise;
  let query = `
    SELECT
      c.id_calicata,
      c.fecha,
      f.Nombre AS nombre_fundo,
      ca.Nombre AS nombre_campo,
      v.Nombre AS nombre_variedad,
      c.gen_cuartel,
      ISNULL(c.hilera, '-') AS hilera,
      ISNULL(c.numplanta, '-') AS numplanta
    FROM Calicatas_Nueva c
    JOIN GEN_FUNDO f ON c.gen_fundo = f.gen_fundo
    JOIN GEN_CAMPO ca ON c.gen_campo = ca.gen_campo
    JOIN GEN_VARIEDAD v ON c.id_variedad = v.gen_variedad
    WHERE c.id_usuario = @id_usuario
  `;
  const request = pool.request().input('id_usuario', sql.Int, idUsuario);

  if (genFundo) {
    query += ' AND c.gen_fundo = @gen_fundo';
    request.input('gen_fundo', sql.Int, genFundo);
  }
  if (genCampo) {
    query += ' AND c.gen_campo = @gen_campo';
    request.input('gen_campo', sql.Int, genCampo);
  }
  if (idVariedad) {
    query += ' AND c.id_variedad = @id_variedad';
    request.input('id_variedad', sql.Int, idVariedad);
  }

  query += ' ORDER BY c.fecha DESC';
  const result = await request.query(query);
  return result.recordset || [];
}

async function getCalicatasPorFiltros({ idFundo, idCampo, idVariedad, fechaInicio, fechaFin }) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('idFundo', sql.Int, idFundo)
    .input('idCampo', sql.Int, idCampo)
    .input('idVariedad', sql.Int, idVariedad)
    .input('fecha_inicio', sql.Date, fechaInicio)
    .input('fecha_fin', sql.Date, fechaFin)
    .query(`
      SELECT c.id_calicata, c.fecha,
             f.Nombre AS nombre_fundo, ca.Nombre AS nombre_campo,
             v.Nombre AS nombre_variedad, g.CODIGO AS nombre_cuartel,
             c.numplanta, c.hilera
      FROM Calicatas_Nueva c
      JOIN GEN_FUNDO f ON c.gen_fundo = f.gen_fundo
      JOIN GEN_CAMPO ca ON c.gen_campo = ca.gen_campo
      JOIN GEN_VARIEDAD v ON c.id_variedad = v.gen_variedad
      JOIN GEN_CUARTEL g ON c.gen_cuartel = g.gen_cuartel
      WHERE c.gen_fundo = @idFundo
      AND c.gen_campo = @idCampo
      AND c.id_variedad = @idVariedad
      AND c.fecha BETWEEN @fecha_inicio AND @fecha_fin
      ORDER BY c.fecha DESC;
    `);
  return result.recordset;
}

async function getDetallesCalicataReporte(idCalicata) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('idCalicata', sql.Int, parseInt(idCalicata))
    .query(`
      SELECT
        dp.id_profundidad,
        lp.id_lado,
        lp.nombre_lado,
        dp.rango_profundidad,
        dc.humedad,
        dc.ph,
        dc.conductividad_electrica
      FROM DatosCalicata dc
      JOIN LadoPlanta lp ON dc.id_lado = lp.id_lado
      JOIN Profundidad dp ON dc.id_profundidad = dp.id_profundidad
      WHERE dc.id_calicata = @idCalicata
      ORDER BY lp.id_lado, dp.id_profundidad
    `);
  return result.recordset;
}

async function getCalicataPdfData(idCalicata) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('idCalicata', sql.Int, parseInt(idCalicata))
    .query(`
      SELECT
        c.fecha,
        f.Nombre AS fundo,
        ca.Nombre AS campo,
        v.Nombre AS variedad,
        cu.CODIGO AS cuartel,
        c.hilera,
        c.numplanta,
        c.observaciones,
        c.imagen,
        ts.nomtiposuelo AS tipo_suelo,
        d.id_profundidad,
        d.id_lado,
        lp.nombre_lado,
        p.rango_profundidad,
        d.humedad,
        d.ph,
        d.conductividad_electrica
      FROM DatosCalicata d
      JOIN Calicatas_Nueva c ON d.id_calicata = c.id_calicata
      JOIN GEN_FUNDO f ON c.gen_fundo = f.gen_fundo
      JOIN GEN_CAMPO ca ON c.gen_campo = ca.gen_campo
      JOIN GEN_VARIEDAD v ON c.id_variedad = v.gen_variedad
      JOIN GEN_CUARTEL cu ON c.gen_cuartel = cu.gen_cuartel
      JOIN LadoPlanta lp ON d.id_lado = lp.id_lado
      JOIN Profundidad p ON d.id_profundidad = p.id_profundidad
      LEFT JOIN TipoSuelo ts ON c.id_tiposuelo = ts.id_tiposuelo
      WHERE d.id_calicata = @idCalicata
      ORDER BY d.id_profundidad, d.id_lado
    `);
  return result.recordset;
}

async function getFundosReporteGeneral() {
  const pool = await poolPromise;
  const result = await pool.request().query('SELECT gen_fundo, Nombre FROM GEN_FUNDO');
  return result.recordset;
}

async function getOpcionesReporteGeneral(filters = {}) {
  const parseOptionalInt = (value) => {
    const parsed = Number.parseInt(value, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  };
  const gen_especie = parseOptionalInt(filters.gen_especie);
  const gen_fundo = parseOptionalInt(filters.gen_fundo);
  const gen_campo = parseOptionalInt(filters.gen_campo);
  const id_variedad = parseOptionalInt(filters.id_variedad);
  const gen_cuartel = parseOptionalInt(filters.gen_cuartel);
  const pool = await poolPromise;
  const buildWhere = (exclude) => {
    const conditions = [];
    if (exclude !== 'gen_especie' && gen_especie) {
      conditions.push(`EXISTS (
        SELECT 1
        FROM GEN_VARIEDAD gv_filter
        JOIN GEN_ESPECIE ge_filter ON ge_filter.Gen_especie = gv_filter.gen_especie
        WHERE gv_filter.gen_variedad = c.id_variedad
          AND gv_filter.gen_especie = @gen_especie
          AND ge_filter.estado = 1
      )`);
    }
    if (exclude !== 'gen_fundo' && gen_fundo) conditions.push('c.gen_fundo = @gen_fundo');
    if (exclude !== 'gen_campo' && gen_campo) conditions.push('c.gen_campo = @gen_campo');
    if (exclude !== 'id_variedad' && id_variedad) conditions.push('c.id_variedad = @id_variedad');
    if (exclude !== 'gen_cuartel' && gen_cuartel) conditions.push('c.gen_cuartel = @gen_cuartel');
    return conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  };
  const createRequest = () => {
    const request = pool.request();
    if (gen_especie) request.input('gen_especie', sql.Int, gen_especie);
    if (gen_fundo) request.input('gen_fundo', sql.Int, gen_fundo);
    if (gen_campo) request.input('gen_campo', sql.Int, gen_campo);
    if (id_variedad) request.input('id_variedad', sql.Int, id_variedad);
    if (gen_cuartel) request.input('gen_cuartel', sql.Int, gen_cuartel);
    return request;
  };
  const [especies, fundos, campos, variedades, cuarteles] = await Promise.all([
    pool.request().query(`SELECT Gen_especie AS gen_especie, Nombre AS nombre_especie FROM GEN_ESPECIE WHERE estado = 1 ORDER BY Nombre`),
    createRequest().query(`SELECT DISTINCT gf.gen_fundo AS id_fundo, gf.Nombre AS nombre_fundo FROM Calicatas_Nueva c JOIN GEN_FUNDO gf ON gf.gen_fundo = c.gen_fundo ${buildWhere('gen_fundo')} ORDER BY gf.Nombre`),
    createRequest().query(`SELECT DISTINCT gc.gen_campo AS id_campo, gc.Nombre AS nombre_campo FROM Calicatas_Nueva c JOIN GEN_CAMPO gc ON gc.gen_campo = c.gen_campo ${buildWhere('gen_campo')} ORDER BY gc.Nombre`),
    createRequest().query(`SELECT DISTINCT gv.gen_variedad AS id_variedad, gv.Nombre AS nombre_variedad FROM Calicatas_Nueva c JOIN GEN_VARIEDAD gv ON gv.gen_variedad = c.id_variedad ${buildWhere('id_variedad')} ORDER BY gv.Nombre`),
    createRequest().query(`SELECT DISTINCT gq.gen_cuartel AS id_cuartel, gq.CODIGO AS codigo_cuartel FROM Calicatas_Nueva c JOIN GEN_CUARTEL gq ON gq.gen_cuartel = c.gen_cuartel ${buildWhere('gen_cuartel')} ORDER BY gq.CODIGO`),
  ]);
  return {
    especies: especies.recordset,
    fundos: fundos.recordset,
    campos: campos.recordset,
    variedades: variedades.recordset,
    cuarteles: cuarteles.recordset,
  };
}

async function getReporteGeneralData(filters = {}) {
  const { gen_especie, gen_fundo, gen_campo, id_variedad, gen_cuartel, fecha_inicio, fecha_fin, pagina = 1, limite = 25 } = filters;
  const pool = await poolPromise;
  const request = pool.request()
    .input('gen_especie', sql.Int, gen_especie || null)
    .input('gen_fundo', sql.Int, gen_fundo || null)
    .input('gen_campo', sql.Int, gen_campo || null)
    .input('id_variedad', sql.Int, id_variedad || null)
    .input('gen_cuartel', sql.Int, gen_cuartel || null);
  let query = `WITH CalicatasFiltradas AS (SELECT id_calicata, fecha, gen_fundo, gen_campo, id_variedad, gen_cuartel, hilera, numplanta, id_estadofenologico, id_vigor, id_metodo,conductividad_agua, nota_sistema_radicular, id_tiposuelo, observaciones FROM Calicatas_Nueva c WHERE (@gen_especie IS NULL OR EXISTS (SELECT 1 FROM GEN_VARIEDAD gv_filter JOIN GEN_ESPECIE ge_filter ON ge_filter.Gen_especie = gv_filter.gen_especie WHERE gv_filter.gen_variedad = c.id_variedad AND ge_filter.Gen_especie = @gen_especie AND ge_filter.estado = 1)) AND (@gen_fundo IS NULL OR gen_fundo = @gen_fundo) AND (@gen_campo IS NULL OR gen_campo = @gen_campo) AND (@id_variedad IS NULL OR id_variedad = @id_variedad) AND (@gen_cuartel IS NULL OR gen_cuartel = @gen_cuartel)`;
  if (fecha_inicio) { query += ' AND fecha >= @fecha_inicio'; request.input('fecha_inicio', sql.Date, fecha_inicio); }
  if (fecha_fin) { query += ' AND fecha <= @fecha_fin'; request.input('fecha_fin', sql.Date, fecha_fin); }
  query += `) SELECT CF.fecha, CF.id_calicata, GF.Nombre AS nombre_fundo, GC.Nombre AS nombre_campo, GV.Nombre AS nombre_variedad, GQ.CODIGO AS codigo_cuartel, CF.hilera, CF.numplanta, CF.conductividad_agua, CF.nota_sistema_radicular, TS.nomtiposuelo AS tipo_suelo, CF.observaciones, EF.nom_estadofenologico, V.nombre_vigor, M.nombre_metodo, JSON_QUERY((SELECT P.rango_profundidad AS profundidad, LP.nombre_lado AS lado, DC.humedad, DC.ph, DC.conductividad_electrica FROM DatosCalicata DC JOIN LadoPlanta LP ON DC.id_lado = LP.id_lado JOIN Profundidad P ON DC.id_profundidad = P.id_profundidad WHERE DC.id_calicata = CF.id_calicata FOR JSON PATH)) AS datos FROM CalicatasFiltradas CF JOIN GEN_FUNDO GF ON CF.gen_fundo = GF.Gen_Fundo JOIN GEN_CAMPO GC ON CF.gen_campo = GC.Gen_Campo JOIN GEN_VARIEDAD GV ON CF.id_variedad = GV.gen_variedad JOIN GEN_CUARTEL GQ ON CF.gen_cuartel = GQ.GEN_CUARTEL JOIN vigor_planta V ON CF.id_vigor = V.id_vigor JOIN Metodo M ON CF.id_metodo = M.id_metodo JOIN estado_fenologico EF ON CF.id_estadofenologico = EF.id_estadofenologico LEFT JOIN TipoSuelo TS ON CF.id_tiposuelo = TS.id_tiposuelo ORDER BY CF.fecha DESC OFFSET ${(pagina - 1) * limite} ROWS FETCH NEXT ${limite} ROWS ONLY;`;
  const result = await request.query(query);
  const totalRequest = pool.request().input('gen_especie', sql.Int, gen_especie || null).input('gen_fundo', sql.Int, gen_fundo || null).input('gen_campo', sql.Int, gen_campo || null).input('id_variedad', sql.Int, id_variedad || null).input('gen_cuartel', sql.Int, gen_cuartel || null);
  let totalQuery = `SELECT COUNT(*) AS total FROM Calicatas_Nueva c WHERE (@gen_especie IS NULL OR EXISTS (SELECT 1 FROM GEN_VARIEDAD gv_filter JOIN GEN_ESPECIE ge_filter ON ge_filter.Gen_especie = gv_filter.gen_especie WHERE gv_filter.gen_variedad = c.id_variedad AND ge_filter.Gen_especie = @gen_especie AND ge_filter.estado = 1)) AND (@gen_fundo IS NULL OR gen_fundo = @gen_fundo) AND (@gen_campo IS NULL OR gen_campo = @gen_campo) AND (@id_variedad IS NULL OR id_variedad = @id_variedad) AND (@gen_cuartel IS NULL OR gen_cuartel = @gen_cuartel)`;
  if (fecha_inicio) { totalQuery += ' AND fecha >= @fecha_inicio'; totalRequest.input('fecha_inicio', sql.Date, fecha_inicio); }
  if (fecha_fin) { totalQuery += ' AND fecha <= @fecha_fin'; totalRequest.input('fecha_fin', sql.Date, fecha_fin); }
  const totalResult = await totalRequest.query(totalQuery);
  return { rows: result.recordset, total: totalResult.recordset[0].total };
}

function createCantidadCalicatasRequest(pool, filters) {
  return pool.request()
    .input('temporada', sql.VarChar(9), filters.temporada)
    .input('zona', sql.VarChar(10), filters.zona)
    .input('fecha_desde', sql.Date, filters.fechaDesde)
    .input('fecha_hasta', sql.Date, filters.fechaHasta)
    .input('gen_fundo', sql.Int, filters.genFundo)
    .input('gen_campo', sql.Int, filters.genCampo)
    .input('id_variedad', sql.Int, filters.idVariedad)
    .input('gen_cuartel', sql.Int, filters.genCuartel);
}

async function getReporteCantidadCalicatas(filters) {
  const pool = await poolPromise;
  const where = `
    fecha >= @fecha_desde
    AND fecha < DATEADD(DAY, 1, @fecha_hasta)
    AND (
      (@zona = 'COPIAPO' AND gen_fundo <> 35)
      OR (@zona = 'VICUNA' AND gen_fundo = 35)
    )
    AND (@gen_fundo IS NULL OR gen_fundo = @gen_fundo)
    AND (@gen_campo IS NULL OR gen_campo = @gen_campo)
    AND (@id_variedad IS NULL OR id_variedad = @id_variedad)
    AND (@gen_cuartel IS NULL OR gen_cuartel = @gen_cuartel)
  `;

  const detalleQuery = `
    WITH Agrupado AS (
      SELECT
        @temporada AS temporada,
        gen_fundo,
        nombre_fundo,
        gen_campo,
        nombre_campo,
        id_variedad,
        nombre_variedad,
        gen_cuartel,
        nombre_cuartel,
        COUNT(DISTINCT id_calicata) AS cantidad_calicatas
      FROM VW_Calicatas_PBI
      WHERE ${where}
      GROUP BY
        gen_fundo,
        nombre_fundo,
        gen_campo,
        nombre_campo,
        id_variedad,
        nombre_variedad,
        gen_cuartel,
        nombre_cuartel
    )
    SELECT *
    FROM Agrupado
    ORDER BY
      cantidad_calicatas DESC,
      nombre_fundo ASC,
      nombre_campo ASC,
      nombre_variedad ASC,
      nombre_cuartel ASC;
  `;

  const resumenQuery = `
    SELECT
      COUNT(DISTINCT id_calicata) AS total_calicatas,
      COUNT(DISTINCT gen_fundo) AS total_fundos,
      COUNT(DISTINCT gen_campo) AS total_campos,
      COUNT(DISTINCT id_variedad) AS total_variedades,
      COUNT(DISTINCT gen_cuartel) AS total_cuarteles
    FROM VW_Calicatas_PBI
    WHERE ${where};
  `;

  const [detalleResult, resumenResult] = await Promise.all([
    createCantidadCalicatasRequest(pool, filters).query(detalleQuery),
    createCantidadCalicatasRequest(pool, filters).query(resumenQuery),
  ]);

  const rows = detalleResult.recordset;
  const resumen = resumenResult.recordset[0] || {
    total_calicatas: 0,
    total_fundos: 0,
    total_campos: 0,
    total_variedades: 0,
    total_cuarteles: 0,
  };
  const sumaAgrupada = rows.reduce((total, row) => total + Number(row.cantidad_calicatas || 0), 0);

  return {
    rows,
    resumen,
    validacion: {
      suma_agrupada: sumaAgrupada,
      total_calicatas: Number(resumen.total_calicatas || 0),
      coincide: sumaAgrupada === Number(resumen.total_calicatas || 0),
    },
  };
}

async function getTemporadasReporteCantidad(zona) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('zona', sql.VarChar(10), zona)
    .input('fecha_minima', sql.Date, '2025-04-28')
    .query(`
      WITH Temporadas AS (
        SELECT DISTINCT
          CASE
            WHEN MONTH(fecha) > 4 OR (MONTH(fecha) = 4 AND DAY(fecha) >= 28)
              THEN YEAR(fecha)
            ELSE YEAR(fecha) - 1
          END AS anio_inicio
        FROM VW_Calicatas_PBI
        WHERE fecha >= @fecha_minima
          AND (
            (@zona = 'COPIAPO' AND gen_fundo <> 35)
            OR (@zona = 'VICUNA' AND gen_fundo = 35)
          )
      )
      SELECT
        anio_inicio,
        CONCAT(anio_inicio, '-', anio_inicio + 1) AS temporada
      FROM Temporadas
      WHERE anio_inicio >= 2025
      ORDER BY anio_inicio;
    `);

  return result.recordset.map(row => ({
    value: String(row.temporada),
    fechaInicio: `${row.anio_inicio}-04-28`,
    fechaFinInclusiva: `${Number(row.anio_inicio) + 1}-04-27`,
    fechaFinExclusiva: `${Number(row.anio_inicio) + 1}-04-28`,
  }));
}

async function getOpcionesReporteCantidad(filters) {
  const pool = await poolPromise;
  const createRequest = () => pool.request()
    .input('zona', sql.VarChar(10), filters.zona)
    .input('fecha_desde', sql.Date, filters.fechaDesde)
    .input('fecha_hasta', sql.Date, filters.fechaHasta)
    .input('gen_fundo', sql.Int, filters.genFundo)
    .input('gen_campo', sql.Int, filters.genCampo)
    .input('id_variedad', sql.Int, filters.idVariedad);
  const baseWhere = `
    fecha >= @fecha_desde
    AND fecha < DATEADD(DAY, 1, @fecha_hasta)
    AND (
      (@zona = 'COPIAPO' AND gen_fundo <> 35)
      OR (@zona = 'VICUNA' AND gen_fundo = 35)
    )
  `;

  const [fundosResult, camposResult, variedadesResult, cuartelesResult] = await Promise.all([
    createRequest().query(`
      SELECT DISTINCT gen_fundo AS id_fundo, nombre_fundo
      FROM VW_Calicatas_PBI
      WHERE ${baseWhere}
      ORDER BY nombre_fundo;
    `),
    createRequest().query(`
      SELECT DISTINCT gen_campo AS id_campo, nombre_campo
      FROM VW_Calicatas_PBI
      WHERE ${baseWhere}
        AND @gen_fundo IS NOT NULL
        AND gen_fundo = @gen_fundo
      ORDER BY nombre_campo;
    `),
    createRequest().query(`
      SELECT DISTINCT id_variedad, nombre_variedad
      FROM VW_Calicatas_PBI
      WHERE ${baseWhere}
        AND @gen_fundo IS NOT NULL
        AND @gen_campo IS NOT NULL
        AND gen_fundo = @gen_fundo
        AND gen_campo = @gen_campo
      ORDER BY nombre_variedad;
    `),
    createRequest().query(`
      SELECT DISTINCT gen_cuartel AS id_cuartel, nombre_cuartel
      FROM VW_Calicatas_PBI
      WHERE ${baseWhere}
        AND @gen_fundo IS NOT NULL
        AND @gen_campo IS NOT NULL
        AND @id_variedad IS NOT NULL
        AND gen_fundo = @gen_fundo
        AND gen_campo = @gen_campo
        AND id_variedad = @id_variedad
      ORDER BY nombre_cuartel;
    `),
  ]);

  return {
    fundos: fundosResult.recordset,
    campos: camposResult.recordset,
    variedades: variedadesResult.recordset,
    cuarteles: cuartelesResult.recordset,
  };
}

module.exports = {
  getLogoBase64,
  insertMultipleDatosCalicata,
  insertCalicata,
  insertDatosCalicata,
  existeDatosCalicata,
  countDatosCalicata,
  getCalicataById,
  getPreviousCalicataByContext,
  getCalicataComparisonContext,
  getDatosCalicataById,
  getPanelAlertasData,
  getPanelAlertasFilterOptions,
  deleteCalicata,
  updateCalicata,
  getRegistroCalicatas,
  getCalicatasPorFiltros,
  getDetallesCalicataReporte,
  getCalicataPdfData,
  getFundosReporteGeneral,
  getOpcionesReporteGeneral,
  getReporteGeneralData,
  getReporteCantidadCalicatas,
  getTemporadasReporteCantidad,
  getOpcionesReporteCantidad
};
