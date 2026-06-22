
    const estadoFenologicoPlaceholder = 'Seleccione estado fenologico';

    function resetEstadoFenologico(disabled = false) {
        const estadoSelect = document.getElementById('estadoFenologicoSelect');
        if (!estadoSelect) return;
        estadoSelect.innerHTML = `<option value="">${estadoFenologicoPlaceholder}</option>`;
        estadoSelect.disabled = disabled;
    }

    function llenarEstadosFenologicos(estados) {
        const estadoSelect = document.getElementById('estadoFenologicoSelect');
        if (!estadoSelect) return;

        resetEstadoFenologico(false);
        estados.forEach(estado => {
            const option = document.createElement('option');
            option.value = estado.id_estadofenologico;
            option.textContent = estado.nom_estadofenologico;
            estadoSelect.appendChild(option);
        });
    }

    async function cargarEstadosFenologicos(idVariedad) {
        const estadoSelect = document.getElementById('estadoFenologicoSelect');
        if (!estadoSelect) return;

        resetEstadoFenologico(true);
        estadoSelect.innerHTML = '<option value="">Cargando estados...</option>';

        try {
            const response = await fetch(`/calicatas/estados-fenologicos?variedad=${encodeURIComponent(idVariedad)}`, {
                method: 'GET',
                credentials: 'same-origin'
            });

            if (!response.ok) {
                throw new Error(`Error en la respuesta del servidor: ${response.status}`);
            }

            const estados = await response.json();
            llenarEstadosFenologicos(Array.isArray(estados) ? estados : []);
        } catch (error) {
            console.error('Error cargando estados fenologicos por variedad:', error);

            try {
                const fallbackResponse = await fetch('/calicatas/getEstadoFenologico', {
                    method: 'GET',
                    credentials: 'same-origin'
                });

                if (!fallbackResponse.ok) {
                    throw new Error(`Error en fallback de estados: ${fallbackResponse.status}`);
                }

                const fallbackEstados = await fallbackResponse.json();
                llenarEstadosFenologicos(Array.isArray(fallbackEstados) ? fallbackEstados : []);
            } catch (fallbackError) {
                console.error('Error cargando fallback de estados fenologicos:', fallbackError);
                resetEstadoFenologico(false);
            }
        }
    }

    document.getElementById('fundoSelect').addEventListener('change', async function() {
    const idFundo = this.value;
    document.getElementById('campoSelect').innerHTML = '<option value="">Seleccione un Campo</option>';
    document.getElementById('variedadSelect').innerHTML = '<option value="">Seleccione una Variedad</option>';
    document.getElementById('variedadSelect').disabled = true;
    document.getElementById('cuartelSelect').innerHTML = '<option value="">Seleccione un Cuartel</option>';
    document.getElementById('cuartelSelect').disabled = true;
    resetEstadoFenologico();

    if (idFundo) {
        try {
            console.log(`🔍 Solicitando campos para fundo ID: ${idFundo}`);
            const response = await fetch(`/calicatas/getCampos/${idFundo}`, {
                method: 'GET',
                credentials: 'same-origin'
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Error en la respuesta del servidor (${response.status}): ${errorText}`);
            }

            const campos = await response.json();
            console.log(`✅ Campos obtenidos:`, campos);

            const campoSelect = document.getElementById('campoSelect');
            if (!campoSelect) {
                console.error("❌ No se encontró el elemento campoSelect en el DOM");
                return;
            }

            campoSelect.innerHTML = '<option value="">Seleccione un Campo</option>';
            campos.forEach(campo => {
                const option = document.createElement('option');
                option.value = campo.id_campo;
                option.textContent = campo.nombre_campo;
                campoSelect.appendChild(option);
            });
            campoSelect.disabled = false;
        } catch (error) {
            console.error('❌ Error cargando los campos:', error);
            alert(`Hubo un problema al cargar los campos. Detalle: ${error.message}`);
        }
    } else {
        document.getElementById('campoSelect').disabled = true;
    }
});

        document.getElementById('campoSelect').addEventListener('change', async function() {
    const idCampo = this.value;
    document.getElementById('variedadSelect').innerHTML = '<option value="">Seleccione una Variedad</option>';
    document.getElementById('cuartelSelect').innerHTML = '<option value="">Seleccione un Cuartel</option>';
    document.getElementById('cuartelSelect').disabled = true;
    resetEstadoFenologico();

    if (idCampo) {
        try {
            console.log(`📩 Obteniendo variedades para idCampo: ${idCampo}`);

            const response = await fetch(`/calicatas/getVariedades/${idCampo}`, {
                method: 'GET',
                credentials: 'same-origin'
            });

            if (!response.ok) {
                throw new Error(`Error en la respuesta del servidor: ${response.status}`);
            }

            const variedades = await response.json();
            console.log('📌 Variedades obtenidas:', variedades);

            const variedadSelect = document.getElementById('variedadSelect');
            if (!variedadSelect) {
                console.error("❌ No se encontró el combo box de variedades (id: 'variedadSelect')");
                return;
            }

            variedadSelect.innerHTML = '<option value="">Seleccione una Variedad</option>';
            variedades.forEach(variedad => {
                const option = document.createElement('option');
                option.value = variedad.id_variedad;
                option.textContent = variedad.nombre_variedad;
                variedadSelect.appendChild(option);
            });

            variedadSelect.disabled = variedades.length === 0;
        } catch (error) {
            console.error('❌ Error cargando las variedades:', error);
            alert('Hubo un problema al cargar las variedades, intente nuevamente.');
        }
    } else {
        document.getElementById('variedadSelect').innerHTML = '<option value="">Seleccione una Variedad</option>';
        document.getElementById('variedadSelect').disabled = true;
    }
});

        document.getElementById('variedadSelect').addEventListener('change', async function() {
            const idFundo = document.getElementById('fundoSelect').value;
            const idCampo = document.getElementById('campoSelect').value;
            const idVariedad = this.value;

    if (idFundo && idCampo && idVariedad) {
        try {
            console.log(`📩 Obteniendo cuarteles para Fundo: ${idFundo}, Campo: ${idCampo}, Variedad: ${idVariedad}`);

            await cargarEstadosFenologicos(idVariedad);

            const response = await fetch(`/calicatas/getCuarteles/${idFundo}/${idCampo}/${idVariedad}`, {
                method: 'GET',
                credentials: 'same-origin'
            });

            if (!response.ok) {
                throw new Error(`Error en la respuesta del servidor: ${response.status}`);
            }

            const cuarteles = await response.json();
            console.log('📌 Cuarteles obtenidos:', cuarteles);

            // Verificar si el select existe en el DOM
            const cuartelSelect = document.getElementById('cuartelSelect');
            if (!cuartelSelect) {
                console.error("❌ No se encontró el combo box de cuarteles (id: 'cuartelSelect')");
                return;
            }

            // Limpiar y llenar opciones
            cuartelSelect.innerHTML = '<option value="">Seleccione un Cuartel</option>';
            
            cuarteles.forEach(cuartel => {
                const option = document.createElement('option');
                option.value = cuartel.CODIGO; // revisar porque no es id_cuartel
                option.textContent = cuartel.CODIGO; // Asegurar que muestre el nombre correcto

                cuartelSelect.appendChild(option);
            });

            // Habilitar el combo box si hay datos
            cuartelSelect.disabled = cuarteles.length === 0;

        } catch (error) {
            console.error('❌ Error cargando los cuarteles:', error);
            alert('Hubo un problema al cargar los cuarteles, intente nuevamente.');
        }
    } else {
        document.getElementById('cuartelSelect').innerHTML = '<option value="">Seleccione un Cuartel</option>';
        document.getElementById('cuartelSelect').disabled = true;
        resetEstadoFenologico();
    }
});
        
            function toggleSFRFields() {
              const sfrCheckbox = document.getElementById("sfr_medido");
              const sfrFields = document.getElementById("sfrFields");
              const ceInput = document.getElementById("conductividad_sfr");
              const phInput = document.getElementById("phsfr");

              if (sfrCheckbox.checked) {
                sfrFields.style.display = "block";
                ceInput.disabled = false;
                phInput.disabled = false;
              } else {
                sfrFields.style.display = "none";
                ceInput.value = "";
                phInput.value = "";
                ceInput.disabled = true;
                phInput.disabled = true;
              }
            }

            window.toggleSFRFields = toggleSFRFields;

            document.addEventListener("DOMContentLoaded", toggleSFRFields);

            document.addEventListener('DOMContentLoaded', () => {
             const hoy = new Date();
             const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;

              // Aplicar fecha máxima a ambos campos
              document.getElementById('fecha').setAttribute('max', hoyStr);
              document.getElementById('fecha_ultimo_riego').setAttribute('max', hoyStr);
            });    

        document.addEventListener("DOMContentLoaded", function () {
        const frecuenciaRiegoInput = document.getElementById("frecuencia_riego");
        const tratamientosContainer = document.getElementById("tratamientosContainer");
        const tratamientosEmptyState = document.getElementById("tratamientosEmptyState");
        const treatmentTemplate = document.getElementById("tratamientoTemplate");
        const addTreatmentBtn = document.getElementById("addTreatmentBtn");
        const maxTreatments = 5;

        if (tratamientosContainer && tratamientosEmptyState && treatmentTemplate && addTreatmentBtn) {
            function syncTreatmentLimitState() {
                const total = tratamientosContainer.querySelectorAll(".tratamiento-item").length;
                tratamientosEmptyState.style.display = total === 0 ? "block" : "none";
                addTreatmentBtn.disabled = total >= maxTreatments;
                addTreatmentBtn.textContent = total >= maxTreatments
                    ? `Maximo ${maxTreatments} tratamientos`
                    : "Agregar tratamiento";
            }

            function renumberTreatments() {
                const items = tratamientosContainer.querySelectorAll(".tratamiento-item");

                items.forEach((item, index) => {
                    item.querySelector(".tratamiento-index").textContent = index + 1;

                    item.querySelectorAll("[data-field]").forEach(field => {
                        const fieldName = field.getAttribute("data-field");
                        field.name = `tratamientos[${index}][${fieldName}]`;
                    });
                });

                syncTreatmentLimitState();
            }

            function addTreatmentRow() {
                const total = tratamientosContainer.querySelectorAll(".tratamiento-item").length;
                if (total >= maxTreatments) {
                    syncTreatmentLimitState();
                    return;
                }

                const fragment = treatmentTemplate.content.cloneNode(true);
                const item = fragment.querySelector(".tratamiento-item");
                const fechaMax = document.getElementById("fecha").getAttribute("max");

                item.querySelector(".remove-treatment-btn").addEventListener("click", function () {
                    item.remove();
                    renumberTreatments();
                });

                if (fechaMax) {
                    item.querySelector('[data-field="fecha_aplicacion"]').setAttribute("max", fechaMax);
                }

                tratamientosContainer.appendChild(fragment);
                renumberTreatments();
            }

            addTreatmentBtn.addEventListener("click", addTreatmentRow);
            syncTreatmentLimitState();
        }

        //  Permitir solo números en el input de frecuencia de riego
        frecuenciaRiegoInput.addEventListener("input", function () {
            this.value = this.value.replace(/[^0-9]/g, ''); // Elimina cualquier caracter no numérico
        });

        //  Si el campo queda vacío, se reemplaza por "0" antes de enviar el formulario
        document.querySelector("form").addEventListener("submit", function (event) {
            if (frecuenciaRiegoInput.value.trim() === "") {
                frecuenciaRiegoInput.value = "0";
            }
        });
    });
