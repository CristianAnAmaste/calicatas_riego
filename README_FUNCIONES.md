# Inventario de funciones del modulo de calicatas

## 1. Objetivo y alcance

Este documento inventaria las funciones que participan directamente en el modulo de calicatas. Incluye:

- controladores HTTP y generacion de PDF;
- acceso a datos y catalogos SQL;
- reglas del panel de alertas y comparacion historica;
- normalizacion de tratamientos y fechas;
- handlers definidos directamente en las rutas;
- funciones JavaScript de las vistas de calicatas.

El inventario enumera funciones nombradas, helpers asignados a variables y handlers HTTP anonimos. Los callbacks triviales escritos directamente dentro de `map`, `forEach`, `filter`, `reduce`, eventos o `Promise.all` se consideran parte de la funcion que los contiene y no se registran como unidades independientes.

No se incluyen funciones exclusivas de autenticacion, dashboard, plagas o SFR. Las funciones de SFR que reutilizan catalogos de `calicatasModels` se consideran consumidores externos del modulo y no funciones propias de calicatas.

## 2. Flujo principal

1. `showForm` carga los catalogos y renderiza `views/form.ejs`.
2. Los endpoints `getFundos`, `getCampos`, `getVariedadesPorCampo` y `getCuarteles` alimentan los selects dependientes.
3. `insertCalicata` valida la cabecera, resuelve el cuartel, guarda la imagen y los tratamientos, e inserta `Calicatas_Nueva`.
4. La ruta `GET /datos/:id_calicata` prepara el formulario de mediciones.
5. `insertDatosCalicata` transforma la matriz recibida y guarda las filas de `DatosCalicata`.
6. Las rutas de historial, busqueda, administracion y reporte consultan la cabecera y sus mediciones.
7. El panel de alertas obtiene filas SQL, las agrupa y aplica las reglas de `calicataAlertasService`.

## 3. Controladores de calicatas

Desde la ETAPA 3 las responsabilidades HTTP se distribuyen en tres archivos:

- `controllers/calicatasController.js`: ingreso, catalogos, formulario de mediciones, busqueda, vista, edicion, actualizacion y eliminacion.
- `controllers/calicatasReportesController.js`: historial, detalle JSON, PDF individual y reporte general.
- `controllers/calicatasAlertasController.js`: panel de alertas, filtros, paginacion y PDF de alertas/comparacion.

### 3.1 Alertas: filtros, transformacion y paginacion

Archivo: `controllers/calicatasAlertasController.js`

| Funcion | Parametros | Retorno / salida | Responsabilidad |
|---|---|---|---|
| `getPanelAlertasFilters` | `source = {}` | Objeto de filtros | Normaliza fundo, campo, variedad, tipo de alerta y rango de fechas. |
| `chunkArray` | `items`, `size` | Arreglo de bloques | Divide resultados para distribuir tarjetas en paginas PDF. |
| `getPanelAlertasResult` | `filters` | `Promise<Array>` | Consulta el modelo y construye el panel mediante el servicio de alertas. |
| `mapCalicataToAlertRows` | `calicata`, `datos = []` | Filas compatibles con el servicio | Convierte una cabecera y sus mediciones al formato usado por el panel. |
| `getPanelAlertaById` | `idCalicata` | Alerta o `null` | Carga una calicata individual y calcula sus alertas. |
| `enrichAlertasWithComparison` | `alertas = []` | Alertas enriquecidas | Busca la calicata anterior comparable y agrega la comparacion historica. |
| `paginateItems` | `items`, `page`, `perPage` | Resultado paginado | Calcula pagina actual, total, limites e items visibles. |
| `formatDate` | `fecha` | Texto de fecha | Adaptador local de `formatDateForDisplay`. |
| `formatAlertaDepthLabel` | `profundidad` | Texto | Formatea una profundidad para mostrarla en reportes. |
| `sanitizeFilePart` | `value` | Texto seguro | Limpia fragmentos usados en nombres de archivos PDF. |

### 3.2 Alertas: construccion de PDF

