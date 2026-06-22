const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const calicatasModel = require('../models/calicatasModels');
const calicatasRepository = require('../repositories/calicatasRepository');
const { formatDateForDisplay, formatDateForInput } = require('../utils/dateUtils');

const CANTIDAD_CALICATAS_PER_PAGE = 15;

function parseOptionalPositiveInt(value) {
    const parsed = Number.parseInt(value, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function normalizeZona(value) {
    return String(value || '').toUpperCase() === 'VICUNA' ? 'VICUNA' : 'COPIAPO';
}

function isIsoDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year
        && date.getUTCMonth() === month - 1
        && date.getUTCDate() === day;
}

function previousIsoDate(value) {
    const date = new Date(`${value}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - 1);
    return formatDateForInput(date);
}

function normalizeCantidadCalicatasDates(query, temporada) {
    const seasonStart = temporada.fechaInicio;
    const seasonEnd = previousIsoDate(temporada.fechaFinExclusiva);
    let fechaDesde = isIsoDate(query.fecha_desde) ? query.fecha_desde : seasonStart;
    let fechaHasta = isIsoDate(query.fecha_hasta) ? query.fecha_hasta : seasonEnd;

    fechaDesde = fechaDesde < seasonStart ? seasonStart : fechaDesde;
    fechaDesde = fechaDesde > seasonEnd ? seasonEnd : fechaDesde;
    fechaHasta = fechaHasta < seasonStart ? seasonStart : fechaHasta;
    fechaHasta = fechaHasta > seasonEnd ? seasonEnd : fechaHasta;

    if (fechaDesde > fechaHasta) {
        fechaDesde = seasonStart;
        fechaHasta = seasonEnd;
    }

    return { fechaDesde, fechaHasta, seasonStart, seasonEnd };
}

function buildCantidadCalicatasUrl(path, selected, page) {
    const params = new URLSearchParams(selected);
    if (page) params.set('pagina', String(page));
    return `${path}?${params.toString()}`;
}

function paginateCantidadCalicatas(rows, requestedPage, selected) {
    const totalItems = rows.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / CANTIDAD_CALICATAS_PER_PAGE);
    const parsedPage = Number.parseInt(requestedPage, 10);
    const page = totalPages === 0
        ? 1
        : Math.min(Math.max(Number.isInteger(parsedPage) ? parsedPage : 1, 1), totalPages);
    const startIndex = (page - 1) * CANTIDAD_CALICATAS_PER_PAGE;
    const pages = [];

    for (let number = 1; number <= totalPages; number += 1) {
        pages.push({
            number,
            active: number === page,
            url: buildCantidadCalicatasUrl('/calicatas/reporte-cantidad', selected, number),
        });
    }

    return {
        rows: rows.slice(startIndex, startIndex + CANTIDAD_CALICATAS_PER_PAGE),
        pagination: {
            page,
            totalItems,
            totalPages,
            startItem: totalItems === 0 ? 0 : startIndex + 1,
            endItem: Math.min(startIndex + CANTIDAD_CALICATAS_PER_PAGE, totalItems),
            pages,
            previousUrl: page > 1
                ? buildCantidadCalicatasUrl('/calicatas/reporte-cantidad', selected, page - 1)
                : '',
            nextUrl: page < totalPages
                ? buildCantidadCalicatasUrl('/calicatas/reporte-cantidad', selected, page + 1)
                : '',
        },
    };
}

function drawCantidadCalicatasPdfHeader(doc, context) {
    const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    doc.fillColor('#007a3d').font('Helvetica-Bold').fontSize(16)
        .text('Cantidad de calicatas', doc.page.margins.left, 32, {
            width: contentWidth,
            align: 'center',
        });
    doc.fillColor('#2f3b2f').font('Helvetica').fontSize(8.5)
        .text(
            `Temporada: ${context.temporada} | Fecha desde: ${context.fechaDesde} | Fecha hasta: ${context.fechaHasta} | Zona: ${context.zona}`,
            doc.page.margins.left,
            58,
            { width: contentWidth, align: 'center', lineBreak: false }
        );
    doc.fillColor('#6f7a6a').fontSize(8)
        .text(
            `Fundo: ${context.fundo} | Campo: ${context.campo} | Variedad: ${context.variedad} | Cuartel: ${context.cuartel}`,
            doc.page.margins.left,
            74,
            { width: contentWidth, align: 'center', lineBreak: false }
        );
    doc.text(
        `Total calicatas: ${context.totalCalicatas} | Agrupaciones exportadas: ${context.totalAgrupaciones}`,
        doc.page.margins.left,
        90,
        { width: contentWidth, align: 'center', lineBreak: false }
    );

    return 112;
}

function drawCantidadCalicatasPdfTable(doc, rows, headerContext) {
    const columns = [
        { label: 'Temporada', key: 'temporada', x: 36, width: 80 },
        { label: 'Fundo', key: 'nombre_fundo', x: 116, width: 155 },
        { label: 'Campo', key: 'nombre_campo', x: 271, width: 145 },
        { label: 'Variedad', key: 'nombre_variedad', x: 416, width: 145 },
        { label: 'Cuartel', key: 'nombre_cuartel', x: 561, width: 140 },
        { label: 'Cantidad', key: 'cantidad_calicatas', x: 701, width: 104 },
    ];
    const rowHeight = 22;
    const bottomLimit = doc.page.height - doc.page.margins.bottom - 24;

    const drawTableHeader = (y) => {
        doc.rect(36, y, 769, rowHeight).fill('#2f7d4a');
        columns.forEach(column => {
            doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8)
                .text(column.label, column.x + 4, y + 7, { width: column.width - 8, align: column.key === 'cantidad_calicatas' ? 'right' : 'left' });
        });
        return y + rowHeight;
    };

    let y = drawTableHeader(drawCantidadCalicatasPdfHeader(doc, headerContext));
    rows.forEach((row, index) => {
        if (y + rowHeight > bottomLimit) {
            doc.addPage();
            y = drawTableHeader(drawCantidadCalicatasPdfHeader(doc, headerContext));
        }
        doc.rect(36, y, 769, rowHeight).fill(index % 2 === 0 ? '#fffdf9' : '#faf6ef');
        columns.forEach(column => {
            doc.fillColor('#2f3b2f').font('Helvetica').fontSize(7.5)
                .text(String(row[column.key] ?? ''), column.x + 4, y + 6, {
                    width: column.width - 8,
                    height: rowHeight - 8,
                    ellipsis: true,
                    align: column.key === 'cantidad_calicatas' ? 'right' : 'left',
                });
        });
        y += rowHeight;
    });
}

function drawCantidadCalicatasPdfFooters(doc) {
    const range = doc.bufferedPageRange();
    for (let index = range.start; index < range.start + range.count; index += 1) {
        doc.switchToPage(index);
        doc.fillColor('#6f7a6a').font('Helvetica').fontSize(7.5);

        const lineHeight = doc.currentLineHeight(true);
        const footerY = doc.page.maxY() - lineHeight - 2;

        doc
            .text(
                `Página ${index - range.start + 1} de ${range.count}`,
                doc.page.margins.left,
                footerY,
                {
                    width: doc.page.width - doc.page.margins.left - doc.page.margins.right,
                    align: 'center',
                    lineBreak: false,
                }
            );
    }
}

async function getCantidadCalicatasContext(query = {}) {
    const zona = normalizeZona(query.zona);
    const temporadas = await calicatasRepository.getTemporadasReporteCantidad(zona);
    const requestedSeason = temporadas.find(item => item.value === query.temporada) || null;
    const temporada = requestedSeason || temporadas[0] || null;

    if (!temporada) {
        return { temporadas, temporada: null, filtros: null, opciones: { fundos: [], campos: [], variedades: [], cuarteles: [] } };
    }

    const filtros = {
        temporada: temporada.value,
        zona,
        ...normalizeCantidadCalicatasDates(requestedSeason ? query : {}, temporada),
        genFundo: parseOptionalPositiveInt(query.gen_fundo),
        genCampo: parseOptionalPositiveInt(query.gen_campo),
        idVariedad: parseOptionalPositiveInt(query.id_variedad),
        genCuartel: parseOptionalPositiveInt(query.gen_cuartel),
    };
    let opciones = await calicatasRepository.getOpcionesReporteCantidad(filtros);

    if (filtros.genFundo && !opciones.fundos.some(row => Number(row.id_fundo) === filtros.genFundo)) {
        filtros.genFundo = null;
        filtros.genCampo = null;
        filtros.idVariedad = null;
        filtros.genCuartel = null;
        opciones = await calicatasRepository.getOpcionesReporteCantidad(filtros);
    } else if (filtros.genCampo && !opciones.campos.some(row => Number(row.id_campo) === filtros.genCampo)) {
        filtros.genCampo = null;
        filtros.idVariedad = null;
        filtros.genCuartel = null;
        opciones = await calicatasRepository.getOpcionesReporteCantidad(filtros);
    } else if (filtros.idVariedad && !opciones.variedades.some(row => Number(row.id_variedad) === filtros.idVariedad)) {
        filtros.idVariedad = null;
        filtros.genCuartel = null;
        opciones = await calicatasRepository.getOpcionesReporteCantidad(filtros);
    } else if (filtros.genCuartel && !opciones.cuarteles.some(row => Number(row.id_cuartel) === filtros.genCuartel)) {
        filtros.genCuartel = null;
        opciones = await calicatasRepository.getOpcionesReporteCantidad(filtros);
    }

    return { temporadas, temporada, filtros, opciones };
}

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

async function showReporteCantidadCalicatas(req, res) {
    try {
        const { temporadas, temporada, filtros, opciones } = await getCantidadCalicatasContext(req.query);
        const reporte = filtros
            ? await calicatasRepository.getReporteCantidadCalicatas(filtros)
            : {
                rows: [],
                resumen: { total_calicatas: 0, total_fundos: 0, total_campos: 0, total_variedades: 0, total_cuarteles: 0 },
                validacion: { suma_agrupada: 0, total_calicatas: 0, coincide: true },
            };
        const usuario = req.session?.usuario || req.user || null;
        const selected = {
            temporada: filtros?.temporada || '',
            fecha_desde: filtros?.fechaDesde || '',
            fecha_hasta: filtros?.fechaHasta || '',
            zona: filtros?.zona || normalizeZona(req.query.zona),
            gen_fundo: filtros?.genFundo || '',
            gen_campo: filtros?.genCampo || '',
            id_variedad: filtros?.idVariedad || '',
            gen_cuartel: filtros?.genCuartel || '',
        };
        const exportParams = new URLSearchParams(selected).toString();
        const pagedReport = paginateCantidadCalicatas(reporte.rows, req.query.pagina, selected);

        res.render('calicatas/reporte_cantidad_calicatas', {
            usuario,
            temporadas,
            temporada,
            selected,
            opciones,
            rows: pagedReport.rows,
            resumen: reporte.resumen,
            validacion: reporte.validacion,
            pagination: pagedReport.pagination,
            exportUrl: `/calicatas/reporte-cantidad/excel?${exportParams}`,
            exportPdfUrl: `/calicatas/reporte-cantidad/pdf?${exportParams}`,
        });
    } catch (error) {
        console.error('Error mostrando reporte de cantidad de calicatas:', error);
        res.status(500).send('Error obteniendo el reporte de cantidad de calicatas.');
    }
}

async function exportReporteCantidadCalicatasPdf(req, res) {
    try {
        const { temporada, filtros, opciones } = await getCantidadCalicatasContext(req.query);
        if (!temporada || !filtros) {
            return res.status(404).send('No hay temporadas con datos para la zona seleccionada.');
        }

        const reporte = await calicatasRepository.getReporteCantidadCalicatas(filtros);
        const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36, bufferPages: true });
        const zonaLabel = filtros.zona === 'VICUNA' ? 'Vicuña' : 'Copiapó';
        const fundoLabel = filtros.genFundo
            ? opciones.fundos.find(row => Number(row.id_fundo) === filtros.genFundo)?.nombre_fundo || filtros.genFundo
            : 'Todos';
        const campoLabel = filtros.genCampo
            ? opciones.campos.find(row => Number(row.id_campo) === filtros.genCampo)?.nombre_campo || filtros.genCampo
            : 'Todos';
        const variedadLabel = filtros.idVariedad
            ? opciones.variedades.find(row => Number(row.id_variedad) === filtros.idVariedad)?.nombre_variedad || filtros.idVariedad
            : 'Todas';
        const cuartelLabel = filtros.genCuartel
            ? opciones.cuarteles.find(row => Number(row.id_cuartel) === filtros.genCuartel)?.nombre_cuartel || filtros.genCuartel
            : 'Todos';
        const fileName = `cantidad_calicatas_${filtros.zona.toLowerCase()}_${temporada.value}.pdf`;

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        doc.pipe(res);

        drawCantidadCalicatasPdfTable(doc, reporte.rows, {
            temporada: temporada.value,
            fechaDesde: filtros.fechaDesde,
            fechaHasta: filtros.fechaHasta,
            zona: zonaLabel,
            fundo: fundoLabel,
            campo: campoLabel,
            variedad: variedadLabel,
            cuartel: cuartelLabel,
            totalCalicatas: reporte.resumen.total_calicatas || 0,
            totalAgrupaciones: reporte.rows.length,
        });
        drawCantidadCalicatasPdfFooters(doc);
        doc.end();
    } catch (error) {
        console.error('Error exportando cantidad de calicatas a PDF:', error);
        res.status(500).send('Error generando PDF.');
    }
}

async function exportReporteCantidadCalicatasExcel(req, res) {
    try {
        const { temporada, filtros } = await getCantidadCalicatasContext(req.query);
        if (!temporada || !filtros) {
            return res.status(404).send('No hay temporadas con datos para la zona seleccionada.');
        }
        const reporte = await calicatasRepository.getReporteCantidadCalicatas(filtros);
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Sistema de Calicatas';
        workbook.created = new Date();

        const worksheet = workbook.addWorksheet('Cantidad de calicatas');
        worksheet.columns = [
            { header: 'Temporada', key: 'temporada', width: 14 },
            { header: 'Fundo', key: 'fundo', width: 28 },
            { header: 'Campo', key: 'campo', width: 26 },
            { header: 'Variedad', key: 'variedad', width: 24 },
            { header: 'Cuartel', key: 'cuartel', width: 18 },
            { header: 'Cantidad de calicatas', key: 'cantidad', width: 22 },
        ];

        reporte.rows.forEach(row => {
            worksheet.addRow({
                temporada: row.temporada,
                fundo: row.nombre_fundo || '',
                campo: row.nombre_campo || '',
                variedad: row.nombre_variedad || '',
                cuartel: row.nombre_cuartel || '',
                cantidad: Number(row.cantidad_calicatas || 0),
            });
        });

        worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        worksheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF2F7D4A' },
        };
        worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
        worksheet.views = [{ state: 'frozen', ySplit: 1 }];
        worksheet.autoFilter = { from: 'A1', to: 'F1' };
        worksheet.eachRow(row => {
            row.eachCell(cell => {
                cell.border = {
                    top: { style: 'thin', color: { argb: 'FFD8C9B6' } },
                    left: { style: 'thin', color: { argb: 'FFD8C9B6' } },
                    bottom: { style: 'thin', color: { argb: 'FFD8C9B6' } },
                    right: { style: 'thin', color: { argb: 'FFD8C9B6' } },
                };
            });
        });

        const fileName = `cantidad_calicatas_${filtros.zona.toLowerCase()}_${temporada.value}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        console.error('Error exportando cantidad de calicatas a Excel:', error);
        res.status(500).send('Error generando Excel.');
    }
}

async function getOpcionesReporteCantidadCalicatas(req, res) {
    try {
        const { temporadas, temporada, filtros, opciones } = await getCantidadCalicatasContext(req.query);
        res.json({ temporadas, temporada, selected: filtros, ...opciones });
    } catch (error) {
        console.error('Error obteniendo opciones del reporte de cantidad:', error);
        res.status(500).json({ error: 'Error obteniendo opciones del reporte.' });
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
  showReporteCantidadCalicatas,
  exportReporteCantidadCalicatasExcel,
  exportReporteCantidadCalicatasPdf,
  getOpcionesReporteCantidadCalicatas,
};
