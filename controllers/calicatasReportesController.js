const PDFDocument = require('pdfkit');
const calicatasModel = require('../models/calicatasModels');
const calicatasRepository = require('../repositories/calicatasRepository');
const { formatDateForDisplay, formatDateForInput } = require('../utils/dateUtils');

async function showRegistroCalicatas(req, res) {
    try {
        const { gen_fundo, gen_campo, id_variedad } = req.query;
        console.log("📌 Parámetros recibidos:", { gen_fundo, gen_campo, id_variedad });
        const calicatas = await calicatasRepository.getRegistroCalicatas({
            idUsuario: req.user.id,
            genFundo: gen_fundo,
            genCampo: gen_campo,
            idVariedad: id_variedad,
        });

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
}

async function getCalicatas(req, res) {
    const { idFundo, idCampo, idVariedad } = req.params;
    const { fecha_inicio, fecha_fin } = req.query;

    console.log("📩 Recibido en Backend:", { idFundo, idCampo, idVariedad, fecha_inicio, fecha_fin });

    if (!fecha_inicio || !fecha_fin) {
        return res.status(400).json({ error: "Debe proporcionar un rango de fechas válido" });
    }

    try {
        const calicatas = await calicatasRepository.getCalicatasPorFiltros({
            idFundo,
            idCampo,
            idVariedad,
            fechaInicio: fecha_inicio,
            fechaFin: fecha_fin,
        });
        console.log("✅ Consulta ejecutada, registros obtenidos:", calicatas.length);
        res.json(calicatas);
    } catch (error) {
        console.error("❌ Error en la consulta SQL:", error);
        res.status(500).json({ error: "Error obteniendo datos de la base de datos" });
    }
}

async function getDetallesCalicata(req, res) {
    try {
        const { idCalicata } = req.params;
        console.log(`📩 Solicitando detalles para calicata ID: ${idCalicata}`);

        if (!idCalicata || isNaN(idCalicata)) {
            return res.status(400).json({ error: 'ID de calicata inválido' });
        }

        const detalles = await calicatasRepository.getDetallesCalicataReporte(idCalicata);
        console.log('✅ Datos obtenidos:', detalles);
        res.json(detalles);

    } catch (error) {
        console.error('❌ Error obteniendo detalles de la calicata:', error);
        res.status(500).send('Error obteniendo detalles de la calicata.');
    }
}

async function downloadCalicataPdf(req, res) {

    //poner las fechas dd-mm-yyyy
function formatearFecha(fecha) {
    return formatDateForDisplay(fecha);
}

    try {
        const { idCalicata } = req.params;
        console.log(`📩 Generando PDF para calicata ID: ${idCalicata}`);

        const pdfRows = await calicatasRepository.getCalicataPdfData(idCalicata);
        if (pdfRows.length === 0) {
            return res.status(404).send('No se encontraron datos para esta calicata');
        }
        const calicata = pdfRows[0];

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

        pdfRows.forEach(dato => {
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
}

async function showReporteGeneral(req, res) {
    const [fundos, especies, logoBase64] = await Promise.all([
        calicatasRepository.getFundosReporteGeneral(),
        calicatasModel.getEspecies(),
        calicatasModel.getLogoBase64(),
    ]);
    res.render('reporte_general', { fundos, especies, logoBase64, cuarteles: [] });
}

async function getOpcionesReporteGeneral(req, res) {
    try {
        const options = await calicatasRepository.getOpcionesReporteGeneral(req.query);
        res.json(options);
    } catch (error) {
        console.error('Error obteniendo opciones del reporte general:', error);
        res.status(500).json({ error: 'Error obteniendo opciones del reporte general.' });
    }
}

async function getReporteGeneral(req, res) {
    try {
        const {
            gen_especie,
            gen_fundo,
            gen_campo,
            id_variedad,
            gen_cuartel,
            fecha_inicio,
            fecha_fin,
            pagina = 1,
            limite = 25,
        } = req.query;

        const especieId = Number.parseInt(gen_especie, 10);
        const especieValida = Number.isInteger(especieId) && especieId > 0 ? especieId : null;

        if (!especieValida && !gen_fundo && !gen_campo && !id_variedad && !gen_cuartel) {
            return res.status(400).json({
                error: 'Debe proporcionar al menos un filtro: Especie, Fundo, Campo, Variedad o Cuartel.',
            });
        }

        const { rows, total } = await calicatasRepository.getReporteGeneralData({
            gen_especie: especieValida,
            gen_fundo,
            gen_campo,
            id_variedad,
            gen_cuartel,
            fecha_inicio,
            fecha_fin,
            pagina,
            limite,
        });

        const formattedResults = rows.map((row) => ({
            ...row,
            fecha: row.fecha ? formatDateForInput(row.fecha) : null,
            datos: row.datos ? JSON.parse(row.datos) : [],
        }));

        const totalPaginas = Math.ceil(total / limite);
        res.json({ data: formattedResults, totalPaginas });
    } catch (error) {
        console.error('Error en getReporteGeneral:', error);
        res.status(500).json({ error: 'Error obteniendo el reporte general.' });
    }
}

module.exports = {
  showRegistroCalicatas,
  getCalicatas,
  getDetallesCalicata,
  downloadCalicataPdf,
  showReporteGeneral,
  getOpcionesReporteGeneral,
  getReporteGeneral,
};
