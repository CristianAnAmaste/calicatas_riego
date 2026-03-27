const express = require('express');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require ('path');
const router = express.Router();
const calicatasModel = require('../models/calicatasModels');// Importa models para el controlador
const calicatasController = require('../controllers/calicatasController'); // Importar el controlador
const { ensureAuthenticated, ensureAdmin} = require('./auth');
const { sql, poolPromise } = require('../db');
const multer = require('multer');
const { formatDateForDisplay, formatDateForInput } = require('../utils/dateUtils');




// Verifica que las funciones existan antes de usarlas
if (!calicatasController.getCampos || !calicatasController.getCuarteles) {
    throw new Error("Error en rutas: 'getSectores' o 'getCuarteles' no están definidas en calicatasController.");
}
if (!calicatasController.insertCalicata || !calicatasController.insertDatosCalicata) {
    throw new Error("Error en rutas: 'insertCalicata' o 'insertDatosCalicata' no están definidas en calicatasController.");
}

if (!calicatasController.insertDatosCalicata) {
    throw new Error("Error en rutas: 'insertDatosCalicata' no está definida en calicatasController.");
}


const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }  // Limitar tamaño de imagen a 5 MB
});

// Ruta para mostrar el formulario
router.get('/form', ensureAuthenticated, calicatasController.showForm);
router.get('/panel-alertas', ensureAuthenticated, calicatasController.showPanelAlertas);
router.get('/panel-alertas/opciones', ensureAuthenticated, calicatasController.getPanelAlertasFilterOptions);
router.get('/panel-alertas/pdf', ensureAuthenticated, calicatasController.exportPanelAlertasPdf);
router.get('/panel-alertas/pdf/:id_calicata', ensureAuthenticated, calicatasController.exportPanelAlertaComparacionPdf);


// Rutas dinámicas
router.get('/getFundos', calicatasController.getFundos);
router.get('/getCampos/:idFundo', calicatasController.getCampos);
router.get('/getVariedades/:idCampo', async (req, res) => {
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
});

/*router.get('/registro_calicata', ensureAuthenticated, async (req, res) => {
    try {
        const { gen_fundo, gen_campo, id_variedad } = req.query;
        const pool = await poolPromise;
        console.log("parametros recibidos: " , {gen_fundo,gen_campo,id_variedad});
        let query = `
            SELECT c.id_calicata, c.fecha, 
                   f.Nombre, ca.Nombre, v.Nombre, c.gen_cuartel
            FROM Calicatas_Nueva c
            JOIN GEN_FUNDO f ON c.gen_fundo = f.gen_fundo
            JOIN GEN_CAMPO ca ON c.gen_campo = ca.gen_campo
            JOIN GEN_VARIEDAD v ON c.id_variedad = v.gen_variedad
            WHERE c.id_usuario = @id_usuario
        `;

        if (gen_fundo) query += " AND c.gen_fundo = @gen_fundo";
        if (gen_campo) query += " AND c.gen_campo = @gen_campo";
        if (id_variedad) query += " AND c.id_variedad = @id_variedad";

        query += " ORDER BY c.fecha DESC";

        const request = pool.request()
            .input('id_usuario', sql.Int, req.user.id);

        if (gen_fundo) request.input('gen_fundo', sql.Int, gen_fundo);
        if (gen_campo) request.input('gen_campo', sql.Int, gen_campo);
        if (id_variedad) request.input('id_variedad', sql.Int, id_variedad);

        const result = await request.query(query);

        // Obtener listas de filtros
        const fundos = await pool.request().query("SELECT gen_fundo, Nombre FROM GEN_FUNDO");
        const campos = await pool.request().query("SELECT gen_campo, Nombre FROM GEN_CAMPO");
        const variedades = await pool.request().query("SELECT gen_variedad, Nombre FROM gen_variedad");

        console.log("✅ Fundos obtenidos:", fundos.recordset.length);
        console.log("✅ Campos obtenidos:", campos.recordset.length);
        console.log("✅ Variedades obtenidas:", variedades.recordset.length);

        res.render('registro_calicatas', {
            calicatas: result.recordset,
            fundos: fundos.recordset,
            campos: campos.recordset,
            variedades: variedades.recordset,
            gen_fundo,
            gen_campo,
            id_variedad
        });

    } catch (err) {
        console.error("❌ Error obteniendo calicatas:", err);
        res.status(500).send("Error obteniendo calicatas.");
    }
});*/