| Funcion | Parametros | Responsabilidad |
|---|---|---|
| `buildAlertasPdfPages` | `calicatas` | Distribuye calicatas entre la primera pagina y las paginas siguientes. |
| `getPdfPageLayout` | `doc`, `showTitle` | Calcula margenes y area util de una pagina. |
| `drawPdfHeader` | `doc`, opciones | Dibuja titulo, resumen y encabezado del PDF. |
| `drawPdfFooter` | `doc`, `pageNumber`, `totalPages` | Dibuja numeracion y pie de pagina. |
| `drawLabelValue` | `doc`, coordenadas, etiqueta, valor, opciones | Dibuja un par etiqueta/valor y permite resaltar alertas. |
| `drawConductividadTable` | `doc`, `calicata`, coordenadas, ancho | Renderiza la matriz de conductividad por profundidad y lado. |
| `drawCalicataCard` | `doc`, `calicata`, `position` | Dibuja una tarjeta completa de alerta. |
| `drawPdfPage` | `doc`, opciones | Compone una pagina con encabezado, tarjetas y pie. |
| `ensureDetailPdfSpace` | `doc`, `minHeight` | Agrega pagina cuando no queda espacio vertical suficiente. |
| `renderCompactKeyValueGrid` | `doc`, `rows`, opciones | Dibuja datos clave/valor en una grilla compacta. |
| `renderSummaryRow` | `doc`, `leftItem`, `rightItem`, opciones | Renderiza dos elementos de resumen en una fila. |
| `drawCompactSectionTitle` | `doc`, `title`, `subtitle` | Dibuja el encabezado de una seccion comparativa. |
| `estimateCompactTableHeight` | configuracion | Estima el alto requerido por una tabla. |
| `drawCompactTable` | `doc`, `config` | Dibuja tablas compactas reutilizables. |
| `renderResumenActual` | `doc`, `calicata` | Resume identificacion, ubicacion, agua y alertas actuales. |
| `renderCabeceraComparativa` | `doc`, `comparacionAnterior` | Muestra cabeceras de la calicata actual y anterior. |
| `renderTablaAgua` | `doc`, `comparacionAnterior` | Compara pH y conductividad del agua. |
| `renderTablaPuntoAPuntoCompacta` | `doc`, `comparacionAnterior` | Dibuja diferencias por profundidad y lado. |
| `drawPanelAlertaComparisonPdf` | `doc`, `calicata` | Genera el contenido completo del PDF comparativo individual. |

### 3.3 Handlers HTTP exportados

| Funcion | Entrada HTTP | Salida | Responsabilidad |
|---|---|---|---|
| `showForm` | `req`, `res` | Vista `form` | Carga fundos, vigor, estado fenologico, metodos y tipos de suelo. |
| `getFundos` | `req`, `res` | JSON | Devuelve el catalogo de fundos. |
| `getCampos` | `req.params.idFundo` | JSON | Devuelve campos asociados a un fundo. |
| `getVariedadesPorCampo` | `req.params.idCampo` | JSON | Devuelve variedades disponibles para un campo. |
| `getCuarteles` | parametros de ubicacion | JSON | Devuelve cuarteles para fundo, campo y variedad. |
| `getVigor` | `req`, `res` | JSON | Devuelve el catalogo de vigor. |
| `getEstadoFenologico` | `req`, `res` | JSON | Devuelve estados fenologicos. |
| `getMetodos` | `req`, `res` | JSON | Devuelve metodos de evaluacion/riego. |
| `insertCalicata` | formulario multipart | Redireccion o error | Valida la cabecera, normaliza tratamientos, resuelve el cuartel e inserta la calicata. Usa `upload.single('imagen')` en la ruta. |
| `insertDatosCalicata` | `body.id_calicata`, `body.datos` | Redireccion | Evita duplicados, resuelve IDs de lado/profundidad e inserta la matriz de mediciones. |
| `showDatosCalicataForm` | `req.params.id_calicata` | Vista `datoscalicata_form` | Prepara el ingreso de mediciones. |
| `showConfirmacion` | `req.params.id_calicata` | Vista `calicata_insertada` | Renderiza la confirmacion. |
| `buscarCalicataControl` | formulario | Vista `control_calicata` | Busca desde administracion. |
| `buscarCalicataPorId` | parametro de ruta | Vista `control_calicata` | Carga una calicata por ID. |
| `showControlCalicata` | `req`, `res` | Vista `control_calicata` | Renderiza la pantalla administrativa. |
| `eliminarCalicata` | parametro de ruta | Redireccion | Elimina detalle y cabecera. |
| `showEditarCalicata` | parametro de ruta | Vista `editar_calicata` | Carga la edicion. |
| `showCalicata` | parametro de ruta | Vista `ver_calicata` | Muestra detalle y comparacion anterior. |
| `buscarCalicataMenu` | formulario | Vista `busca_calicata` | Busca desde el menu. |
| `showBuscarCalicata` | `req`, `res` | Vista `busca_calicata` | Renderiza el formulario de busqueda. |
| `actualizarCalicata` | formulario | Redireccion | Actualiza cabecera y mediciones. |

