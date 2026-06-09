# Inventario y propuesta modular de vistas EJS de calicatas

## 1. Objetivo

Este documento identifica las vistas EJS que pertenecen al modulo de calicatas, las que lo apoyan desde navegacion o informes y las plantillas heredadas que todavia contienen referencias al dominio.

Tambien propone una reorganizacion gradual de `views/` para que el modulo quede agrupado, reutilizable y mantenible sin cambiar:

- URLs publicas;
- nombres de formularios o inputs;
- contratos de `fetch`;
- nombres de tablas o columnas SQL;
- comportamiento visual;
- generacion de PDF o Excel.

El analisis corresponde al estado del proyecto despues de las ETAPAS 1 a 4 de la refactorizacion del backend.

## 2. Resumen del estado actual

La carpeta `views/` contiene 30 archivos EJS. Las vistas de calicatas estan repartidas principalmente en la raiz, con solo el menu dentro de `views/calicatas/` y un partial de alertas dentro de `views/partials/`.

Distribucion actual:

```text
views/
|-- form.ejs
|-- datoscalicata_form.ejs
|-- calicata_insertada.ejs
|-- registro_calicatas.ejs
|-- ver_calicata.ejs
|-- editar_calicata.ejs
|-- control_calicata.ejs
|-- busca_calicata.ejs
|-- reporte_general.ejs
|-- panel_alertas.ejs
|-- menu_seleccion.ejs
|-- calicata.ejs
|-- error_calicata.ejs
|-- formmonitoreo.ejs
|-- graficobi.ejs
|-- calicatas/
|   `-- menu_calicatas.ejs
`-- partials/
    `-- panel_alertas_cards.ejs