router.get('/registro_calicata', ensureAuthenticated, async (req, res) => {
    try {
        const { gen_fundo, gen_campo, id_variedad } = req.query;
        const pool = await poolPromise;

        console.log("📌 Parámetros recibidos:", { gen_fundo, gen_campo, id_variedad });

        // ✅ Obtener las calicatas (si hay filtros, aplicarlos) c.conductividad_electrica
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

        const request = pool.request().input('id_usuario', sql.Int, req.user.id);

        if (gen_fundo) {
            query += " AND c.gen_fundo = @gen_fundo";
            request.input('gen_fundo', sql.Int, gen_fundo);
        }
        if (gen_campo) {
            query += " AND c.gen_campo = @gen_campo";
            request.input('gen_campo', sql.Int, gen_campo);
        }
        if (id_variedad) {
            query += " AND c.id_variedad = @id_variedad";
            request.input('id_variedad', sql.Int, id_variedad);
        }

        query += " ORDER BY c.fecha DESC";

        const result = await request.query(query);
        const calicatas = result.recordset || []; // ⚠️ Asegurar que `calicatas` no sea undefined

        // ✅ Obtener filtros disponibles
        const fundos = await calicatasModel.getFundos();
        console.log("✅ Fundos obtenidos:", fundos.length);

        res.render('registro_calicatas', {
            calicatas, // 👈 Asegurar que siempre se pase al EJS
            fundos, 
            gen_fundo,
            gen_campo,
            id_variedad            
        });

    } catch (err) {
        console.error("❌ Error obteniendo calicatas:", err);
        res.status(500).send("Error obteniendo calicatas.");
    }
});



router.get('/getCuarteles/:fundo/:campo/:variedad', async (req, res) => {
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
  });
  

//router.get('/getCuarteles/:idSector', calicatasController.getCuarteles);
//router.get('/getVariedades', calicatasController.getVariedades);
router.get('/getVigor', calicatasController.getVigor);
router.get('/getEstadoFenologico', calicatasController.getEstadoFenologico);
router.get('/getMetodos', calicatasController.getMetodos);

// Obtener los campos según el fundo seleccionado
router.get('/getCampos/:gen_fundo', async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('gen_fundo', sql.Int, req.params.gen_fundo)
            .query('SELECT gen_campo, Nombre FROM GEN_CAMPO WHERE gen_fundo = @gen_fundo ORDER BY Nombre' );

        res.json(result.recordset);
    } catch (err) {
        console.error('❌ Error obteniendo campos:', err);
        res.status(500).send('Error obteniendo campos');
    }
});

// Obtener las variedades según el campo seleccionado
router.get('/getVariedades/:gen_campo', async (req, res) => {
    try {
        let { gen_campo } = req.params;

        console.log(`Recibido gen_campo: ${gen_campo}`);

        // Validar que el parámetro sea un número válido
        if (!gen_campo || isNaN(gen_campo) || gen_campo === "undefined") {
            return res.status(400).json({ error: 'Parámetro gen_campo inválido' });
        }

        const pool = await poolPromise;
        const result = await pool.request()
            .input('gen_campo', sql.Int, parseInt(gen_campo))
            .query('SELECT id_variedad, Nombre FROM VariedadUva WHERE gen_campo = @gen_campo ORDER BY Nombre');

        console.log(`✅ Variedades obtenidas para gen_campo=${gen_campo}:`, result.recordset);
        res.json(result.recordset);
    } catch (err) {
        console.error('❌ Error obteniendo variedades:', err);
        res.status(500).send('Error obteniendo variedades');
    }
});

// Nueva ruta para mostrar el formulario de ingreso de datos de la calicata
router.get('/datos/:id_calicata', ensureAuthenticated, async (req, res) => {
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
});