Handlers de `calicatasReportesController.js`: `showRegistroCalicatas`, `getCalicatas`, `getDetallesCalicata`, `downloadCalicataPdf`, `showReporteGeneral`, `getOpcionesReporteGeneral` y `getReporteGeneral`.

Handlers de `calicatasAlertasController.js`: `showPanelAlertas`, `getPanelAlertasFilterOptions`, `exportPanelAlertasPdf` y `exportPanelAlertaComparacionPdf`.

## 4. Modelo y acceso a SQL Server

Archivo: `models/calicatasModels.js`

### 4.1 Catalogos y resolucion de IDs

| Funcion | Parametros | Retorno | Tabla o fuente principal |
|---|---|---|---|
| `getFundos` | ninguno | Fundos | `GEN_FUNDO` |
| `getCampos` | `idFundo` | Campos del fundo | `GEN_CAMPO` |
| `getVariedadesPorCampo` | `idCampo` | Variedades del campo | catalogos de campo/variedad |
| `getCuarteles` | `idFundo`, `idCampo`, `idVariedad` | Cuarteles coincidentes | catalogo de cuarteles |
| `getTipoSuelo` | ninguno | Tipos de suelo | catalogo de suelo |
| `getVigor` | ninguno | Valores de vigor | catalogo de vigor |
| `getEstadoFenologico` | ninguno | Estados fenologicos | catalogo fenologico |
| `getMetodos` | ninguno | Metodos | catalogo de metodos |
| `getFundoById` | `idFundo` | Fundo o `null` | `GEN_FUNDO` |
| `getCampoById` | `idCampo` | Campo o `null` | `GEN_CAMPO` |
| `getCuartelById` | `idCuartel` | Cuartel o `null` | catalogo de cuarteles |
| `getNombreCampoById` | `idCampo` | Nombre | `GEN_CAMPO` |
| `getNombreFundoById` | `idFundo` | Nombre | `GEN_FUNDO` |
| `getNombreCuartelById` | `idCuartel` | Nombre/codigo | catalogo de cuarteles |
| `getCuartelId` | `{ gen_fundo, gen_campo, gen_variedad, codigo }` | ID real del cuartel | catalogo de cuarteles |
| `getIdLadoByNombre` | `nombreLado` | ID de lado | catalogo de lados |
| `getIdProfundidadByRango` | `rangoProfundidad` | ID de profundidad | catalogo de profundidades |
| `getLados` | ninguno | Lados de medicion | catalogo de lados |
| `getProfundidades` | ninguno | Profundidades | catalogo de profundidades |
| `getLogoBase64` | ninguno | Data URI/base64 | Imagen institucional local |

### 4.2 Persistencia y consulta de calicatas

| Funcion | Parametros | Retorno | Responsabilidad |
|---|---|---|---|
| `insertCalicata` | `calicataData` | Resultado SQL con ID | Inserta la cabecera en `Calicatas_Nueva` y persiste datos asociados. |
| `insertDatosCalicata` | `datosCalicata` | Resultado SQL | Inserta una medicion individual en `DatosCalicata`. |
| `insertMultipleDatosCalicata` | `datosAInsertar` | Resultado de la operacion | Inserta varias mediciones, reutilizando una transaccion/solicitud SQL. |
| `existeDatosCalicata` | `id_calicata` | Booleano | Indica si ya existen mediciones para la calicata. |
| `countDatosCalicata` | `id_calicata` | Numero | Cuenta filas existentes en `DatosCalicata`. |
| `getCalicataById` | `id_calicata` | Cabecera enriquecida o `null` | Obtiene una calicata con nombres de fundo, campo, variedad y cuartel. |
| `getPreviousCalicataByContext` | `id_calicata` | Calicata anterior o `null` | Busca la anterior mas cercana con el mismo contexto agricola. |
| `getDatosCalicataById` | `id_calicata` | Mediciones | Obtiene humedad, pH y conductividad por lado/profundidad. |
| `getPanelAlertasData` | `filters = {}` | Filas planas | Consulta cabeceras y detalles para calcular alertas. |
| `getPanelAlertasFilterOptions` | `filters = {}` | `{ fundos, campos, variedades }` | Obtiene opciones dependientes presentes en los datos de calicatas. |

