const { sql, poolPromise } = require('../db');

async function insertarSFR({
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
  gen_cuartel,
  id_usuario
}) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('fecha', sql.Date, fecha)
      .input('ce_sfr', sql.Decimal(5, 2), ce_sfr)
      .input('ph_sfr', sql.Decimal(5, 2), ph_sfr)
      .input('conductividad_agua', sql.Decimal(5, 2), conductividad_agua)
      .input('ph_agua', sql.Decimal(5, 2), ph_agua)
      .input('horas_riego', sql.Decimal(5, 2), horas_riego)
      .input('frecuencia_riego', sql.Decimal(5, 2), frecuencia_riego)
      .input('id_estadofenologico', sql.Int, id_estadofenologico)
      .input('observaciones', sql.NVarChar(sql.MAX), observaciones)
      .input('gen_fundo', sql.Int, gen_fundo)
      .input('gen_campo', sql.Int, gen_campo)
      .input('gen_variedad', sql.Int, gen_variedad)
      .input('gen_cuartel', sql.Int, gen_cuartel)
      .input('id_usuario', sql.Int, id_usuario)
      .query(`
        INSERT INTO DatosSFR (
          fecha, ce_sfr, ph_sfr, conductividad_agua, ph_agua,
          horas_riego, frecuencia_riego, id_estadofenologico,
          observaciones, gen_fundo, gen_campo, gen_variedad, gen_cuartel,
          id_usuario
        )
        OUTPUT INSERTED.id_sfr
        VALUES (
          @fecha, @ce_sfr, @ph_sfr, @conductividad_agua, @ph_agua,
          @horas_riego, @frecuencia_riego, @id_estadofenologico,
          @observaciones, @gen_fundo, @gen_campo, @gen_variedad, @gen_cuartel,
          @id_usuario
        )
      `);
      return result.recordset[0].id_sfr;
  } catch (err) {
    console.error('❌ Error insertando en DatosSFR:', err);
    throw err;
  }
}


async function getCuartelesSFR(idFundo, idCampo, idVariedad) {
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('idFundo', idFundo)
            .input('idCampo', idCampo)
            .input('idVariedad', idVariedad)
            .query(`
                SELECT CODIGO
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


module.exports = {
  insertarSFR,
  getCuartelesSFR
};