router.get('/getCalicatas/:idFundo/:idCampo/:idVariedad', async (req, res) => {
    const { idFundo, idCampo, idVariedad } = req.params;
    const { fecha_inicio, fecha_fin } = req.query;

    console.log("📩 Recibido en Backend:", { idFundo, idCampo, idVariedad, fecha_inicio, fecha_fin });

    if (!fecha_inicio || !fecha_fin) {
        return res.status(400).json({ error: "Debe proporcionar un rango de fechas válido" });
    }

    try {
        const pool = await poolPromise; // ✅ IMPORTANTE: Obtener la conexión a la BD

        const query = `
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
        `;

        const result = await pool.request()
            .input('idFundo', sql.Int, idFundo)
            .input('idCampo', sql.Int, idCampo)
            .input('idVariedad', sql.Int, idVariedad)
            .input('fecha_inicio', sql.Date, fecha_inicio)
            .input('fecha_fin', sql.Date, fecha_fin)
            .query(query);

        console.log("✅ Consulta ejecutada, registros obtenidos:", result.recordset.length);
        res.json(result.recordset);
    } catch (error) {
        console.error("❌ Error en la consulta SQL:", error);
        res.status(500).json({ error: "Error obteniendo datos de la base de datos" });
    }
});


router.get('/getDetalles/:idCalicata', async (req, res) => {
    try {
        const { idCalicata } = req.params;
        console.log(`📩 Solicitando detalles para calicata ID: ${idCalicata}`);

        if (!idCalicata || isNaN(idCalicata)) {
            return res.status(400).json({ error: 'ID de calicata inválido' });
        }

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

        console.log('✅ Datos obtenidos:', result.recordset);
        res.json(result.recordset);

    } catch (error) {
        console.error('❌ Error obteniendo detalles de la calicata:', error);
        res.status(500).send('Error obteniendo detalles de la calicata.');
    }
});





//api para los pdf


