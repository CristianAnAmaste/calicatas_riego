                document.addEventListener("DOMContentLoaded", function () {
                const especieSelect = document.getElementById('gen_especie');
                const fundoSelect = document.getElementById('gen_fundo');
                const campoSelect = document.getElementById('gen_campo');
                const variedadSelect = document.getElementById('id_variedad');
                const cuartelSelect = document.getElementById('gen_cuartel');
                const tipoDatoChecks = document.querySelectorAll('.tipo-dato'); // checkboxes
                const exportarPDF = document.getElementById('exportarPDF');
                const fechaInicio = document.getElementById('fecha_inicio');
                const fechaFin = document.getElementById('fecha_fin');
                const tablaBody = document.getElementById('tablaBody');
                const filtrarBtn = document.getElementById('filtrarReporte');
                const columnaDato = document.getElementById('columnaDato');
                const exportarBtn = document.getElementById('exportarExcel');
                const paginacionDiv = document.getElementById('paginacion');

                let paginaActual = 1;
                const limite = 25;
                let totalPaginas = 1;
                let ultimoLote = []; // <<< NUEVO: guardamos el dataset renderizado

                function resetReporte() {
                    tablaBody.innerHTML = `
                    <tr>
                      <td colspan="13" class="text-center text-muted">Seleccione filtros y genere el reporte.</td>
                    </tr>
                    `;
                    paginacionDiv.innerHTML = '';
                    exportarBtn.disabled = true;
                    exportarPDF.disabled = true;
                    ultimoLote = [];
                    paginaActual = 1;
                    totalPaginas = 1;
                }

                function llenarSelect(select, items, valueKey, textKey, placeholder, selectedValue = '') {
                    select.innerHTML = `<option value="">${placeholder}</option>`;
                    items.forEach(item => {
                    const option = document.createElement('option');
                    option.value = item[valueKey];
                    option.textContent = item[textKey];
                    if (selectedValue && String(selectedValue) === String(item[valueKey])) {
                        option.selected = true;
                    }
                    select.appendChild(option);
                    });
                    select.disabled = items.length === 0;
                }

                async function actualizarOpciones(reintento = false) {
                    if (!reintento) {
                    resetReporte();
                    }

                    const params = new URLSearchParams({
                    gen_especie: especieSelect.value,
                    gen_fundo: fundoSelect.value,
                    gen_campo: campoSelect.value,
                    id_variedad: variedadSelect.value,
                    gen_cuartel: cuartelSelect.value
                    });

                    const selectedEspecie = especieSelect.value;
                    const selectedFundo = fundoSelect.value;
                    const selectedCampo = campoSelect.value;
                    const selectedVariedad = variedadSelect.value;
                    const selectedCuartel = cuartelSelect.value;

                    const response = await fetch(`/calicatas/getOpcionesReporteGeneral?${params.toString()}`);
                    const { especies, fundos, campos, variedades, cuarteles } = await response.json();

                    llenarSelect(especieSelect, especies || [], 'gen_especie', 'nombre_especie', 'Todas las especies', selectedEspecie);
                    llenarSelect(fundoSelect, fundos || [], 'id_fundo', 'nombre_fundo', 'Seleccione un Fundo', selectedFundo);
                    llenarSelect(campoSelect, campos || [], 'id_campo', 'nombre_campo', 'Seleccione un Campo', selectedCampo);
                    llenarSelect(variedadSelect, variedades || [], 'id_variedad', 'nombre_variedad', 'Seleccione una Variedad', selectedVariedad);
                    llenarSelect(cuartelSelect, cuarteles || [], 'id_cuartel', 'codigo_cuartel', 'Seleccione un Cuartel', selectedCuartel);

                    let huboLimpieza = false;

                    if (selectedEspecie && !Array.from(especieSelect.options).some(opt => opt.value === String(selectedEspecie))) {
                    especieSelect.value = '';
                    huboLimpieza = true;
                    }
                    if (selectedFundo && !Array.from(fundoSelect.options).some(opt => opt.value === String(selectedFundo))) {
                    fundoSelect.value = '';
                    huboLimpieza = true;
                    }
                    if (selectedCampo && !Array.from(campoSelect.options).some(opt => opt.value === String(selectedCampo))) {
                    campoSelect.value = '';
                    huboLimpieza = true;
                    }
                    if (selectedVariedad && !Array.from(variedadSelect.options).some(opt => opt.value === String(selectedVariedad))) {
                    variedadSelect.value = '';
                    huboLimpieza = true;
                    }
                    if (selectedCuartel && !Array.from(cuartelSelect.options).some(opt => opt.value === String(selectedCuartel))) {
                    cuartelSelect.value = '';
                    huboLimpieza = true;
                    }

                    if (huboLimpieza && !reintento) {
                    await actualizarOpciones(true);
                    }
                }

                function formatearFecha(fecha) {
                    if (!fecha) return '';
                    const valor = typeof fecha === 'string' ? fecha.slice(0, 10) : '';
                    const match = valor.match(/^(\d{4})-(\d{2})-(\d{2})$/);

                    if (match) {
                        const [, anio, mes, dia] = match;
                        return `${dia}-${mes}-${anio}`;
                    }

                    const d = new Date(fecha);
                    if (Number.isNaN(d.getTime())) return '';

                    const dia = String(d.getUTCDate()).padStart(2, '0');
                    const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
                    const anio = d.getUTCFullYear();
                    return `${dia}-${mes}-${anio}`;
                }

                // ==== helpers de tipos ====
                function getTiposSeleccionados() {
                    const tipos = [...document.querySelectorAll('.tipo-dato:checked')].map(c => c.value);
                    return tipos.length ? tipos : ["humedad", "ph", "conductividad_electrica"];
                }
                function tiposToHeaderLabel(tipos) {
                    const map = { humedad: "Humedad", ph: "pH", conductividad_electrica: "C.Electrica" };
                    if (tipos.length === 3) return "Datos";
                    return tipos.map(t => map[t]).join(" + ");
                }
                function tiposToQueryParam(tipos) {
                    return (tipos.length === 3) ? "" : tipos.join(",");
                }

                function escapeHtml(value) {
                    return String(value ?? '')
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;')
                        .replace(/"/g, '&quot;')
                        .replace(/'/g, '&#39;');
                }

                function valorTabla(value) {
                    return value === null || value === undefined || value === '' ? '-' : escapeHtml(value);
                }

                function getColumnasCabeceraReporte() {
                    const headers = Array.from(document.querySelectorAll('#tablaReporte thead th'));
                    const datosIndex = headers.findIndex(header => header.id === 'columnaDato');
                    return datosIndex > 0 ? datosIndex : 11;
                }

                function textoObservacionCalicata(observaciones) {
                    const comentario = typeof observaciones === 'string' ? observaciones.trim() : '';
                    return comentario || 'No hay observaciones.';
                }

                // Máximo 2 checks
                tipoDatoChecks.forEach(chk => {
                    chk.addEventListener('change', () => {
                    const sel = [...document.querySelectorAll('.tipo-dato:checked')];
                    if (sel.length >= 2) {
                        [...document.querySelectorAll('.tipo-dato:not(:checked)')].forEach(c => c.disabled = true);
                    } else {
                        [...document.querySelectorAll('.tipo-dato')].forEach(c => c.disabled = false);
                    }
                    });
                });

                especieSelect.addEventListener('change', actualizarOpciones);
                fundoSelect.addEventListener('change', actualizarOpciones);
                campoSelect.addEventListener('change', actualizarOpciones);
                variedadSelect.addEventListener('change', actualizarOpciones);
                cuartelSelect.addEventListener('change', resetReporte);
                fechaInicio.addEventListener('change', resetReporte);
                fechaFin.addEventListener('change', resetReporte);

                // ====== carga con paginación ======
                window.cargarPagina = async function (pagina) {
                    paginaActual = pagina;
                    const idEspecie = especieSelect.value;
                    const idFundo = fundoSelect.value;
                    const idCampo = campoSelect.value;
                    const idVariedad = variedadSelect.value;
                    const idCuartel = cuartelSelect.value;
                    const tiposSel = getTiposSeleccionados();
                    const tipoQuery = tiposToQueryParam(tiposSel);
                    const fechaIni = fechaInicio.value;
                    const fechaFinVal = fechaFin.value;

                    if (!idEspecie && !idFundo && !idCampo && !idVariedad && !idCuartel) {
                    alert("Debe seleccionar al menos un filtro: Especie, Fundo, Campo, Variedad o Cuartel.");
                    return;
                    }

                    columnaDato.textContent = tiposToHeaderLabel(tiposSel);

                    const url = `/calicatas/getReporteGeneral?` +
                    `gen_especie=${idEspecie}&gen_fundo=${idFundo}&gen_campo=${idCampo}&id_variedad=${idVariedad}&gen_cuartel=${idCuartel}&` +
                    `fecha_inicio=${fechaIni}&fecha_fin=${fechaFinVal}&` +
                    `tipo_dato=${encodeURIComponent(tipoQuery)}&pagina=${pagina}&limite=${limite}`;

                    try {
                    const response = await fetch(url);
                    const { data, totalPaginas: total } = await response.json();
                    totalPaginas = total;
                    ultimoLote = Array.isArray(data) ? data : []; // <<< guardamos

                    tablaBody.innerHTML = '';
                    if (!data || data.length === 0) {
                        tablaBody.innerHTML = '<tr><td colspan="13" class="text-center">No hay datos disponibles.</td></tr>';
                        exportarBtn.disabled = true;
                        exportarPDF.disabled = true;
                    } else {
                        exportarBtn.disabled = false;
                        exportarPDF.disabled = false;

                        const columnasCabecera = getColumnasCabeceraReporte();
                        data.forEach(dato => {
                        const row = document.createElement('tr');
                        const observationRow = document.createElement('tr');
                        row.innerHTML = `
                            <td>${escapeHtml(formatearFecha(dato.fecha))}</td>
                            <td>${valorTabla(dato.id_calicata)}</td>
                            <td>${valorTabla(dato.nombre_fundo)}</td>
                            <td>${valorTabla(dato.nombre_campo)}</td>
                            <td>${valorTabla(dato.nombre_variedad)}</td>
                            <td>${valorTabla(dato.codigo_cuartel)}</td>
                            <td>${valorTabla(dato.hilera)}</td>
                            <td>${valorTabla(dato.numplanta)}</td>
                            <td>${valorTabla(dato.conductividad_agua)}</td>
                            <td>${valorTabla(dato.nota_sistema_radicular)}</td>
                            <td>${valorTabla(dato.tipo_suelo)}</td>
                            <td rowspan="2">${generarTablaDatos(dato.datos, tipoQuery)}</td>
                            <td rowspan="2" class="text-center align-middle"><a href="/calicatas/downloadPDF/${encodeURIComponent(dato.id_calicata)}" class="btn btn-warning">Descargar PDF</a></td>
                        `;
                        observationRow.className = 'fila-observacion-calicata';
                        observationRow.innerHTML = `
                            <td colspan="${columnasCabecera}" class="celda-observacion-calicata">
                                <span class="texto-observacion-calicata"><strong>Observación:</strong> ${escapeHtml(textoObservacionCalicata(dato.observaciones))}</span>
                            </td>
                        `;
                        tablaBody.appendChild(row);
                        tablaBody.appendChild(observationRow);
                        });

                        exportarBtn.onclick = () => exportarAExcel(data, "reporte_calicatas.xlsx");
                    }
                    actualizarPaginacion();
                    } catch (error) {
                    console.error("Error al obtener datos:", error);
                    }
                }

                function actualizarPaginacion() {
                    paginacionDiv.innerHTML = `
                    <button class="btn btn-secondary" ${paginaActual === 1 ? 'disabled' : ''} onclick="cargarPagina(1)">Primera</button>
                    <button class="btn btn-secondary" ${paginaActual === 1 ? 'disabled' : ''} onclick="cargarPagina(${paginaActual - 1})">Anterior</button>
                    <span class="mx-2">Página ${paginaActual} de ${totalPaginas}</span>
                    <button class="btn btn-secondary" ${paginaActual === totalPaginas ? 'disabled' : ''} onclick="cargarPagina(${paginaActual + 1})">Siguiente</button>
                    <button class="btn btn-secondary" ${paginaActual === totalPaginas ? 'disabled' : ''} onclick="cargarPagina(${totalPaginas})">Última</button>
                    `;
                }

                filtrarBtn.addEventListener('click', async function () {
                    try { await cargarPagina(1); }
                    catch (error) {
                    console.error("Error al cargar el reporte:", error);
                    alert("Hubo un error al generar el reporte. Inténtalo nuevamente.");
                    }
                });

                // ===== HTML mini-tablas dentro de la celda 'Datos' =====
                function generarTablaDatos(datos, tipoDatoCSV) {
                    if (!datos || datos.length === 0) return `<p class="text-muted">Sin datos</p>`;
                    const profundidadLabels = { "020": "00-20", "2040": "20-40", "4060": "40-60", "6080": "60-80" };
                    const profundidades = ["020", "2040", "4060", "6080"];
                    const lados = ["OLR", "PLT", "LLR"];

                    let tipos = ["humedad", "ph", "conductividad_electrica"];
                    if (tipoDatoCSV && tipoDatoCSV.trim() !== "") {
                    tipos = tipoDatoCSV.split(",").map(s => s.trim()).filter(Boolean);
                    }
                    const nombresColumnas = { humedad: "Humedad", ph: "pH", conductividad_electrica: "C.Electrica" };

                    let html = "";
                    tipos.forEach(tipo => {
                    html += `<h6 class="text-center mb-1">${nombresColumnas[tipo]}</h6>`;
                    html += `<table class="table table-sm table-bordered mb-2">
                        <thead><tr><th>Prof.</th><th>OLR</th><th>PLT</th><th>LLR</th></tr></thead><tbody>`;
                    profundidades.forEach(profundidad => {
                        html += `<tr><td>${profundidadLabels[profundidad]}</td>`;
                        lados.forEach(lado => {
                        const fila = datos.find(d => d.profundidad === profundidad && d.lado === lado);
                        const valor = fila?.[tipo] ?? '-';
                        html += `<td>${valorTabla(valor)}</td>`;
                        });
                        html += `</tr>`;
                    });
                    html += `</tbody></table>`;
                    });
                    return html;
                }

                // ===== PDF =====
                const logoBase64 = window.CALICATAS_REPORTE_CONFIG?.logoBase64 || "";

                   exportarPDF.addEventListener('click', function () {
                                const filas = obtenerDatosParaPDF();
                                if (filas.length <= 1) {
                                    alert("No hay datos para exportar a PDF.");
                                    return;
                                }

                                const tiposSel = getTiposSeleccionados();
                                // 1 tipo => 4 calicatas por hoja; 2 => 3; 3 => 2.
                                const numCalicatasPorHoja = (tiposSel.length === 2) ? 3 : (tiposSel.length === 1 ? 4 : 2);

                                const docDefinition = {
                                    content: [
                                    {
                                        columns: [
                                        { image: logoBase64, width: 70, margin: [0, 0, 0, 4] },
                                        { width: '*', text: 'Reporte General de Calicatas', style: 'header', alignment: 'center', margin: [0, 6, 0, 4] },
                                        { width: 70, text: '' }
                                        ],
                                        columnGap: 6
                                    },
                                    {
                                        table: {
                                        headerRows: 1,
                                        // Damos MÁS espacio a la última columna (*) para que entren las 2 mini-tablas completas.
                                        // Usamos anchos fijos pequeños en columnas de texto para compactar.
                                        widths: [40, 38, 70, 70, 74, 32, 22, 30, 30, 30, 55, '*'],
                                        body: filas,
                                        // Mantener la fila entera en una página evita cortes de la celda "Datos".
                                        dontBreakRows: true
                                        },
                                        layout: {
                                        hLineWidth: () => 0.5,
                                        vLineWidth: () => 0.5,
                                        paddingLeft: () => 1.4,
                                        paddingRight: () => 1.4,
                                        paddingTop: () => 0.8,
                                        paddingBottom: () => 0.8
                                        },
                                        pageBreakBefore: function (currentNode) {
                                        return currentNode.table && currentNode.table.body.length > numCalicatasPorHoja;
                                        }
                                    }
                                    ],
                                    styles: {
                                    header: { fontSize: 13, bold: true, alignment: 'center' },
                                    tableHeader: { bold: true, alignment: 'center', fontSize: 8.2 },
                                    tableContent: { alignment: 'center', fontSize: 7.3 },
                                    datosContent: { fontSize: 7.3, alignment: 'left' },
                                    observacionContent: { fontSize: 11, alignment: 'left', color: '#2f3b2f', lineHeight: 1.05 }
                                    },
                                    // Más compacto general
                                    defaultStyle: { fontSize: 7.4, lineHeight: 0.88 },
                                    pageSize: 'A4',
                                    pageOrientation: 'landscape',
                                    pageMargins: [8, 8, 8, 10],
                                    footer: function (currentPage, pageCount) {
                                    return { text: 'Página ' + currentPage + ' de ' + pageCount, alignment: 'center', margin: [0, 4, 0, 0], fontSize: 7.5 };
                                    }
                                };

                                pdfMake.createPdf(docDefinition).download("Reporte_General_Calicatas.pdf");
                                });



                // Construye filas del PDF usando ultimoLote (sin leer el DOM)
                function obtenerDatosParaPDF() {
                    const tiposSel = getTiposSeleccionados();
                    const header = [
                    { text: 'Fecha', style: 'tableHeader' },
                    { text: 'ID Calicata', style: 'tableHeader' },
                    { text: 'Fundo', style: 'tableHeader' },
                    { text: 'Campo', style: 'tableHeader' },
                    { text: 'Variedad', style: 'tableHeader' },
                    { text: 'Cuartel', style: 'tableHeader' },
                    { text: 'Hilera', style: 'tableHeader' },
                    { text: 'Num Planta', style: 'tableHeader' },
                    { text: 'C.E. Agua', style: 'tableHeader' },
                    { text: 'Nota Rad.', style: 'tableHeader' },
                    { text: 'Tipo Suelo', style: 'tableHeader' },
                    { text: 'Datos', style: 'tableHeader' }
                    ];

                    const body = [header];

                    ultimoLote.forEach(item => {
                    const observacion = textoObservacionCalicata(item.observaciones);
                    body.push([
                        { text: formatearFecha(item.fecha), style: 'tableContent' },
                        { text: String(item.id_calicata ?? '-'), style: 'tableContent' },
                        { text: String(item.nombre_fundo ?? '-'), style: 'tableContent' },
                        { text: String(item.nombre_campo ?? '-'), style: 'tableContent' },
                        { text: String(item.nombre_variedad ?? '-'), style: 'tableContent' },
                        { text: String(item.codigo_cuartel ?? '-'), style: 'tableContent' },
                        { text: String(item.hilera ?? '-'), style: 'tableContent' },
                        { text: String(item.numplanta ?? '-'), style: 'tableContent' },
                        { text: String(item.conductividad_agua ?? '-'), style: 'tableContent' },
                        { text: String(item.nota_sistema_radicular ?? '-'), style: 'tableContent' },
                        { text: String(item.tipo_suelo ?? '-'), style: 'tableContent' },
                        // celda "Datos": stack con mini-tablas por tipo
                        { rowSpan: 2, stack: buildDatosStackPDF(item.datos, tiposSel), style: 'datosContent' }
                    ]);
                    body.push([
                        {
                            colSpan: 11,
                            style: 'observacionContent',
                            fillColor: '#f6f2ea',
                            margin: [2, 1.6, 2, 1.8],
                            text: [
                                { text: 'Observación: ', bold: true, color: '#245b37' },
                                { text: observacion }
                            ]
                        },
                        {}, {}, {}, {}, {}, {}, {}, {}, {}, {},
                        {}
                    ]);
                    });

                    return body;
                }

                // Crea el stack (una mini-tabla por tipo)
                    function buildDatosStackPDF(datos, tiposSel) {
                        const mapNombre = { humedad: "Humedad", ph: "pH", conductividad_electrica: "C.Electrica" };
                        const profundidades = ["020", "2040", "4060", "6080"];
                        const profundidadLabels = { "020": "00-20", "2040": "20-40", "4060": "40-60", "6080": "60-80" };
                        const lados = ["OLR", "PLT", "LLR"];
                        const tipos = (tiposSel && tiposSel.length) ? tiposSel : ["humedad", "ph", "conductividad_electrica"];

                        // Las matrices se apilan para mantener ancho y lectura consistentes con 1, 2 o 3 tipos.
                        return tipos.map(tipo => tablaTipoPDF(mapNombre[tipo], tipo, datos, profundidades, profundidadLabels, lados, /*compacto=*/true));
                        }



                // Mini-tabla de un tipo (pH, Humedad o C.E.)
                function tablaTipoPDF(titulo, key, datos, profundidades, profundidadLabels, lados, compacto) {
                        const fs = compacto ? 7 : 8;               // fuente
                        const wProf = compacto ? 34 : 40;          // ancho columna "Prof."
                        const wVal  = compacto ? 23 : 28;          // ancho OLR/PLT/LLR
                        const tablePaddingAllowance = 12;
                        const tableWidth = wProf + (wVal * 3) + tablePaddingAllowance;

                        // Cabecera (título arriba)
                        const headerTitulo = {
                            text: titulo,
                            alignment: 'center',
                            bold: true,
                            fontSize: fs,
                            margin: [0, 0, 0, 0.4]
                        };

                        // Cuerpo de tabla
                        const body = [];
                        body.push([
                            { text: 'Prof.', bold: true, alignment: 'center', fontSize: fs },
                            { text: 'OLR',  bold: true, alignment: 'center', fontSize: fs },
                            { text: 'PLT',  bold: true, alignment: 'center', fontSize: fs },
                            { text: 'LLR',  bold: true, alignment: 'center', fontSize: fs }
                        ]);

                        profundidades.forEach(p => {
                            const fila = [
                            { text: profundidadLabels[p], alignment: 'center', fontSize: fs }
                            ];
                            ['OLR','PLT','LLR'].forEach(l => {
                            const punto = datos?.find(d => d.profundidad === p && d.lado === l);
                            const val = (punto && (punto[key] ?? punto[key] === 0)) ? String(punto[key]) : '-';
                            fila.push({ text: val, alignment: 'center', fontSize: fs });
                            });
                            body.push(fila);
                        });

                        return {
                            margin: [0, 0, 0, 2],
                            columns: [
                            { width: '*', text: '' },
                            {
                                width: tableWidth,
                                stack: [
                                headerTitulo,
                                {
                                    table: {
                                    headerRows: 1,
                                    widths: [wProf, wVal, wVal, wVal],
                                    body
                                    },
                                    layout: {
                                    hLineWidth: () => 0.3,
                                    vLineWidth: () => 0.3,
                                    paddingLeft:   () => 1.2,
                                    paddingRight:  () => 1.2,
                                    paddingTop:    () => 0.05,
                                    paddingBottom: () => 0.05
                                    }
                                }
                                ]
                            },
                            { width: '*', text: '' }
                            ],
                            columnGap: 0
                        };
                        }



                // ===== Excel =====
                function exportarAExcel(datos, nombreArchivo) {
                    const wb = XLSX.utils.book_new();
                    const wsData = [];
                    wsData.push(["Fecha", "ID Calicata", "Fundo", "Campo", "Variedad", "Cuartel", "Hilera", "Num_Planta", "Nota Radicular", "Tipo de Suelo", "Profundidad", "Lado", "Humedad", "pH", "Conductividad"]);
                    datos.forEach(dato => {
                    dato.datos.forEach(d => {
                        wsData.push([
                        formatearFecha(dato.fecha),
                        dato.id_calicata,
                        dato.nombre_fundo,
                        dato.nombre_campo,
                        dato.nombre_variedad,
                        dato.codigo_cuartel,
                        dato.hilera || '-',
                        dato.numplanta || '-',
                        dato.nota_sistema_radicular ?? "-",
                        dato.tipo_suelo ?? "-",
                        d.profundidad,
                        d.lado,
                        d.humedad ?? "-",
                        d.ph ?? "-",
                        d.conductividad_electrica ?? "-"
                        ]);
                    });
                    });
                    const ws = XLSX.utils.aoa_to_sheet(wsData);
                    ws['!cols'] = [
                    { wch: 12 }, { wch: 12 }, { wch: 22 }, { wch: 22 }, { wch: 22 },
                    { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 16 }, { wch: 18 },
                    { wch: 14 }, { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 15 }
                    ];
                    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: 0, c: 14 } }) };
                    XLSX.utils.book_append_sheet(wb, ws, "Reporte");
                    XLSX.writeFile(wb, nombreArchivo);
                }

                // init
                actualizarOpciones();
                });