Helpers locales de `getPanelAlertasFilterOptions`:

| Funcion | Responsabilidad |
|---|---|
| `buildWhere` | Construye dinamicamente el `WHERE` de los catalogos y permite excluir la dimension que se esta consultando. |
| `createRequest` | Crea un request SQL y registra los parametros de filtro aplicables. |

### Consolidacion de `getCalicataById`

Durante la ETAPA 1 se elimino la implementacion incompleta que era reemplazada por elevacion de declaraciones. El modelo conserva una sola implementacion de `getCalicataById` y una sola entrada en `module.exports`, sin modificar la consulta que ya era efectiva.

## 5. Servicio de alertas

Archivo: `services/calicataAlertasService.js`

Constantes de dominio exportadas:

- `DELTA_CONDUCTIVIDAD_ALERTA`: diferencia permitida respecto de la conductividad del agua.
- `UMBRAL_NOTA_RADICULAR`: limite usado para activar la alerta radicular.
- `PROFUNDIDADES_ORDEN`: orden canonico de profundidades.
- `LADOS_ORDEN`: orden canonico de lados.

| Funcion | Parametros | Retorno / responsabilidad |
|---|---|---|
| `toNumber` | `value` | Convierte a numero finito o devuelve `null`. |
| `formatNumber` | `value` | Formatea mediciones numericas. |
| `formatNota` | `value` | Formatea la nota radicular. |
| `formatSignedNumber` | `value`, `decimals = 2` | Formatea diferencias incluyendo signo. |
| `formatNullableDisplay` | `value`, `formatter` | Muestra un marcador cuando el dato no existe. |
| `formatDepthLabel` | `profundidad` | Genera la etiqueta visible de profundidad. |
| `groupRowsByCalicata` | `rows = []` | Agrupa filas SQL planas por `id_calicata` y conserva su detalle. |
| `buildConductividadMatrix` | `detalle`, `conductividadAgua` | Construye la matriz y marca puntos fuera del umbral. |
| `buildAlertSummary` | `calicata` | Calcula alertas, textos, resumen y puntos comprometidos. |
| `buildComparisonStatus` | `current`, `previous`, `difference` | Clasifica la evolucion entre mediciones. |
| `normalizePreviousDetailRows` | `rows = []` | Normaliza el detalle de la calicata anterior. |
| `buildPointComparisonRows` | `currentDetail`, `previousRows` | Compara cada combinacion de profundidad y lado. |
| `buildPointComparisonMatrix` | `pointRows = []` | Convierte comparaciones en una matriz para vista/PDF. |
| `buildHeaderComparison` | `current`, `previous` | Arma metadatos de ambas calicatas. |
| `buildWaterComparison` | `current`, `previous` | Compara pH y conductividad del agua. |
| `buildClosestPreviousComparison` | `current`, `previous`, `previousRows` | Compone la comparacion historica completa. |
| `compareCalicatas` | `a`, `b` | Ordena por fecha e ID descendentes. |
| `normalizeAlertType` | `tipoAlerta = ''` | Acepta solo `conductividad`, `nota_radicular` o vacio. |
| `matchesSelectedAlert` | `calicata`, `tipoAlerta` | Determina si una calicata cumple el filtro de alerta. |
| `buildAlertPanel` | `rows = []`, `options = {}` | Agrupa, resume, filtra y ordena el panel final. |

Solo se exportan las funciones publicas `buildAlertPanel`, `buildClosestPreviousComparison` y `normalizeAlertType`, ademas de las constantes. El resto constituye la implementacion interna del servicio.

## 6. Utilidades asociadas

### 6.1 Tratamientos

Archivo: `utils/tratamientosUtils.js`