```

Problemas estructurales principales:

1. Las vistas activas del modulo no estan agrupadas por dominio.
2. Cada pagina repite `<html>`, `<head>`, Bootstrap, CSS, encabezados y logos.
3. Existe un solo partial EJS reutilizable para todo el modulo.
4. `reporte_general.ejs` tiene aproximadamente 630 lineas y mezcla HTML, filtros, paginacion, PDF y Excel.
5. `form.ejs` tiene aproximadamente 528 lineas y mezcla formulario, selects dependientes, SFR y tratamientos.
6. `registro_calicatas.ejs` tiene aproximadamente 399 lineas y duplica generacion de filas y eventos.
7. Hay JavaScript de negocio visual embebido directamente en las vistas.
8. Hay plantillas aparentemente heredadas sin un `res.render` activo detectable.
9. Las dependencias CDN se declaran por pagina y usan versiones distintas de Bootstrap.

## 3. Clasificacion de vistas

### 3.1 Vistas activas y directas

Estas vistas son renderizadas actualmente por controladores o rutas del flujo de calicatas.

| Vista | Lineas aprox. | Renderizada desde | Funcion principal |
|---|---:|---|---|
| `form.ejs` | 528 | `calicatasController.showForm` y ruta heredada `/form` | Registro de cabecera de calicata. |
| `datoscalicata_form.ejs` | 141 | `calicatasController.showDatosCalicataForm` | Registro de humedad, pH y conductividad por punto. |
| `calicata_insertada.ejs` | 32 | `calicatasController.showConfirmacion` | Confirmacion posterior al registro. |
| `registro_calicatas.ejs` | 399 | `calicatasReportesController.showRegistroCalicatas` | Historial, filtros y detalle desplegable. |
| `ver_calicata.ejs` | 174 | `calicatasController.showCalicata` | Vista individual y comparacion anterior. |
| `editar_calicata.ejs` | 164 | `calicatasController.showEditarCalicata` | Edicion de cabecera y mediciones. |
| `control_calicata.ejs` | 66 | controladores de busqueda y administracion | Busqueda, acceso a edicion y eliminacion. |
| `busca_calicata.ejs` | 66 | controladores de busqueda desde menu | Busqueda simple por ID. |
| `reporte_general.ejs` | 630 | `calicatasReportesController.showReporteGeneral` | Reporte filtrado y exportaciones PDF/Excel. |
| `panel_alertas.ejs` | 226 | `calicatasAlertasController.showPanelAlertas` | Filtros, paginacion y exportacion de alertas. |
| `partials/panel_alertas_cards.ejs` | 228 | Include desde `panel_alertas.ejs` | Tarjetas, matrices y comparacion de alertas. |
| `calicatas/menu_calicatas.ejs` | 44 | `routes/auth.js` | Menu principal para usuarios de calicatas. |

### 3.2 Navegacion compartida

| Vista | Relacion con calicatas |
|---|---|
| `menu_seleccion.ejs` | Menu administrativo compartido. Enlaza registro, historial, alertas, reporte, busqueda y control de calicatas. |

No conviene moverla directamente dentro de `views/calicatas/` porque tambien contiene accesos a otras areas. Si se modulariza, el bloque de botones de calicatas puede convertirse en un partial compartido.

### 3.3 Informes relacionados

| Vista | Estado / relacion |
|---|---|
| `graficobi.ejs` | Vista activa enlazada desde el menu de calicatas mediante `/graficobi`. Contiene un iframe/informe externo. |
| `dashboardmenu/graficocalidad.ejs` | Informe titulado como calicatas, pero pertenece al modulo general de dashboard. |
| `dashboardmenu/graficoriego.ejs` | Informe de riego relacionado, gestionado por rutas de dashboard. |
| `dashboardmenu/graficofrigorifico.ejs` | Usa titulo relacionado con calicatas, aunque su ubicacion y ruta son de dashboard. |

Estas vistas deben permanecer en `dashboardmenu/` mientras sus rutas y propiedad funcional sigan perteneciendo al dashboard. Solo `graficobi.ejs` puede considerarse candidata a `views/calicatas/informes/`.

### 3.4 Plantillas heredadas o de uso no confirmado

| Vista | Evidencia encontrada | Recomendacion |
|---|---|---|
| `calicata.ejs` | Formulario antiguo con `POST /calicatas`; no se encontro un `res.render('calicata')` activo. | No eliminar. Marcar como legacy y confirmar mediante pruebas/logs antes de archivar. |
| `error_calicata.ejs` | Espera `mensaje` e `id_calicata`; no se encontro render activo. | Mantener hasta confirmar que no existe un flujo externo o error handler que la use. |
| `formmonitoreo.ejs` | Duplica gran parte de `form.ejs`, usa endpoints de calicatas y una accion relativa. No se encontro render activo. | Comparar con `form.ejs`; no fusionar ni eliminar sin validacion funcional. |

Estas vistas no deben mezclarse inmediatamente con las activas. Una carpeta futura `views/calicatas/legacy/` puede hacer visible su estado sin borrarlas.

## 4. Contrato de cada vista activa

### 4.1 `form.ejs`

Responsabilidad:

- registrar la cabecera de una calicata;
- cargar catalogos dependientes;
- manejar campos opcionales de SFR;
- preparar tratamientos cuando la funcionalidad esta habilitada;
- adjuntar una imagen.

Variables EJS esperadas:

- `usuario`
- `fundos`
- `vigor`
- `estadoFenologico`
- `metodos`
- `tiposuelo`
- `treatmentsFeatureEnabled`
- `treatmentTypeOptions`
- `campos`
- `variedades`
- `cuarteles`

Contratos HTTP:

- `POST /calicatas/insertCalicata`
- `GET /calicatas/getCampos/:idFundo`
- `GET /calicatas/getVariedades/:idCampo`
- `GET /calicatas/getCuarteles/:fundo/:campo/:variedad`

JavaScript embebido relevante:

- carga de campos, variedades y cuarteles;
- `toggleSFRFields`;
- `syncTreatmentLimitState`;
- `renumberTreatments`;
- `addTreatmentRow`;
- validacion de frecuencia de riego y formulario.

Propuesta de division:

- partial `registro/_ubicacion.ejs`;
- partial `registro/_riego.ejs`;
- partial `registro/_mediciones_agua.ejs`;
- partial `registro/_sfr.ejs`;
- partial `registro/_tratamientos.ejs`;
- script `public/js/calicatas/form-registro.js`.

### 4.2 `datoscalicata_form.ejs`

Responsabilidad:

- capturar la matriz de humedad, pH y conductividad para cuatro profundidades y tres lados;
- enviar el detalle asociado a `id_calicata`.

Variables EJS esperadas:

- `id_calicata`
- `fecha`
- `campo`
- `sector`
- `cuartel`
- `lados`
- `profundidades`

Contrato HTTP:

- `POST /calicatas/insertDatosCalicata`

JavaScript embebido:

- validacion de numeros;
- validacion de conductividad por profundidad;
- control de Enter;
- helper `getCE`.

Propuesta:

- partial compartido `mediciones/_matriz-input.ejs`;
- script `public/js/calicatas/datos-form.js`;
- reutilizar la definicion de profundidades/lados desde datos proporcionados por el controlador, evitando listas duplicadas en la vista.

### 4.3 `calicata_insertada.ejs`

Responsabilidad:

- mostrar confirmacion e ID;
- enlazar nuevo registro, menu y PDF.

Variable EJS:

- `id_calicata`

Es una buena candidata para reutilizar un partial generico de estado/confirmacion.

### 4.4 `registro_calicatas.ejs`

Responsabilidad:

- historial del usuario;
- filtros Fundo -> Campo -> Variedad;
- filtro por fechas;
- tabla generada en navegador;
- detalle desplegable de mediciones;
- acceso al PDF individual.

Variables EJS esperadas:

- `calicatas`
- `fundos`
- `gen_fundo`
- `gen_campo`
- `id_variedad`

Contratos HTTP:

- `GET /calicatas/getCampos/:idFundo`
- `GET /calicatas/getVariedades/:idCampo`
- `GET /calicatas/getCalicatas/:idFundo/:idCampo/:idVariedad`
- `GET /calicatas/getDetalles/:idCalicata`
- `GET /calicatas/downloadPDF/:idCalicata`

Observaciones:

- la generacion HTML de filas esta duplicada entre carga por variedad y carga filtrada;
- el formulario declara `action="/registro_calicatas"`, pero la ruta activa del modulo es `/calicatas/registro_calicata`;
- la carga al cambiar variedad llama `getCalicatas` sin fechas, mientras el handler actual exige `fecha_inicio` y `fecha_fin`;
- hay marcas `>` sobrantes despues de hilera/planta en una de las plantillas de fila;
- se carga jQuery, pero la mayor parte del codigo usa JavaScript nativo.

Estos puntos deben validarse funcionalmente antes de corregirse; este README no modifica el comportamiento.

Propuesta:

- partial `historial/_filtros.ejs`;
- partial `historial/_tabla.ejs`;
- partial compartido `mediciones/_matriz-readonly.ejs`;
- script `public/js/calicatas/historial.js`;
- una sola funcion cliente `renderCalicatas(rows)`.

### 4.5 `ver_calicata.ejs`

Responsabilidad:

- mostrar cabecera y observaciones;
- mostrar comparacion con la calicata anterior;
- construir matrices de humedad, pH y conductividad;
- enlazar PDF.

Variables EJS:

- `calicata`
- `datos`
- `comparacionAnterior`
- global `formatDateForDisplay`

La vista define helpers EJS `formatear` y `renderTabla`. La tabla puede convertirse en un partial reutilizable por detalle, edicion, historial y alertas.

### 4.6 `editar_calicata.ejs`

Responsabilidad:

- editar cabecera;
- editar las tres matrices de mediciones;
- enviar `id_dato` por fila;
- permitir eliminacion.

Variables EJS:

- `calicata`
- `datos`
- global `formatDateForDisplay`

Contratos HTTP:

- `POST /calicatas/actualizar/:id_calicata`
- `POST /calicatas/control/eliminar/:id_calicata`

Especial cuidado:

- los nombres `datos[id_dato][humedad|ph|conductividad|id_dato]` forman parte del contrato corregido en la ETAPA 3;
- no deben cambiarse hasta contar con una prueba automatizada del normalizador de edicion;
- cuando falta `dato`, la interpolacion opcional puede producir indices vacios/`undefined`; el service actual mantiene compatibilidad con arrays paralelos.

Propuesta:

- partial `administracion/_cabecera-form.ejs`;
- partial `mediciones/_matriz-editable.ejs` parametrizado por tipo;
- partial `shared/_delete-form.ejs`.

### 4.7 `control_calicata.ejs`

Responsabilidad:

- buscar por ID desde administracion;
- mostrar resumen;
- enlazar edicion;
- eliminar.

Variables EJS:

- `calicata`
- `datos`
- `buscado`
- opcionalmente `usuario`
- global `formatDateForDisplay`

Comparte gran parte de la tarjeta resumen con `busca_calicata.ejs`.

### 4.8 `busca_calicata.ejs`

Responsabilidad:

- busqueda publica/autenticada desde el menu;
- resumen de cabecera;
- enlaces a detalle y PDF.

Variables EJS:

- `calicata`
- `buscado`
- global `formatDateForDisplay`

Propuesta conjunta para busqueda y control:

- partial `consulta/_busqueda-id.ejs`;
- partial `consulta/_resumen-calicata.ejs`;
- botones opcionales segun permisos/contexto.

### 4.9 `reporte_general.ejs`

Responsabilidad:

- filtros dependientes;
- tipos de dato seleccionables;
- consulta paginada;
- tabla HTML;
- PDF generado con pdfMake;
- Excel generado con SheetJS.

Variables EJS:

- `fundos`
- `logoBase64`
- `cuarteles`

Contratos HTTP:

- `GET /calicatas/getOpcionesReporteGeneral`
- `GET /calicatas/getReporteGeneral`
- `GET /calicatas/downloadPDF/:idCalicata`

Dependencias externas:

- Bootstrap;
- jQuery;
- SheetJS (`xlsx`);
- pdfMake y fuentes virtuales.

Funciones cliente principales:

- `resetReporte`
- `llenarSelect`
- `actualizarOpciones`
- `formatearFecha`
- `getTiposSeleccionados`
- `tiposToHeaderLabel`
- `tiposToQueryParam`
- `cargarPagina`
- `actualizarPaginacion`
- `generarTablaDatos`
- `obtenerDatosParaPDF`
- `buildDatosStackPDF`
- `tablaTipoPDF`
- `exportarAExcel`

Propuesta prioritaria:

- mover todo el JavaScript a `public/js/calicatas/reporte-general.js`;
- partial `reportes/_filtros.ejs`;
- partial `reportes/_tabla.ejs`;
- partial `reportes/_paginacion.ejs`;
- modulo cliente `reportes/api.js` para consultas;
- modulo cliente `reportes/exportadores.js` para PDF/Excel.

No se recomienda mover la exportacion al backend en esta refactorizacion, porque eso cambiaria comportamiento y alcance.

### 4.10 `panel_alertas.ejs`

Responsabilidad:

- filtros y fechas;
- paginacion;
- URL de PDF general;
- sincronizacion de opciones dependientes;
- inclusion de tarjetas.

Variables EJS:

- `usuario`
- `fundos`
- `campos`
- `variedades`
- `filters`
- `buscar`
- `alertas`
- `pagination`
- `reglas`

Contratos HTTP:

- `GET /calicatas/panel-alertas`
- `GET /calicatas/panel-alertas/opciones`
- `GET /calicatas/panel-alertas/pdf`

Propuesta:

- mantener la pagina como orquestadora;
- mover filtros a `alertas/_filtros.ejs`;
- mover paginacion a `shared/_paginacion.ejs`;
- mover JavaScript a `public/js/calicatas/panel-alertas.js`.

### 4.11 `partials/panel_alertas_cards.ejs`

Responsabilidad:

- tarjeta de alerta;
- matriz de conductividad;
- resumen radicular;
- comparacion de agua;
- matriz punto a punto;
- enlace a PDF individual.

Actualmente es el unico ejemplo real de composicion EJS dentro del modulo, pero tambien es grande. Puede dividirse en:

- `alertas/_card.ejs`;
- `alertas/_matriz-conductividad.ejs`;
- `alertas/_comparacion-cabecera.ejs`;
- `alertas/_comparacion-agua.ejs`;
- `alertas/_comparacion-puntos.ejs`.

### 4.12 `calicatas/menu_calicatas.ejs`

Responsabilidad:

- menu por rol;
- acceso a registro, historial, alertas, reporte, busqueda, informe y administracion.

Variable EJS:

- `usuario`

El bloque de accesos puede compartirse con `menu_seleccion.ejs` mediante `calicatas/shared/_menu-actions.ejs`.

## 5. Elementos repetidos detectados

### 5.1 Estructura de pagina

Se repiten en casi todas las vistas:

- `<!DOCTYPE html>` y `<html lang="es">`;
- meta charset;
- Bootstrap CDN;
- `/css/styles.css`;
- contenedor principal;
- tarjeta con sombra;
- logo institucional;
- botones de volver/menu.

Sin agregar librerias, EJS permite extraer:

```ejs
<%- include('../shared/_head', { title: 'Editar Calicata' }) %>
<%- include('../shared/_header', { title: 'Editar Calicata' }) %>
```

No se recomienda introducir un motor de layouts nuevo en esta etapa; partials nativos de EJS son suficientes.

### 5.2 Matrices de mediciones

Humedad, pH y conductividad se representan repetidamente en:

- `datoscalicata_form.ejs`;
- `registro_calicatas.ejs`;
- `ver_calicata.ejs`;
- `editar_calicata.ejs`;
- `reporte_general.ejs`;
- `partials/panel_alertas_cards.ejs`.

Se recomienda una familia de componentes, no un unico partial con demasiadas condiciones:

- `_matriz-input.ejs`;
- `_matriz-editable.ejs`;
- `_matriz-readonly.ejs`;
- `_matriz-comparacion.ejs`.

### 5.3 Selects dependientes

La carga Fundo -> Campo -> Variedad -> Cuartel se repite en:

- `form.ejs`;
- `registro_calicatas.ejs`;
- `reporte_general.ejs`;
- `panel_alertas.ejs`;
- `formmonitoreo.ejs` heredado.

La API no debe cambiar. Puede crearse un helper cliente:

```text
public/js/calicatas/selects-dependientes.js
```

Este helper debe aceptar endpoints y nombres de claves como configuracion, porque los JSON de historial, alertas y reporte no usan siempre los mismos aliases.

## 6. Estructura modular propuesta

```text
views/
|-- calicatas/
|   |-- index.ejs
|   |-- registro/
|   |   |-- form.ejs
|   |   |-- datos-form.ejs
|   |   |-- confirmacion.ejs
|   |   `-- partials/
|   |       |-- _ubicacion.ejs
|   |       |-- _riego.ejs
|   |       |-- _sfr.ejs
|   |       `-- _tratamientos.ejs
|   |-- consulta/
|   |   |-- buscar.ejs
|   |   |-- detalle.ejs
|   |   |-- historial.ejs
|   |   `-- partials/
|   |       |-- _busqueda-id.ejs
|   |       `-- _resumen-calicata.ejs
|   |-- administracion/
|   |   |-- control.ejs
|   |   `-- editar.ejs
|   |-- reportes/
|   |   |-- general.ejs
|   |   `-- partials/
|   |       |-- _filtros.ejs
|   |       |-- _tabla.ejs
|   |       `-- _paginacion.ejs
|   |-- alertas/
|   |   |-- index.ejs
|   |   `-- partials/
|   |       |-- _filtros.ejs
|   |       |-- _cards.ejs
|   |       |-- _card.ejs
|   |       |-- _matriz-conductividad.ejs
|   |       `-- _comparacion.ejs
|   |-- mediciones/
|   |   |-- _matriz-input.ejs
|   |   |-- _matriz-editable.ejs
|   |   |-- _matriz-readonly.ejs
|   |   `-- _matriz-comparacion.ejs
|   |-- shared/
|   |   |-- _head.ejs
|   |   |-- _header.ejs
|   |   |-- _menu-actions.ejs
|   |   |-- _empty-state.ejs
|   |   |-- _delete-form.ejs
|   |   `-- _paginacion.ejs
|   `-- legacy/
|       |-- calicata.ejs
|       |-- error_calicata.ejs
|       `-- formmonitoreo.ejs
|-- dashboardmenu/
|-- plagas/
`-- shared/
```

Activos cliente propuestos:

```text
public/
|-- js/
|   `-- calicatas/
|       |-- selects-dependientes.js
|       |-- form-registro.js
|       |-- datos-form.js
|       |-- historial.js
|       |-- reporte-general.js
|       |-- reporte-exportadores.js
|       `-- panel-alertas.js
`-- css/
    `-- calicatas/
        |-- base.css
        |-- formularios.css
        |-- matrices.css
        |-- reportes.css
        `-- alertas.css
```