router.get('/downloadPDF/:idCalicata', async (req, res) => {

    //poner las fechas dd-mm-yyyy
function formatearFecha(fecha) {
    return formatDateForDisplay(fecha);
}

    try {
        const { idCalicata } = req.params;
        console.log(`📩 Generando PDF para calicata ID: ${idCalicata}`);

        // Obtener datos de la calicata desde la BD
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
                    ts.nomtiposuelo AS tipo_suelo, -- Aquí se agrega el nombre del tipo de suelo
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

        if (result.recordset.length === 0) {
            return res.status(404).send('No se encontraron datos para esta calicata');
        }

        
        const calicata = result.recordset[0];

        // Crear documento PDF en memoria
        const doc = new PDFDocument({ margin: 50 });
        res.setHeader('Content-Disposition', `attachment; filename="calicata_${idCalicata}.pdf"`);
        res.setHeader('Content-Type', 'application/pdf');
        doc.pipe(res);

        // Título del documento
        doc.fontSize(16).text(`Informe de Calicata ID: ${idCalicata}`, { align: 'center' });
        doc.moveDown(1);

        // Posición para empezar a escribir la información general
        const textStartX = 50;
        const textStartY = 120;


        // Renderizar la imagen si existe (Al lado derecho)
        if (calicata.imagen) {
            try {
                const imageBuffer = Buffer.from(calicata.imagen);
                doc.image(imageBuffer, 350, textStartY, { fit: [150, 150] }); // Imagen a la derecha
            } catch (error) {
                console.error('❌ Error mostrando la imagen:', error);
            }
        }

        // Información general (a la izquierda)
        doc.fontSize(12)
            .text(`Fecha: ${formatearFecha(calicata.fecha)}`, textStartX, textStartY)
            .text(`Fundo: ${calicata.fundo}`)
            .text(`Campo: ${calicata.campo}`)
            .text(`Variedad: ${calicata.variedad}`)
            .text(`Cuartel: ${calicata.cuartel}`)
            .text(`Hilera: ${calicata.hilera}`)
            .text(`Num Planta: ${calicata.numplanta}`)
            .text(`Conduvidad Agua de Riego: ${calicata.conductividad_electrica}`)
            .text(`Tipo de Suelo: ${calicata.tipo_suelo || 'No especificado'}`)
            .moveDown(1);

        // Crear matrices de datos
        let humedadMatrix = {}, phMatrix = {}, conductividadMatrix = {};
        const profundidades = ["020", "2040", "4060", "6080"];
        const lados = ["OLR", "PLT", "LLR"];

        result.recordset.forEach(dato => {
            const lado = dato.nombre_lado;
            const profundidad = dato.rango_profundidad;

            if (!humedadMatrix[profundidad]) humedadMatrix[profundidad] = {};
            if (!phMatrix[profundidad]) phMatrix[profundidad] = {};
            if (!conductividadMatrix[profundidad]) conductividadMatrix[profundidad] = {};

            humedadMatrix[profundidad][lado] = dato.humedad;
            phMatrix[profundidad][lado] = dato.ph;
            conductividadMatrix[profundidad][lado] = dato.conductividad_electrica;
        });

        // Función para dibujar la tabla en el PDF
function drawTable(title, matrix) {
    doc.fontSize(12).fillColor('black').text(title, { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(9).font('Courier');

    const header = `Profundidad |   OLR   |   PLT   |   LLR`;
    const separator = '--------------------------------------';

    doc.text(header);
    doc.text(separator);

    profundidades.forEach(p => {
        const olr = matrix[p]?.OLR ?? '-';
        const plt = matrix[p]?.PLT ?? '-';
        const llr = matrix[p]?.LLR ?? '-';

        const line = `${p.padEnd(11)} | ${String(olr).padStart(6)}  | ${String(plt).padStart(6)}  | ${String(llr).padStart(6)}`;
        doc.text(line);
    });

    doc.moveDown(1);
}


        // Dibujar las tablas
        drawTable("Humedad (%)", humedadMatrix);
        drawTable("ph (°C)", phMatrix);
        drawTable("Conductividad Eléctrica", conductividadMatrix);

        // ✅ Mostrar Observaciones al final
        doc.moveDown(1);
        doc.fontSize(12).text('Observaciones:', { underline: true });
        doc.fontSize(10).text(calicata.observaciones || 'No hay info.');
        doc.moveDown(1);

        doc.end();

    } catch (error) {
        console.error('❌ Error generando el PDF:', error);
        res.status(500).send('Error generando el PDF.');
    }
});




// Ruta 1: Renderizar la página de Reporte General (formulario)
router.get('/reporteGeneral', ensureAuthenticated, async (req, res) => {
    // Obtener lista de fundos desde la BD
    const pool = await poolPromise;
    const result = await pool.request().query('SELECT gen_fundo, Nombre FROM GEN_FUNDO');
    const fundos = result.recordset;
    const logoBase64 = await calicatasModel.getLogoBase64(); 
    // Renderizar la vista pasando la lista de fundos
    res.render('reporte_general', { fundos, logoBase64, cuarteles: [] });
});

router.get('/getOpcionesReporteGeneral', ensureAuthenticated, async (req, res) => {
    try {
        const { gen_fundo, gen_campo, id_variedad, gen_cuartel } = req.query;
        const pool = await poolPromise;

        const buildWhere = (exclude) => {
            const conditions = [];

            if (exclude !== 'gen_fundo' && gen_fundo) conditions.push('c.gen_fundo = @gen_fundo');
            if (exclude !== 'gen_campo' && gen_campo) conditions.push('c.gen_campo = @gen_campo');
            if (exclude !== 'id_variedad' && id_variedad) conditions.push('c.id_variedad = @id_variedad');
            if (exclude !== 'gen_cuartel' && gen_cuartel) conditions.push('c.gen_cuartel = @gen_cuartel');

            return conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        };

        const fundosRequest = pool.request();
        const camposRequest = pool.request();
        const variedadesRequest = pool.request();
        const cuartelesRequest = pool.request();

        if (gen_fundo) {
            fundosRequest.input('gen_fundo', sql.Int, gen_fundo);
            camposRequest.input('gen_fundo', sql.Int, gen_fundo);
            variedadesRequest.input('gen_fundo', sql.Int, gen_fundo);
            cuartelesRequest.input('gen_fundo', sql.Int, gen_fundo);
        }
        if (gen_campo) {
            fundosRequest.input('gen_campo', sql.Int, gen_campo);
            camposRequest.input('gen_campo', sql.Int, gen_campo);
            variedadesRequest.input('gen_campo', sql.Int, gen_campo);
            cuartelesRequest.input('gen_campo', sql.Int, gen_campo);
        }
        if (id_variedad) {
            fundosRequest.input('id_variedad', sql.Int, id_variedad);
            camposRequest.input('id_variedad', sql.Int, id_variedad);
            variedadesRequest.input('id_variedad', sql.Int, id_variedad);
            cuartelesRequest.input('id_variedad', sql.Int, id_variedad);
        }
        if (gen_cuartel) {
            fundosRequest.input('gen_cuartel', sql.Int, gen_cuartel);
            camposRequest.input('gen_cuartel', sql.Int, gen_cuartel);
            variedadesRequest.input('gen_cuartel', sql.Int, gen_cuartel);
            cuartelesRequest.input('gen_cuartel', sql.Int, gen_cuartel);
        }

        const [fundos, campos, variedades, cuarteles] = await Promise.all([
            fundosRequest.query(`
                SELECT DISTINCT
                    gf.gen_fundo AS id_fundo,
                    gf.Nombre AS nombre_fundo
                FROM Calicatas_Nueva c
                JOIN GEN_FUNDO gf ON gf.gen_fundo = c.gen_fundo
                ${buildWhere('gen_fundo')}
                ORDER BY gf.Nombre
            `),
            camposRequest.query(`
                SELECT DISTINCT
                    gc.gen_campo AS id_campo,
                    gc.Nombre AS nombre_campo
                FROM Calicatas_Nueva c
                JOIN GEN_CAMPO gc ON gc.gen_campo = c.gen_campo
                ${buildWhere('gen_campo')}
                ORDER BY gc.Nombre
            `),
            variedadesRequest.query(`
                SELECT DISTINCT
                    gv.gen_variedad AS id_variedad,
                    gv.Nombre AS nombre_variedad
                FROM Calicatas_Nueva c
                JOIN GEN_VARIEDAD gv ON gv.gen_variedad = c.id_variedad
                ${buildWhere('id_variedad')}
                ORDER BY gv.Nombre
            `),
            cuartelesRequest.query(`
                SELECT DISTINCT
                    gq.gen_cuartel AS id_cuartel,
                    gq.CODIGO AS codigo_cuartel
                FROM Calicatas_Nueva c
                JOIN GEN_CUARTEL gq ON gq.gen_cuartel = c.gen_cuartel
                ${buildWhere('gen_cuartel')}
                ORDER BY gq.CODIGO
            `)
        ]);

        res.json({
            fundos: fundos.recordset,
            campos: campos.recordset,
            variedades: variedades.recordset,
            cuarteles: cuarteles.recordset
        });
    } catch (error) {
        console.error('Error obteniendo opciones del reporte general:', error);
        res.status(500).json({ error: 'Error obteniendo opciones del reporte general.' });
    }
});

// Ruta 2: API para obtener datos del reporte general (JSON)
router.get('/getReporteGeneral', ensureAuthenticated, async (req, res) => {
    try {
        const { gen_fundo, gen_campo, id_variedad, gen_cuartel, fecha_inicio, fecha_fin, tipo_dato, pagina = 1, limite = 25 } = req.query;

        if (!gen_fundo && !gen_campo && !id_variedad && !gen_cuartel) {
            return res.status(400).json({ error: "Debe proporcionar al menos un filtro: Fundo, Campo, Variedad o Cuartel." });
        }

        const pool = await poolPromise;
        const request = pool.request()
    .input('gen_fundo', sql.Int, gen_fundo || null)
    .input('gen_campo', sql.Int, gen_campo || null)
    .input('id_variedad', sql.Int, id_variedad || null)
    .input('gen_cuartel', sql.Int, gen_cuartel || null); 

        let query = `
            WITH CalicatasFiltradas AS (
                SELECT 
                    id_calicata, fecha, gen_fundo, gen_campo, id_variedad, gen_cuartel, hilera, numplanta, 
                    id_estadofenologico, id_vigor, id_metodo,conductividad_agua,
                    nota_sistema_radicular, id_tiposuelo
                FROM Calicatas_Nueva
                WHERE (@gen_fundo IS NULL OR gen_fundo = @gen_fundo)
                AND (@gen_campo IS NULL OR gen_campo = @gen_campo)
                AND (@id_variedad IS NULL OR id_variedad = @id_variedad)
                AND (@gen_cuartel IS NULL OR gen_cuartel = @gen_cuartel)
                
        `;

        if (fecha_inicio) {
            query += " AND fecha >= @fecha_inicio";
            request.input('fecha_inicio', sql.Date, fecha_inicio);
        }
        if (fecha_fin) {
            query += " AND fecha <= @fecha_fin";
            request.input('fecha_fin', sql.Date, fecha_fin);
        }

        query += `)
            SELECT 
                CF.fecha,
                CF.id_calicata,
                GF.Nombre AS nombre_fundo,
                GC.Nombre AS nombre_campo,
                GV.Nombre AS nombre_variedad,
                GQ.CODIGO AS codigo_cuartel,
                CF.hilera,
                CF.numplanta,
                CF.conductividad_agua,
                CF.nota_sistema_radicular,
                TS.nomtiposuelo AS tipo_suelo,
                EF.nom_estadofenologico,
                V.nombre_vigor,
                M.nombre_metodo,
                JSON_QUERY((SELECT P.rango_profundidad AS profundidad, LP.nombre_lado AS lado, DC.humedad, DC.ph, DC.conductividad_electrica
                            FROM DatosCalicata DC
                            JOIN LadoPlanta LP ON DC.id_lado = LP.id_lado
                            JOIN Profundidad P ON DC.id_profundidad = P.id_profundidad
                            WHERE DC.id_calicata = CF.id_calicata
                            FOR JSON PATH)) AS datos
            FROM CalicatasFiltradas CF
            JOIN GEN_FUNDO GF ON CF.gen_fundo = GF.Gen_Fundo
            JOIN GEN_CAMPO GC ON CF.gen_campo = GC.Gen_Campo
            JOIN GEN_VARIEDAD GV ON CF.id_variedad = GV.gen_variedad
            JOIN GEN_CUARTEL GQ ON CF.gen_cuartel = GQ.GEN_CUARTEL
            JOIN vigor_planta V ON CF.id_vigor = V.id_vigor
            JOIN Metodo M ON CF.id_metodo = M.id_metodo
            JOIN estado_fenologico EF ON CF.id_estadofenologico = EF.id_estadofenologico
            LEFT JOIN TipoSuelo TS ON CF.id_tiposuelo = TS.id_tiposuelo
            ORDER BY CF.fecha DESC
            OFFSET ${(pagina - 1) * limite} ROWS FETCH NEXT ${limite} ROWS ONLY;`;

        const result = await request.query(query);

        const formattedResults = result.recordset.map(row => ({
            ...row,
            fecha: row.fecha ? formatDateForInput(row.fecha) : null,
            datos: row.datos ? JSON.parse(row.datos) : []
        }));

        // Obtener total de registros
        const totalRequest = pool.request()
            .input('gen_fundo', sql.Int, gen_fundo)
            .input('gen_campo', sql.Int, gen_campo || null)
            .input('id_variedad', sql.Int, id_variedad || null)
            .input('gen_cuartel', sql.Int, gen_cuartel || null);

        let totalQuery = `
            SELECT COUNT(*) AS total
            FROM Calicatas_Nueva
            WHERE (@gen_fundo IS NULL OR gen_fundo = @gen_fundo)
              AND (@gen_campo IS NULL OR gen_campo = @gen_campo)
              AND (@id_variedad IS NULL OR id_variedad = @id_variedad)
              AND (@gen_cuartel IS NULL OR gen_cuartel = @gen_cuartel)
        `;

        if (fecha_inicio) {
            totalQuery += " AND fecha >= @fecha_inicio";
            totalRequest.input('fecha_inicio', sql.Date, fecha_inicio);
        }
        if (fecha_fin) {
            totalQuery += " AND fecha <= @fecha_fin";
            totalRequest.input('fecha_fin', sql.Date, fecha_fin);
        }

        const totalRegistros = await totalRequest.query(totalQuery);
        
        const totalPaginas = Math.ceil(totalRegistros.recordset[0].total / limite);

        res.json({ data: formattedResults, totalPaginas });

    } catch (error) {
        console.error("Error en getReporteGeneral:", error);
        res.status(500).json({ error: "Error obteniendo el reporte general." });
    }
});




router.get('/confirmacion/:id_calicata', ensureAuthenticated, (req, res) => {
    const id_calicata = req.params.id_calicata;
    res.render('calicata_insertada', { id_calicata });
});
// Rutas para insertar datos
router.post('/insertCalicata', upload.single('imagen'), calicatasController.insertCalicata);
router.post('/insertDatosCalicata', calicatasController.insertDatosCalicata);


// Página de control de calicatas (solo admin)
/*router.get('/control', ensureAuthenticated, ensureAdmin, (req, res) => {
    if (!req.user || req.user.usuario !== 'admin') {
        return res.status(403).send('Acceso denegado');
    }

    res.render('control_calicata', { calicata: null, datos: [], buscado: false });
});*/

router.post('/control/buscar', ensureAuthenticated, async (req, res) => {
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
});

/*router.post('/control/buscar', ensureAuthenticated, async (req, res) => {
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
});*/ 



// Buscar una calicata por ID
router.get('/buscar/:id_calicata', ensureAuthenticated, async (req, res) => {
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
});


router.get('/control', ensureAuthenticated, ensureAdmin, (req, res) => {
  res.render('control_calicata', {
    calicata: null,
    datos: [],
    usuario: req.user,
    buscado: false
  });
});


// Eliminar calicata
router.post('/control/eliminar/:id_calicata', ensureAuthenticated, ensureAdmin, async (req, res) => {
    const { id_calicata } = req.params;
    try {
        const pool = await poolPromise;

        // Elimina los datos dependientes primero (DatosCalicata)
        await pool.request()
            .input('id', sql.Int, id_calicata)
            .query(`DELETE FROM DatosCalicata WHERE id_calicata = @id`);

        // Luego elimina la calicata principal
        await pool.request()
            .input('id', sql.Int, id_calicata)
            .query(`DELETE FROM Calicatas_Nueva WHERE id_calicata = @id`);

        res.redirect('/calicatas/control');
    } catch (error) {
        console.error('❌ Error eliminando calicata:', error);
        res.status(500).send('Error eliminando calicata');
    }
});

// Ruta para mostrar la vista de edición
router.get('/control/editar/:id_calicata', ensureAuthenticated, ensureAdmin, async (req, res) => {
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
  });


router.get('/ver/:id_calicata', ensureAuthenticated, async (req, res) => {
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
});


router.post('/buscar-calicata', ensureAuthenticated, async (req, res) => {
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
});


router.get('/buscar-calicata', ensureAuthenticated, (req, res) => {
    res.render('busca_calicata', { calicata: null, buscado: false });
});  
  

// Actualizar calicata
router.post('/actualizar/:id_calicata', ensureAuthenticated, async (req, res) => {
    const { id_calicata } = req.params;
    const { hilera, numplanta, observaciones, ph_agua, ce_agua, datos } = req.body;
    console.log("🔍 Body recibido:", req.body);

    try {
    const pool = await poolPromise;

    // 1. Actualizar Calicatas_Nueva
    await pool.request()
        .input('id', sql.Int, id_calicata)
        .input('hilera', sql.VarChar, hilera)
        .input('numplanta', sql.VarChar, numplanta)
        .input('observaciones', sql.VarChar, observaciones)
        .input('ph_agua', sql.Decimal(5, 2), ph_agua || 0)
        .input('ce_agua', sql.Decimal(5, 2), ce_agua || 0)
        .query(`
            UPDATE Calicatas_Nueva 
            SET hilera = @hilera,
                numplanta = @numplanta,
                observaciones = @observaciones,
                ph = @ph_agua,
                conductividad_agua = @ce_agua
            WHERE id_calicata = @id
        `);

    // ✅ Convertir datos a array
    const datosArray = Object.values(datos || {});

    // 2. Actualizar DatosCalicata
    for (const d of datosArray) {
        if (!d.id_dato || d.id_dato === '') {
            console.warn('⚠️ id_dato vacío, se omite:', d);
            continue;
        }

        await pool.request()
            .input('id_dato', sql.Int, d.id_dato)
            .input('humedad', sql.Decimal(5,2), d.humedad || 0)
            .input('ph', sql.Decimal(5,2), d.ph || 0)
            .input('conductividad', sql.Decimal(5,2), d.conductividad || 0)
            .query(`
                UPDATE DatosCalicata
                SET humedad = @humedad,
                    ph = @ph,
                    conductividad_electrica = @conductividad
                WHERE id_dato = @id_dato
            `);
    }

    res.redirect(`/calicatas/buscar/${id_calicata}`);
} catch (error) {
    console.error('❌ Error actualizando calicata:', error);
    res.status(500).send('Error actualizando calicata');
}
});

/*router.get('/dashboard', (req, res) => {
    res.render('dashboard', { usuario: req.session.usuario });
});*/


module.exports = router;