| Funcion | Responsabilidad |
|---|---|
| `toTrimmedString` | Convierte un valor a texto sin espacios laterales. |
| `normalizeDate` | Normaliza una fecha recibida desde formulario. |
| `normalizePositiveInteger` | Acepta solo enteros positivos validos. |
| `toArray` | Convierte entradas simples o ausentes a arreglo. |
| `extractTreatmentsFromFlatBody` | Reconstruye tratamientos desde campos paralelos del formulario. |
| `isEmptyTreatment` | Detecta una fila de tratamiento completamente vacia. |
| `normalizeTreatments` | Unifica nombres, fecha, producto, ingrediente, dosis y volumen. |
| `validateTreatments` | Valida campos obligatorios, limites y coherencia de tratamientos. |
| `buildTreatmentPersistencePayload` | Agrega `idCalicata` y prepara filas para persistencia. |

Estas funciones son utilizadas por `insertCalicata` para procesar los tratamientos asociados a la cabecera.

### 6.2 Fechas

Archivo: `utils/dateUtils.js`

| Funcion | Responsabilidad |
|---|---|
| `isDateOnlyString` | Reconoce cadenas `YYYY-MM-DD`. |
| `pad` | Completa componentes numericos con cero inicial. |
| `toUtcParts` | Obtiene partes UTC sin desplazar fechas de solo dia. |
| `formatDateForInput` | Produce `YYYY-MM-DD` para inputs HTML y SQL/formularios. |
| `formatDateForDisplay` | Produce una fecha visible para las vistas. |
| `formatTodayForInput` | Devuelve la fecha actual en formato de input. |

`formatDateForDisplay` y `formatDateForInput` tambien se registran en `res.locals` desde `app.js`.

## 7. Rutas y controlador de operaciones

Archivo: `routes/calicata.js`

Este archivo contiene solamente configuracion de `multer`, middlewares y declaraciones de rutas. Desde la ETAPA 3 delega en los controladores base, reportes y alertas sin cambiar URLs, consultas ni respuestas HTTP.

| Metodo y ruta | Delegacion / responsabilidad |
|---|---|
| `GET /form` | Delega en `showForm`. |
| `GET /panel-alertas` | Delega en `showPanelAlertas`. |
| `GET /panel-alertas/opciones` | Delega en `getPanelAlertasFilterOptions`. |
| `GET /panel-alertas/pdf` | Delega en `exportPanelAlertasPdf`. |
| `GET /panel-alertas/pdf/:id_calicata` | Delega en `exportPanelAlertaComparacionPdf`. |
| `GET /getFundos` | Delega en `getFundos`. |
| `GET /getCampos/:idFundo` | Delega en `getCampos`. |
| `GET /getVariedades/:idCampo` | Consulta variedades por campo y responde JSON. |
| `GET /registro_calicata` | Carga catalogos iniciales y renderiza el historial. |
| `GET /getCuarteles/:fundo/:campo/:variedad` | Consulta cuarteles y responde JSON. |
| `GET /getVigor` | Delega en `getVigor`. |
| `GET /getEstadoFenologico` | Delega en `getEstadoFenologico`. |
| `GET /getMetodos` | Delega en `getMetodos`. |
| `GET /datos/:id_calicata` | Carga cabecera, lados y profundidades; renderiza `datoscalicata_form`. |
| `GET /getCalicatas/:idFundo/:idCampo/:idVariedad` | Lista calicatas y permite filtrar por fechas. |
| `GET /getDetalles/:idCalicata` | Devuelve matrices de humedad, pH y conductividad. |
| `GET /downloadPDF/:idCalicata` | Genera el informe PDF individual. |
| `GET /reporteGeneral` | Renderiza el reporte general. |
| `GET /getOpcionesReporteGeneral` | Devuelve opciones dependientes para los filtros del reporte. |
| `GET /getReporteGeneral` | Ejecuta la consulta paginada y devuelve datos del reporte. |
| `GET /confirmacion/:id_calicata` | Renderiza la confirmacion de insercion. |
| `POST /insertCalicata` | Ejecuta `upload.single('imagen')` y `insertCalicata`. |
| `POST /insertDatosCalicata` | Delega en `insertDatosCalicata`. |
| `POST /control/buscar` | Busca una calicata para administracion. |
| `GET /buscar/:id_calicata` | Busca por ID y renderiza el resultado. |
| `GET /control` | Renderiza la pantalla administrativa; requiere administrador. |
| `POST /control/eliminar/:id_calicata` | Elimina detalle y cabecera; requiere administrador. |
| `GET /control/editar/:id_calicata` | Carga la edicion administrativa. |
| `GET /ver/:id_calicata` | Muestra detalle y comparacion con la anterior. |
| `POST /buscar-calicata` | Procesa la busqueda por ID. |
| `GET /buscar-calicata` | Renderiza el formulario de busqueda. |
| `POST /actualizar/:id_calicata` | Actualiza datos editables de la cabecera. |