## 7. Plan seguro de migracion

### Fase 1: inventario y clasificacion

- mantener todos los nombres actuales;
- confirmar mediante pruebas cuales vistas legacy se usan;
- registrar temporalmente los nombres entregados a `res.render` si existe duda.

### Fase 2: extraer partials sin mover paginas

- crear `views/calicatas/shared/` y `views/calicatas/mediciones/`;
- reemplazar bloques repetidos por `include`;
- mantener cada pagina principal en su ruta actual;
- validar visualmente despues de cada partial.

### Fase 3: extraer JavaScript

- mover un script por vista a `public/js/calicatas/`;
- conservar IDs, clases, nombres de inputs y endpoints;
- pasar configuracion mediante `data-*` o un bloque JSON escapado;
- no mover simultaneamente HTML y JavaScript de una vista compleja.

### Fase 4: separar CSS

- conservar `/css/styles.css` como base temporal;
- mover reglas especificas por pagina a CSS del modulo;
- verificar que la cascada no cambie el diseño.

### Fase 5: mover paginas activas por grupos

Orden recomendado:

1. confirmacion y busqueda;
2. control y detalle;
3. formulario de datos;
4. formulario principal;
5. historial;
6. alertas;
7. reporte general.

Al mover `views/form.ejs` a `views/calicatas/registro/form.ejs`, solo debe cambiar internamente:

