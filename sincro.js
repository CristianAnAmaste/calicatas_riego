const express = require('express');
const sql = require('mssql');
const app = express();
const PORT = 3000;

// Conexión local
const configLocal = {
    user: 'sa',
    password: 'dba',
    server: 'localhost',
    database: 'SistemaRiego',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

// Conexión remota
const configRemoto = {
    user: 'cyanez',
    password: 'Atacama11380',
    server: '192.168.1.250',
    database: 'SistemaRiego',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

app.get('/sincronizar', async (req, res) => {
    try {
        // Conexión a bases de datos
        const poolLocal = await sql.connect(configLocal);
        const poolRemoto = await new sql.ConnectionPool(configRemoto).connect();

        // Obtener calicatas desde local
        const calicatas = await poolLocal.request().query('SELECT * FROM Calicatas_Nueva');
        const datos = await poolLocal.request().query('SELECT * FROM DatosCalicata');

        // Insertar calicatas y crear mapeo: id_calicataexcel → id_calicata nuevo del servidor
        const idMapeo = new Map();

        for (let cal of calicatas.recordset) {
            const result = await poolRemoto.request()
                .input('gen_fundo', sql.SmallInt, cal.gen_fundo)
                .input('gen_campo', sql.SmallInt, cal.gen_campo)
                .input('gen_cuartel', sql.SmallInt, cal.gen_cuartel)
                .input('id_variedad', sql.SmallInt, cal.id_variedad)
                .input('fecha', sql.Date, cal.fecha)
                .input('fecha_ultimo_riego', sql.Date, cal.fecha_ultimo_riego)
                .input('horas_riego', sql.Decimal(10, 2), cal.horas_riego)
                .input('frecuencia_riego', sql.Int, cal.frecuencia_riego)
                .input('id_vigor', sql.Int, cal.id_vigor)
                .input('ppmmhrs', sql.Decimal(10, 2), cal.ppmmhrs)
                .input('id_estadofenologico', sql.Int, cal.id_estadofenologico)
                .input('id_metodo', sql.Int, cal.id_metodo)
                .input('id_usuario', sql.Int, cal.id_usuario)
                .input('fecha_registro', sql.DateTime, cal.fecha_registro)
                .input('numplanta', sql.SmallInt, cal.numplanta)
                .input('hilera', sql.SmallInt, cal.hilera)
                .input('tipo_linea_riego', sql.VarChar(10), cal.tipo_linea_riego)
                .input('observaciones', sql.NVarChar(140), cal.observaciones)
                .input('imagen', sql.VarBinary, cal.imagen)
                .input('id_calicataexcel', sql.NChar(10), cal.id_calicataexcel) // ← este es el agregado
                .query(`
                    INSERT INTO Calicatas_Nueva (
                        gen_fundo, gen_campo, gen_cuartel, id_variedad, fecha, fecha_ultimo_riego, 
                        horas_riego, frecuencia_riego, id_vigor, ppmmhrs, id_estadofenologico, 
                        id_metodo, id_usuario, fecha_registro, numplanta, hilera, tipo_linea_riego, 
                        observaciones, imagen, id_calicataexcel
                    )
                    OUTPUT INSERTED.id_calicata
                    VALUES (
                        @gen_fundo, @gen_campo, @gen_cuartel, @id_variedad, @fecha, @fecha_ultimo_riego,
                        @horas_riego, @frecuencia_riego, @id_vigor, @ppmmhrs, @id_estadofenologico,
                        @id_metodo, @id_usuario, @fecha_registro, @numplanta, @hilera, @tipo_linea_riego,
                        @observaciones, @imagen, @id_calicataexcel
                    )
                `);

            const nuevoId = result.recordset[0].id_calicata;
            idMapeo.set(cal.id_calicataexcel?.toString().trim(), nuevoId);
        }

        res.send('✅ Sincronización completada correctamente');
    } catch (err) {
        console.error('❌ Error:', err);
        res.status(500).send('❌ Error durante la sincronización: ' + err.message);
    }
});

app.listen(PORT, () => {
    console.log(`🚀 API corriendo en http://localhost:${PORT}/sincronizar`);
});

