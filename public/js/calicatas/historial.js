document.addEventListener("DOMContentLoaded", function () {
    const fundoSelect    = document.getElementById('gen_fundo');
    const campoSelect    = document.getElementById('gen_campo');
    const variedadSelect = document.getElementById('id_variedad');
    const fechaInicio    = document.getElementById('fecha_inicio');
    const fechaFin       = document.getElementById('fecha_fin');
    const tablaBody      = document.getElementById('tablaBody');
    const filtrarBtn     = document.getElementById('filtrarCalicatas');

    // Cuando se selecciona un Fundo, carga los Campos
    fundoSelect.addEventListener('change', async function () {
        const idFundo = this.value;
        campoSelect.innerHTML = '<option value="">Seleccione un Campo</option>';
        variedadSelect.innerHTML = '<option value="">Seleccione una Variedad</option>';
        tablaBody.innerHTML = '<tr><td colspan="7" class="text-center">Seleccione un Fundo, Campo y Variedad para ver los datos.</td></tr>';

        if (idFundo) {
            try {
                const response = await fetch(`/calicatas/getCampos/${idFundo}`);
                if (!response.ok) throw new Error(`Error en la respuesta del servidor (${response.status})`);
                const campos = await response.json();
                campos.forEach(campo => {
                    const option = document.createElement('option');
                    option.value = campo.id_campo;
                    option.textContent = campo.nombre_campo;
                    campoSelect.appendChild(option);
                });
                campoSelect.disabled = false;
            } catch (error) {
                console.error('Error cargando los campos:', error);
            }
        } else {
            campoSelect.disabled = true;
            variedadSelect.disabled = true;
        }
    });

    // Cuando se selecciona un Campo, carga las Variedades
    campoSelect.addEventListener('change', async function () {
        const idCampo = this.value;
        variedadSelect.innerHTML = '<option value="">Seleccione una Variedad</option>';
        tablaBody.innerHTML = '<tr><td colspan="7" class="text-center">Seleccione un Fundo, Campo y Variedad para ver los datos.</td></tr>';

        if (idCampo) {
            try {
                const response = await fetch(`/calicatas/getVariedades/${idCampo}`);
                if (!response.ok) throw new Error(`Error en la respuesta del servidor (${response.status})`);
                const variedades = await response.json();
                variedades.forEach(variedad => {
                    const option = document.createElement('option');
                    option.value = variedad.id_variedad;
                    option.textContent = variedad.nombre_variedad;
                    variedadSelect.appendChild(option);
                });
                variedadSelect.disabled = false;
            } catch (error) {
                console.error('Error cargando las variedades:', error);
            }
        } else {
            variedadSelect.disabled = true;
        }
    });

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

    // Cuando se selecciona una Variedad, carga la tabla de calicatas (todas las fechas)
    variedadSelect.addEventListener('change', async function () {
        const idFundo    = fundoSelect.value;
        const idCampo    = campoSelect.value;
        const idVariedad = this.value;

        if (idFundo && idCampo && idVariedad) {
            try {
                console.log(`📩 Obteniendo calicatas para Fundo: ${idFundo}, Campo: ${idCampo}, Variedad: ${idVariedad}`);
                const response = await fetch(`/calicatas/getCalicatas/${idFundo}/${idCampo}/${idVariedad}`);
                if (!response.ok) throw new Error(`Error en la respuesta del servidor (${response.status})`);
                const calicatas = await response.json();
                tablaBody.innerHTML = '';

                if (calicatas.length === 0) {
                    tablaBody.innerHTML = '<tr><td colspan="9" class="text-center">No hay registros para esta selección.</td></tr>';
                } else {
                    calicatas.forEach(calicata => {
                        // Fila principal con datos básicos
                        const row = document.createElement('tr');
                        row.innerHTML = `
                            <td>
                                <button class="btn btn-link toggleCalicata" data-id="${calicata.id_calicata}">
                                    ${calicata.id_calicata}
                                </button>
                            </td>
                            <td>${formatearFecha(calicata.fecha)}</td>
                            <td>${calicata.nombre_fundo}</td>
                            <td>${calicata.nombre_campo}</td>
                            <td>${calicata.nombre_variedad}</td>
                            <td>${calicata.nombre_cuartel}</td>
                            <td>${calicata.hilera}></td>
                            <td>${calicata.numplanta}></td>
                            <td>
                                <a href="/calicatas/downloadPDF/${calicata.id_calicata}" class="btn btn-warning">Descargar PDF</a>
                            </td>
                        `;
                        tablaBody.appendChild(row);
                        // Fila oculta con detalles (acordeón)
                        const detailRow = document.createElement('tr');
                        detailRow.innerHTML = `
                            <td colspan="7">
                                <div class="calicataDetails" id="detalle-${calicata.id_calicata}" style="display: none; padding: 10px; border: 1px solid #ddd; margin-top: 5px;">
                                    <p><strong>Fecha:</strong> ${formatearFecha(calicata.fecha)}</p>
                                    <div id="matrices-${calicata.id_calicata}">No se encuentran datos</div>
                                </div>
                            </td>
                        `;
                        tablaBody.appendChild(detailRow);
                    });
                    // Asignar eventos de clic a los botones de cada calicata
                    document.querySelectorAll('.toggleCalicata').forEach(button => {
                        button.addEventListener('click', function (event) {
                            event.preventDefault();
                            const idCalicata = this.getAttribute('data-id');
                            toggleCalicataDetails(idCalicata);
                        });
                    });
                }
            } catch (error) {
                console.error('Error cargando las calicatas:', error);
            }
        }
    });

    // Cuando se hace clic en "Filtrar Calicatas", carga la tabla filtrada por rango de fechas
    filtrarBtn.addEventListener('click', async function () {
        const idFundo       = fundoSelect.value;
        const idCampo       = campoSelect.value;
        const idVariedad    = variedadSelect.value;
        const fechaIni      = fechaInicio.value;
        const fechaFinValue = fechaFin.value;

        if (!idFundo || !idCampo || !idVariedad || !fechaIni || !fechaFinValue) {
            alert("⚠️ Debe seleccionar un Fundo, Campo, Variedad y un rango de Fechas.");
            return;
        }

        try {
            const url = `/calicatas/getCalicatas/${idFundo}/${idCampo}/${idVariedad}?fecha_inicio=${fechaIni}&fecha_fin=${fechaFinValue}`;
            console.log("📡 Haciendo solicitud a:", url);
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Error en la respuesta del servidor (${response.status})`);
            const calicatas = await response.json();
            tablaBody.innerHTML = '';

            if (calicatas.length === 0) {
                tablaBody.innerHTML = '<tr><td colspan="9" class="text-center text-danger">⚠️ No hay registros en este rango de fechas.</td></tr>';
            } else {
                calicatas.forEach(calicata => {
                    // Fila principal de cada calicata
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>
                            <button class="btn btn-link toggleCalicata" data-id="${calicata.id_calicata}">
                                ${calicata.id_calicata}
                            </button>
                        </td>
                         <td>${formatearFecha(calicata.fecha)}</td>
                        <td>${calicata.nombre_fundo}</td>
                        <td>${calicata.nombre_campo}</td>
                        <td>${calicata.nombre_variedad}</td>
                        <td>${calicata.nombre_cuartel}</td>
                        <td>${calicata.hilera}</td>
                        <td>${calicata.numplanta}</td>
                        <td>
                            <a href="/calicatas/downloadPDF/${calicata.id_calicata}" class="btn btn-warning">Descargar PDF</a>
                        </td>
                    `;
                    tablaBody.appendChild(row);
                    // Fila de detalle oculta
                    const detailRow = document.createElement('tr');
                    detailRow.innerHTML = `
                        <td colspan="7">
                            <div class="calicataDetails" id="detalle-${calicata.id_calicata}" style="display: none; padding: 10px; border: 1px solid #ddd; margin-top: 5px;">
                                <p><strong>Fecha:</strong> ${formatearFecha(calicata.fecha)}</p>
                                <div id="matrices-${calicata.id_calicata}">No se encuentran datos</div>
                            </div>
                        </td>
                    `;
                    tablaBody.appendChild(detailRow);
                });
                // Reasignar eventos de clic para las nuevas filas filtradas
                document.querySelectorAll('.toggleCalicata').forEach(button => {
                    button.addEventListener('click', function (event) {
                        event.preventDefault();
                        const idCalicata = this.getAttribute('data-id');
                        toggleCalicataDetails(idCalicata);
                    });
                });
            }
        } catch (error) {
            console.error('❌ Error cargando las calicatas:', error);
        }
    });

    function descargarPDF(idCalicata) {
        window.open(`/calicatas/downloadPDF/${idCalicata}`, '_blank');
    }

    // Función para mostrar/ocultar los detalles de la calicata (acordeón)
    async function toggleCalicataDetails(idCalicata) {
        // Pequeña pausa para asegurar que el div de detalles existe en DOM
        setTimeout(() => {
            const detailDiv = document.getElementById(`detalle-${idCalicata}`);
            if (!detailDiv) {
                console.error(`No se encontró el div detalle-${idCalicata}`);
                return;
            }
            if (detailDiv.style.display === "none") {
                detailDiv.style.display = "block";
                cargarDetallesCalicata(idCalicata);
            } else {
                detailDiv.style.display = "none";
            }
        }, 100);
    }

    // Función para cargar y mostrar los detalles de humedad, ph y conductividad de una calicata
    async function cargarDetallesCalicata(idCalicata) {
        try {
            const response = await fetch(`/calicatas/getDetalles/${idCalicata}`);
            if (!response.ok) throw new Error(`Error en la respuesta del servidor (${response.status})`);
            const datos = await response.json();
            const matricesDiv = document.getElementById(`matrices-${idCalicata}`);

            let humedadMatrix = {};
            let phMatrix = {};
            let conductividadMatrix = {};

            datos.forEach(dato => {
                const lado = dato.nombre_lado;
                const profundidad = dato.rango_profundidad;
                if (!humedadMatrix[profundidad])       humedadMatrix[profundidad] = {};
                if (!phMatrix[profundidad])   phMatrix[profundidad] = {};
                if (!conductividadMatrix[profundidad]) conductividadMatrix[profundidad] = {};
                humedadMatrix[profundidad][lado]       = dato.humedad;
                phMatrix[profundidad][lado]   = dato.ph;
                conductividadMatrix[profundidad][lado] = dato.conductividad_electrica;
            });

            const profundidadLabels = {
                "020": "00-20",
                "2040": "20-40",
                "4060": "40-60",
                "6080": "60-80"
            };

            function generarTabla(matriz, titulo) {
                let html = `<h5>${titulo}</h5><table class="table table-bordered"><thead><tr><th>Profundidad</th><th>OLR</th><th>PLT</th><th>LLR</th></tr></thead><tbody>`;
                const profundidades = ["020", "2040", "4060", "6080"];
                profundidades.forEach(profundidad => {
                    html += `<tr><td><strong>${profundidadLabels[profundidad]}</strong></td>`;
                    ["OLR", "PLT", "LLR"].forEach(lado => {
                        html += `<td>${matriz[profundidad] && matriz[profundidad][lado] ? matriz[profundidad][lado] : '-'}</td>`;
                    });
                    html += `</tr>`;
                });
                html += `</tbody></table>`;
                return html;
            }

            // Insertar las tres tablas (Humedad, ph, Conductividad) en el contenedor de matrices
            matricesDiv.innerHTML =  generarTabla(humedadMatrix, "Humedad (%)") +
                                     generarTabla(phMatrix, "ph") +
                                     generarTabla(conductividadMatrix, "Conductividad Eléctrica");
        } catch (error) {
            console.error('❌ Error obteniendo detalles:', error);
        }
    }
});