```js
res.render('calicatas/registro/form', locals);
```

La URL `/calicatas/form` debe permanecer intacta.

### Fase 6: tratar vistas legacy

- mover a `views/calicatas/legacy/` solo despues de confirmar que no se renderizan;
- no eliminarlas en la misma etapa;
- mantener una nota con fecha, reemplazo y evidencia de desuso.

## 8. Riesgos y controles

| Riesgo | Control recomendado |
|---|---|
| Romper rutas al mover archivos | Cambiar solo el string de `res.render`; nunca la URL Express. |
| Romper includes relativos | Probar cada pagina despues de moverla y preferir rutas de includes consistentes. |
| Perder variables EJS | Definir por vista un objeto `locals` explicito en el controlador. |
| Romper `id_dato` en edicion | No cambiar nombres de inputs ni indices durante la modularizacion visual. |
| Cambiar el diseño por CSS | Extraer estilos en bloques pequenos y comparar visualmente. |
| Romper scripts por orden de carga | Mantener inicialmente el mismo orden de scripts/CDN. |
| XSS en HTML creado con template strings | Escapar datos de API antes de asignarlos a `innerHTML`. |
| Duplicar eventos en historial | Centralizar render y registrar listeners mediante delegacion de eventos. |
| Romper PDF/Excel cliente | Extraer codigo sin reescribir algoritmos ni formatos. |
| Eliminar una vista heredada en uso | Confirmar con busqueda, logs y pruebas antes de archivar o borrar. |