Funciones distribuidas entre el controlador base y el de reportes:

| Funcion | Responsabilidad |
|---|---|
| `getVariedadesPorCampo` | Responde el catalogo dependiente usado por `/getVariedades/:idCampo`. |
| `showRegistroCalicatas` | Renderiza el historial filtrado del usuario. |
| `getCuarteles` | Responde cuarteles por fundo, campo y variedad. |
| `showDatosCalicataForm` | Prepara el formulario de mediciones. |
| `getCalicatas` | Consulta el historial por ubicacion y rango de fechas. |
| `getDetallesCalicata` | Devuelve las mediciones de una calicata. |
| `downloadCalicataPdf` | Genera el PDF individual. |
| `showReporteGeneral` | Renderiza la vista inicial del reporte general. |
| `getOpcionesReporteGeneral` | Obtiene opciones dependientes del reporte. |
| `getReporteGeneral` | Ejecuta la consulta paginada del reporte. |
| `showConfirmacion` | Renderiza la confirmacion de insercion. |
| `buscarCalicataControl` | Procesa la busqueda del panel administrativo. |
| `buscarCalicataPorId` | Muestra una calicata por ID en la vista de control. |
| `showControlCalicata` | Renderiza el panel administrativo vacio. |
| `eliminarCalicata` | Elimina detalle y cabecera respetando dependencias. |
| `showEditarCalicata` | Carga la vista de edicion. |
| `showCalicata` | Carga detalle y comparacion anterior. |
| `buscarCalicataMenu` | Procesa la busqueda desde el menu. |
| `showBuscarCalicata` | Renderiza el formulario de busqueda. |
| `actualizarCalicata` | Actualiza cabecera y mediciones editables. |
| `formatearFecha` | Helper interno del PDF individual. |
| `drawTable` | Helper interno que dibuja matrices en el PDF. |

`GET /getOpcionesReporteGeneral` declara ademas el helper local `buildWhere`, que arma las condiciones SQL de cada catalogo sin restringir por la misma dimension solicitada.

Las antiguas declaraciones `/getCampos/:gen_fundo` y `/getVariedades/:gen_campo` tenian exactamente el mismo patron Express que `/getCampos/:idFundo` y `/getVariedades/:idCampo`. Por orden de registro nunca eran alcanzadas. Se conserva un unico patron canonico para cada URL; el nombre interno del parametro no cambia la URL consumida por formularios o `fetch`.

## 8. Funciones JavaScript en vistas

### `views/form.ejs`

| Funcion | Responsabilidad |
|---|---|
| `toggleSFRFields` | Muestra, oculta y habilita campos SFR dentro del formulario combinado. |
| `syncTreatmentLimitState` | Habilita o bloquea agregar tratamientos segun el limite. |
| `renumberTreatments` | Reasigna indices y etiquetas despues de agregar/eliminar filas. |
| `addTreatmentRow` | Inserta una nueva fila de tratamiento en el formulario. |

### `views/datoscalicata_form.ejs`

| Funcion | Responsabilidad |
|---|---|
| `getCE` | Lee la conductividad electrica ingresada para una profundidad y lado. |

### `views/registro_calicatas.ejs`

| Funcion | Responsabilidad |
|---|---|
| `formatearFecha` | Formatea fechas del historial en el navegador. |
| `descargarPDF` | Abre el PDF individual de una calicata. |
| `toggleCalicataDetails` | Expande/oculta el detalle y dispara su carga bajo demanda. |
| `cargarDetallesCalicata` | Consulta `/getDetalles/:id` y renderiza las matrices. |
| `generarTabla` | Genera el HTML de una matriz de mediciones. Es una funcion interna de `cargarDetallesCalicata`. |