## 9. Prioridades recomendadas

### Prioridad alta

1. Extraer JavaScript de `reporte_general.ejs`.
2. Unificar el render de filas de `registro_calicatas.ejs`.
3. Crear partials de matrices.
4. Crear partials compartidos de cabecera y navegacion.
5. Documentar y probar el contrato de `editar_calicata.ejs`.

### Prioridad media

1. Extraer filtros dependientes a un helper cliente configurable.
2. Dividir `panel_alertas_cards.ejs`.
3. Compartir resumen entre busqueda y control.
4. Separar CSS especifico del modulo.

### Prioridad baja o pendiente de validacion

1. Mover fisicamente todas las paginas a subcarpetas.
2. Archivar las vistas legacy.
3. Reubicar informes de dashboard.
4. Evaluar un sistema de layouts; no es necesario agregar una libreria actualmente.

## 10. Checklist para una futura modularizacion

- abrir menu de calicatas;
- abrir formulario principal;
- probar selects dependientes;
- registrar cabecera con y sin imagen;
- registrar las 12 mediciones;
- abrir confirmacion;
- buscar por ID;
- abrir detalle y comparacion;
- editar cabecera y mediciones;
- confirmar que `id_dato` sigue siendo valido;
- usar control administrativo y eliminacion;
- abrir historial y filtrar por fechas;
- expandir matrices del historial;
- descargar PDF individual;
- abrir reporte general;
- probar paginacion, PDF y Excel;
- abrir panel de alertas;
- probar filtros, paginacion y ambos PDF;
- verificar menus segun rol;
- comparar visualmente escritorio y pantalla movil.

## 11. Conclusion

El problema principal no es EJS como tecnologia, sino la falta de limites de dominio dentro de `views/` y la concentracion de HTML, comportamiento cliente y exportadores en archivos grandes.

La mejora mas segura es incremental:

1. crear partials reutilizables sin mover paginas;
2. extraer JavaScript y CSS conservando contratos;
3. mover paginas a `views/calicatas/` por flujo funcional;
4. mantener URLs y nombres de inputs;
5. validar cada vista antes de continuar con la siguiente.

Esta estrategia permite modularizar la capa visual sin mezclar el trabajo con cambios de negocio o base de datos.