### `views/panel_alertas.ejs`

| Funcion | Responsabilidad |
|---|---|
| `buildPanelUrl` | Construye la URL paginada conservando filtros. |
| `buildPdfUrl` | Construye la URL de exportacion con los filtros actuales. |
| `fillSelect` | Rellena un select dependiente y conserva la seleccion. |
| `syncOptions` | Consulta opciones validas y sincroniza fundo, campo y variedad. |

### `views/reporte_general.ejs`

| Funcion | Responsabilidad |
|---|---|
| `resetReporte` | Limpia resultados, paginacion y acciones de exportacion. |
| `llenarSelect` | Rellena selects de filtros. |
| `actualizarOpciones` | Sincroniza opciones disponibles del reporte. |
| `formatearFecha` | Formatea fechas de filas y exportaciones. |
| `getTiposSeleccionados` | Obtiene mediciones seleccionadas: humedad, pH y/o conductividad. |
| `tiposToHeaderLabel` | Convierte los tipos seleccionados en una etiqueta visible. |
| `tiposToQueryParam` | Serializa tipos para el query string. |
| `actualizarPaginacion` | Redibuja controles y estado de pagina. |
| `generarTablaDatos` | Renderiza las calicatas y sus matrices en HTML. |
| `obtenerDatosParaPDF` | Convierte el resultado actual en datos exportables. |
| `buildDatosStackPDF` | Construye bloques de contenido para pdfMake. |
| `tablaTipoPDF` | Genera una tabla PDF para un tipo de medicion. |
| `exportarAExcel` | Genera y descarga el reporte Excel desde el navegador. |

### `views/ver_calicata.ejs`

| Funcion | Responsabilidad |
|---|---|
| `formatear` | Normaliza valores de celdas para visualizacion. |
| `renderTabla` | Renderiza una matriz de detalle en la vista individual. |

## 9. Dependencias entre capas

```text
routes/calicata.js
  -> controllers/calicatasController.js
       -> models/calicatasModels.js
       -> utils/tratamientosUtils.js
       -> utils/dateUtils.js
       -> db.js
  -> controllers/calicatasReportesController.js
       -> models/calicatasModels.js
       -> db.js
       -> utils/dateUtils.js
  -> controllers/calicatasAlertasController.js
       -> models/calicatasModels.js
       -> services/calicataAlertasService.js
       -> utils/dateUtils.js

views/*.ejs
  -> endpoints de routes/calicata.js mediante fetch/form submit
```

## 10. Observaciones tecnicas

1. `routes/calicata.js` quedo limitado a declaraciones de rutas y middlewares durante la ETAPA 2.
2. `getCalicataById` quedo consolidada en una sola implementacion durante la ETAPA 1.
3. Los patrones solapados de campos y variedades quedaron representados por una sola ruta canonica compatible.
4. Los bloques historicos comentados no se trasladaron porque no formaban parte del router activo.
5. Durante la ETAPA 3 se elimino el controlador transitorio `calicatasOperacionesController.js` y sus funciones se repartieron entre el controlador base y el de reportes.
5. `insertDatosCalicata` utiliza `countDatosCalicata` para impedir una segunda insercion completa del detalle.
6. El proyecto no tiene pruebas automatizadas: `npm test` esta configurado para finalizar con error de forma intencional.
7. Hay logica de presentacion y exportacion considerable dentro de EJS; convendria mover el JavaScript a archivos de `public/js` para facilitar pruebas y reutilizacion.

## 11. Archivos principales del modulo

- `controllers/calicatasController.js`
- `controllers/calicatasReportesController.js`
- `controllers/calicatasAlertasController.js`
- `models/calicatasModels.js`
- `services/calicataAlertasService.js`
- `routes/calicata.js`
- `utils/tratamientosUtils.js`
- `utils/dateUtils.js`
- `views/form.ejs`
- `views/datoscalicata_form.ejs`
- `views/registro_calicatas.ejs`
- `views/ver_calicata.ejs`
- `views/editar_calicata.ejs`
- `views/control_calicata.ejs`
- `views/busca_calicata.ejs`
- `views/reporte_general.ejs`
- `views/panel_alertas.ejs`
- `views/partials/panel_alertas_cards.ejs`
