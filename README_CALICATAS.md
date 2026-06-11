# Modulo de calicatas

## 1. Proposito del documento

Este documento describe la arquitectura y operacion actual del modulo de calicatas despues de una refactorizacion gradual completada en cinco etapas.

Su objetivo es permitir que otro desarrollador pueda entender:

- que funcionalidades cubre el modulo;
- como se distribuyen las responsabilidades;
- que contratos se mantuvieron compatibles;
- como circulan los datos entre rutas, controladores, servicios y repositories;
- que pruebas manuales se realizaron;
- que riesgos siguen pendientes;
- cual es el siguiente cambio seguro recomendado.

Documentacion complementaria:

- `README_FUNCIONES.md`: inventario detallado de funciones.
- `README_VISTAS_CALICATAS.md`: inventario y propuesta modular para las vistas EJS.
- `DOCUMENTACION_PANEL_ALERTAS_CALICATAS.md`: detalle funcional del panel de alertas.
- `ARQUITECTURA_TECNICA.md`: arquitectura general del proyecto.

## 2. Resumen funcional

El modulo registra y consulta evaluaciones agricolas realizadas mediante calicatas. Una calicata combina una cabecera de contexto agricola con mediciones tomadas por profundidad y lado de la planta.

Funcionalidades principales:

- ingreso de cabecera de calicata;
- seleccion de fundo, campo, variedad y cuartel;
- registro de fecha, riego, vigor, metodo y estado fenologico;
- registro de tipo de suelo, observaciones, imagen y nota radicular;
- captura de humedad, pH y conductividad electrica;
- mediciones por profundidad y lado OLR, PLT y LLR;
- registro opcional relacionado con SFR;
- preparacion de tratamientos cuando la funcionalidad esta habilitada;
- busqueda por ID;
- detalle individual;
- comparacion con la calicata anterior del mismo contexto;
- edicion de cabecera y mediciones por `id_dato`;
- eliminacion administrativa;
- historial y consulta por fechas;
- reporte general paginado;
- exportacion Excel desde el navegador;
- PDF individual de calicata;
- panel de alertas de conductividad y nota radicular;
- PDF general de alertas;
- PDF comparativo individual de alerta.

Catalogos agricolas utilizados:

- fundos;
- campos;
- variedades;
- cuarteles;
- vigor;
- estado fenologico;
- metodos;
- tipos de suelo;
- lados de planta;
- profundidades.

## 3. Refactorizacion realizada

### ETAPA 1: limpieza del modelo

- se consolido `getCalicataById` en una sola implementacion;
- se elimino su export duplicado;
- se mantuvo sin cambios la consulta que JavaScript ejecutaba efectivamente;
- se verificaron sus consumidores.

### ETAPA 2: ordenamiento del router

- `routes/calicata.js` quedo limitado a definicion de rutas, middlewares y delegacion;
- los handlers grandes fueron extraidos del router;
- se preservaron URLs y middlewares;
- los patrones solapados de campos y variedades quedaron representados por una sola ruta efectiva compatible.

### ETAPA 3: separacion de controladores

- `calicatasController.js` quedo orientado a ingreso, consulta individual y administracion;
- `calicatasReportesController.js` concentra historial, reporte y PDF individual;
- `calicatasAlertasController.js` concentra panel de alertas y sus PDF;
- se corrigio la actualizacion de mediciones cuando `id_dato` llegaba como parte de arrays paralelos.

### ETAPA 4: repositories y services

- las consultas de catalogos se movieron a `catalogosCalicatasRepository.js`;
- las consultas y persistencia de calicatas se movieron a `calicatasRepository.js`;
- `calicatasModels.js` quedo como fachada temporal compatible;
- la normalizacion segura de datos de edicion se movio a `calicatasService.js`;
- los controladores del modulo dejaron de consultar SQL Server directamente.

### ETAPA 5: cierre documental

- se documenta la estructura resultante;
- se registran contratos y flujos;
- se deja trazabilidad de pruebas manuales;
- se identifican riesgos y siguientes pasos sin nuevos cambios funcionales.

## 4. Arquitectura actual

```text
HTTP / navegador
      |
      v
routes/calicata.js
      |
      +--> controllers/calicatasController.js
      +--> controllers/calicatasReportesController.js
      `--> controllers/calicatasAlertasController.js
                |
                +--> services/calicatasService.js
                +--> services/calicataAlertasService.js
                +--> models/calicatasModels.js (fachada compatible)
                +--> repositories/catalogosCalicatasRepository.js
                `--> repositories/calicatasRepository.js
                              |
                              v
                         SQL Server

Controllers --> views/*.ejs o respuestas JSON/PDF
```

### 4.1 Routes

Responsabilidad actual:

- declarar metodo y URL;
- aplicar `ensureAuthenticated` y `ensureAdmin`;
- aplicar `upload.single('imagen')` en la insercion de cabecera;
- delegar en el controlador correspondiente.

No debe contener:

- SQL directo;
- reglas de negocio;
- generacion extensa de PDF;
- transformaciones de datos complejas.

### 4.2 Controllers

Responsabilidad actual:

- recibir `req` y `res`;
- leer parametros, query string, body, usuario y sesion;
- validar requisitos HTTP basicos;
- coordinar fachada, services y repositories;
- renderizar EJS;
- responder JSON;
- generar y transmitir PDF cuando corresponde;
- traducir errores a respuestas HTTP.

Los controladores del modulo ya no importan `db.js` ni ejecutan `.query()` directamente.

### 4.3 Services

Responsabilidad:

- logica reutilizable sin SQL;
- normalizacion y validacion;
- agrupacion y transformacion de estructuras;
- reglas de alertas;
- comparacion historica.

Servicios actuales:

- `calicatasService.js`: normaliza las estructuras del formulario de edicion y garantiza que `id_dato` sea un entero valido.
- `calicataAlertasService.js`: agrupa filas, calcula alertas, arma matrices y compara la calicata actual con la anterior.

### 4.4 Repositories

Responsabilidad:

- acceso a SQL Server;
- parametrizacion con `mssql`;
- consultas de catalogos;
- insercion, lectura, actualizacion y eliminacion;
- consultas de historial, reportes y panel de alertas.

Regla de mantenimiento:

Las consultas complejas deben modificarse solo con pruebas que cubran filtros, aliases, joins, ordenamientos y estructura de respuesta.

### 4.5 Fachada `calicatasModels.js`

`models/calicatasModels.js` se mantiene como fachada temporal de compatibilidad.

Su funcion es:

- conservar los nombres historicos exportados;
- delegar internamente en los repositories;
- evitar romper consumidores externos como SFR y plagas;
- permitir una migracion gradual sin cambiar todos los `require` existentes.

No debe volver a acumular SQL nuevo.

### 4.6 Utils

- `dateUtils.js`: fechas para inputs y visualizacion, evitando desplazamientos no deseados.
- `tratamientosUtils.js`: extraccion, normalizacion, validacion y preparacion de tratamientos.

Los helpers PDF siguen dentro de los controladores especializados. Su extraccion no forma parte de esta etapa.

### 4.7 Views

Las vistas EJS mantienen:

- formularios;
- tablas y matrices;
- renderizado de datos;
- navegacion;
- JavaScript cliente para selects, filtros y exportaciones.

La organizacion visual sigue pendiente. Ver `README_VISTAS_CALICATAS.md`.

## 5. Mapa de archivos

| Archivo | Responsabilidad | Estado actual | Observaciones |
|---|---|---|---|
| `routes/calicata.js` | Rutas, middlewares y delegacion | Refactorizado | Conserva las rutas publicas. |
| `controllers/calicatasController.js` | Formulario, catalogos HTTP, insercion, detalle, busqueda, edicion y eliminacion | Refactorizado | Sin SQL directo. |
| `controllers/calicatasReportesController.js` | Historial, detalles JSON, reporte general y PDF individual | Refactorizado | PDFKit permanece aqui. |
| `controllers/calicatasAlertasController.js` | Panel, filtros, paginacion y PDF de alertas | Refactorizado | Contiene helpers de composicion PDF. |
| `models/calicatasModels.js` | Fachada historica | Compatibilidad temporal | Delega en repositories. |
| `services/calicatasService.js` | Normalizacion de edicion | Activo | Protege el contrato de `id_dato`. |
| `services/calicataAlertasService.js` | Reglas y comparaciones de alertas | Activo | No ejecuta SQL. |
| `repositories/calicatasRepository.js` | SQL de calicatas, reportes, alertas y persistencia | Activo | Contiene consultas complejas. |
| `repositories/catalogosCalicatasRepository.js` | SQL de catalogos agricolas | Activo | Consumido tambien mediante la fachada. |
| `utils/tratamientosUtils.js` | Normalizacion y validacion de tratamientos | Activo | La funcionalidad se controla desde el formulario/controlador. |
| `utils/dateUtils.js` | Formato de fechas | Activo | Funciones disponibles tambien en EJS mediante `res.locals`. |
| `views/form.ejs` | Formulario de cabecera | Activo | JavaScript embebido pendiente de ordenar. |
| `views/datoscalicata_form.ejs` | Formulario de mediciones | Activo | Mantener nombres de matriz. |
| `views/registro_calicatas.ejs` | Historial y detalle desplegable | Activo | Vista extensa con JavaScript embebido. |
| `views/ver_calicata.ejs` | Detalle individual y comparacion | Activo | Renderiza matrices en EJS. |
| `views/editar_calicata.ejs` | Edicion de cabecera y mediciones | Activo | No cambiar contrato `datos[id_dato]`. |
| `views/control_calicata.ejs` | Administracion y busqueda | Activo | Acceso a edicion y eliminacion. |
| `views/busca_calicata.ejs` | Busqueda simple por ID | Activo | Enlaza detalle y PDF. |
| `views/reporte_general.ejs` | Reporte, paginacion, PDF y Excel cliente | Activo | Una de las vistas de mayor riesgo. |
| `views/panel_alertas.ejs` | Filtros y pagina del panel | Activo | Incluye el partial de tarjetas. |
| `views/partials/panel_alertas_cards.ejs` | Tarjetas y comparaciones | Activo | Partial grande pendiente de division. |

## 6. Rutas publicas

Las rutas se muestran con el prefijo principal `/calicatas` configurado en `app.js`.

### 6.1 Formulario y catalogos

| Metodo | Ruta | Responsable | Respuesta |
|---|---|---|---|
| GET | `/calicatas/form` | `calicatasController.showForm` | Vista `form`. |
| GET | `/calicatas/getFundos` | `calicatasController.getFundos` | JSON de fundos. |
| GET | `/calicatas/getCampos/:idFundo` | `calicatasController.getCampos` | JSON de campos. |
| GET | `/calicatas/getVariedades/:idCampo` | `calicatasController.getVariedadesPorCampo` | JSON de variedades. |
| GET | `/calicatas/getCuarteles/:fundo/:campo/:variedad` | `calicatasController.getCuarteles` | JSON de cuarteles. |
| GET | `/calicatas/getVigor` | `calicatasController.getVigor` | JSON de vigor. |
| GET | `/calicatas/getEstadoFenologico` | `calicatasController.getEstadoFenologico` | JSON de estados. |
| GET | `/calicatas/getMetodos` | `calicatasController.getMetodos` | JSON de metodos. |

### 6.2 Ingreso

| Metodo | Ruta | Responsable | Respuesta |
|---|---|---|---|
| POST | `/calicatas/insertCalicata` | `calicatasController.insertCalicata` | Inserta cabecera y redirige a mediciones. Usa `upload.single('imagen')`. |
| GET | `/calicatas/datos/:id_calicata` | `calicatasController.showDatosCalicataForm` | Vista `datoscalicata_form`. |
| POST | `/calicatas/insertDatosCalicata` | `calicatasController.insertDatosCalicata` | Inserta mediciones y redirige a confirmacion. |
| GET | `/calicatas/confirmacion/:id_calicata` | `calicatasController.showConfirmacion` | Vista `calicata_insertada`. |

### 6.3 Consulta, edicion y administracion

| Metodo | Ruta | Responsable | Respuesta |
|---|---|---|---|
| GET | `/calicatas/buscar-calicata` | `calicatasController.showBuscarCalicata` | Vista `busca_calicata`. |
| POST | `/calicatas/buscar-calicata` | `calicatasController.buscarCalicataMenu` | Resultado en `busca_calicata`. |
| GET | `/calicatas/ver/:id_calicata` | `calicatasController.showCalicata` | Vista `ver_calicata`. |
| GET | `/calicatas/control` | `calicatasController.showControlCalicata` | Vista administrativa; requiere admin. |
| POST | `/calicatas/control/buscar` | `calicatasController.buscarCalicataControl` | Resultado en `control_calicata`. |
| GET | `/calicatas/buscar/:id_calicata` | `calicatasController.buscarCalicataPorId` | Resultado en `control_calicata`. |
| GET | `/calicatas/control/editar/:id_calicata` | `calicatasController.showEditarCalicata` | Vista `editar_calicata`; requiere admin. |
| POST | `/calicatas/actualizar/:id_calicata` | `calicatasController.actualizarCalicata` | Actualiza y redirige a busqueda. |
| POST | `/calicatas/control/eliminar/:id_calicata` | `calicatasController.eliminarCalicata` | Elimina y redirige; requiere admin. |

### 6.4 Historial y PDF individual

| Metodo | Ruta | Responsable | Respuesta |
|---|---|---|---|
| GET | `/calicatas/registro_calicata` | `calicatasReportesController.showRegistroCalicatas` | Vista `registro_calicatas`. |
| GET | `/calicatas/getCalicatas/:idFundo/:idCampo/:idVariedad` | `calicatasReportesController.getCalicatas` | JSON filtrado por fechas. |
| GET | `/calicatas/getDetalles/:idCalicata` | `calicatasReportesController.getDetallesCalicata` | JSON de mediciones. |
| GET | `/calicatas/downloadPDF/:idCalicata` | `calicatasReportesController.downloadCalicataPdf` | PDF individual. |

### 6.5 Reporte general

| Metodo | Ruta | Responsable | Respuesta |
|---|---|---|---|
| GET | `/calicatas/reporteGeneral` | `calicatasReportesController.showReporteGeneral` | Vista `reporte_general`. |
| GET | `/calicatas/getOpcionesReporteGeneral` | `calicatasReportesController.getOpcionesReporteGeneral` | JSON de opciones dependientes. |
| GET | `/calicatas/getReporteGeneral` | `calicatasReportesController.getReporteGeneral` | JSON paginado. |

La exportacion Excel y una exportacion PDF del reporte general se generan actualmente en el navegador desde `reporte_general.ejs`.

### 6.6 Panel de alertas

| Metodo | Ruta | Responsable | Respuesta |
|---|---|---|---|
| GET | `/calicatas/panel-alertas` | `calicatasAlertasController.showPanelAlertas` | Vista `panel_alertas`. |
| GET | `/calicatas/panel-alertas/opciones` | `calicatasAlertasController.getPanelAlertasFilterOptions` | JSON de filtros. |
| GET | `/calicatas/panel-alertas/pdf` | `calicatasAlertasController.exportPanelAlertasPdf` | PDF general de alertas. |
| GET | `/calicatas/panel-alertas/pdf/:id_calicata` | `calicatasAlertasController.exportPanelAlertaComparacionPdf` | PDF comparativo individual. |

### 6.7 Montajes heredados

`app.js` contiene montajes adicionales del router bajo `/form`, `/graficobi`, `/dashborad` y prefijos auxiliares de catalogos. No fueron modificados durante la refactorizacion para evitar romper compatibilidad.

Se consideran deuda tecnica y deben analizarse con pruebas antes de consolidarlos.

## 7. Flujos funcionales

### 7.1 Ingreso de nueva calicata

1. El usuario abre `GET /calicatas/form`.
2. `showForm` carga catalogos mediante la fachada `calicatasModels.js`.
3. El navegador carga campos, variedades y cuarteles mediante endpoints JSON.
4. El formulario envia `POST /calicatas/insertCalicata` como multipart.
5. `insertCalicata` valida usuario y contexto, resuelve el ID real del cuartel y prepara datos opcionales.
6. `calicatasRepository.insertCalicata` inserta la cabecera en `Calicatas_Nueva`.
7. El flujo redirige a `GET /calicatas/datos/:id_calicata`.
8. El usuario ingresa humedad, pH y conductividad por profundidad y lado.
9. `insertDatosCalicata` resuelve IDs de lado/profundidad y evita duplicados.
10. `insertMultipleDatosCalicata` persiste las filas en `DatosCalicata`.
11. Se renderiza la confirmacion.

### 7.2 Edicion de calicata

1. El usuario busca una calicata desde busqueda o control.
2. Abre `GET /calicatas/control/editar/:id_calicata`.
3. El controlador carga cabecera y mediciones, incluyendo `id_dato`.
4. La vista envia `POST /calicatas/actualizar/:id_calicata`.
5. `calicatasService.normalizeDatosEdicion` acepta:
   - filas indexadas por `id_dato`;
   - arrays paralelos generados por el formulario EJS.
6. Cada `id_dato` se convierte y valida como entero positivo.
7. Las filas invalidas se omiten con un warning.
8. Si no existe ninguna fila valida se responde con error controlado.
9. `calicatasRepository.updateCalicata` actualiza la cabecera.
10. Cada medicion valida se actualiza por `id_dato`.
11. El usuario es redirigido a la vista de busqueda/control.

Regla critica:

Nunca debe enviarse un array completo, `NaN`, `undefined` o string vacio a `request.input('id_dato', sql.Int, ...)`.

### 7.3 Reporte general

1. El usuario abre `GET /calicatas/reporteGeneral`.
2. Se cargan fundos y logo.
3. El navegador sincroniza opciones mediante `getOpcionesReporteGeneral`.
4. El usuario selecciona ubicacion, fechas y tipos de medicion.
5. `getReporteGeneral` delega la consulta paginada en el repository.
6. El controlador formatea fecha y JSON de mediciones.
7. La vista construye matrices y tabla HTML.
8. PDF y Excel pueden generarse en el navegador.
9. Cada fila puede enlazar el PDF individual del backend.

### 7.4 Panel de alertas

1. El usuario abre `GET /calicatas/panel-alertas`.
2. Se normalizan filtros y paginacion.
3. `getPanelAlertasData` obtiene filas planas desde SQL Server.
4. `calicataAlertasService.buildAlertPanel` agrupa por calicata.
5. Se construye la matriz de conductividad.
6. Se evalua diferencia respecto de la conductividad del agua.
7. Se evalua la nota radicular.
8. Se filtran y ordenan alertas visibles.
9. Para resultados paginados se busca la calicata anterior comparable.
10. El service construye comparaciones de cabecera, agua y puntos.
11. El controlador renderiza el panel.
12. El usuario puede exportar el PDF general o el PDF comparativo individual.

## 8. Compatibilidad mantenida

La refactorizacion preserva explicitamente:

- rutas publicas del modulo;
- metodos HTTP;
- middlewares de autenticacion y administrador;
- `upload.single('imagen')`;
- nombres de vistas EJS;
- nombres e IDs usados por formularios y JavaScript;
- estructura de `req.session.usuario` y autenticacion;
- nombres de tablas SQL;
- nombres de columnas SQL;
- joins, aliases y filtros de las consultas trasladadas;
- PDF individual;
- PDF de alertas;
- PDF comparativo;
- exportacion Excel cliente;
- panel de alertas;
- flujo de edicion por `id_dato`;
- exports historicos de `models/calicatasModels.js`;
- consumidores externos que requieren el modelo de calicatas.

## 9. Pruebas manuales realizadas

Estado registrado al cierre de la ETAPA 5: **probado manualmente**.

- [x] Abrir formulario de calicata.
- [x] Cargar fundos.
- [x] Seleccionar fundo y cargar campos.
- [x] Seleccionar campo y cargar variedades.
- [x] Seleccionar variedad y cargar cuarteles.
- [x] Insertar cabecera de calicata.
- [x] Insertar datos de humedad, pH y conductividad.
- [x] Ver confirmacion.
- [x] Buscar calicata por ID.
- [x] Abrir detalle `/ver/:id_calicata`.
- [x] Editar calicata.
- [x] Guardar cambios en cabecera.
- [x] Guardar cambios en datos de mediciones.
- [x] Confirmar que no vuelve el error de `id_dato`.
- [x] Abrir historial/registro.
- [x] Expandir detalle.
- [x] Descargar PDF individual.
- [x] Abrir reporte general.
- [x] Filtrar por fundo, campo, variedad y fechas.
- [x] Revisar panel de alertas.
- [x] Filtrar panel de alertas.
- [x] Exportar PDF de alertas.
- [x] Exportar PDF comparativo individual.

Limitacion actual:

No existe una suite automatizada equivalente. `npm test` no valida el sistema y termina con error intencional.

## 10. Riesgos pendientes

### 10.1 JavaScript embebido en EJS

`form.ejs`, `registro_calicatas.ejs`, `reporte_general.ejs` y `panel_alertas.ejs` concentran comportamiento cliente. Esto dificulta pruebas, reutilizacion y mantenimiento.

### 10.2 Vistas extensas

El reporte general, formulario principal, historial y partial de alertas mezclan presentacion, acceso a API y exportadores.

### 10.3 Falta de pruebas automatizadas

Los cambios dependen de validacion manual. Las areas de mayor riesgo son:

- serializacion de formularios;
- `id_dato`;
- consultas SQL complejas;
- filtros dependientes;
- PDF y Excel;
- comparacion historica.

### 10.4 Rutas y aliases heredados

Existen montajes adicionales en `app.js` y antecedentes de patrones solapados. No deben eliminarse sin trazabilidad de uso.

### 10.5 Fachada temporal

`calicatasModels.js` sigue siendo necesaria porque SFR, plagas y otros consumidores usan sus funciones historicas.

No debe retirarse hasta migrar y probar cada consumidor.

### 10.6 SQL complejo

Las consultas de reporte general, alertas, historial y calicata anterior son sensibles a:

- aliases esperados por EJS y JavaScript;
- filtros opcionales;
- ordenamiento;
- paginacion;
- estructura JSON generada por SQL Server.

No deben simplificarse sin pruebas automatizadas o comparacion de resultados.

### 10.7 PDF en controladores

Los helpers PDF siguen en controladores especializados. Es aceptable temporalmente, pero incrementa su tamano.

No se recomienda moverlos hasta contar con pruebas de salida documental.

## 11. Proxima mejora recomendada: ordenamiento de vistas

La siguiente etapa segura debe enfocarse exclusivamente en la capa visual.

Objetivos:

- mover JavaScript embebido hacia `public/js/calicatas/`;
- crear un archivo JavaScript por vista o responsabilidad;
- extraer partials EJS reutilizables;
- agrupar progresivamente paginas bajo `views/calicatas/`;
- mantener HTML y diseño visual;
- mantener URLs publicas;
- mantener IDs, `name`, clases y atributos `data-*`;
- mantener contratos de `fetch`;
- probar una vista antes de continuar con la siguiente.

Orden recomendado:

1. confirmacion y busqueda;
2. control y detalle;
3. formulario de mediciones;
4. formulario principal;
5. historial;
6. panel de alertas;
7. reporte general.

No se recomienda comenzar por `reporte_general.ejs`, aunque sea la vista mas grande, porque combina paginacion, PDF y Excel y tiene el mayor riesgo.

La propuesta completa esta en `README_VISTAS_CALICATAS.md`.

## 12. Reglas para futuros cambios

Antes de modificar el modulo:

1. identificar el flujo afectado;
2. confirmar ruta, controlador, service y repository involucrados;
3. revisar consumidores de `calicatasModels.js`;
4. mantener queries parametrizadas;
5. no cambiar aliases SQL sin revisar EJS y JavaScript;
6. no cambiar nombres de inputs de edicion sin probar `normalizeDatosEdicion`;
7. no mezclar refactorizacion con funcionalidades nuevas;
8. ejecutar `node --check` en archivos modificados;
9. ejecutar el checklist manual relacionado;
10. documentar riesgos no resueltos.

## 13. Estado final de la ETAPA 5

- estructura backend modularizada;
- compatibilidad historica preservada;
- pruebas manuales completadas;
- documentacion de funciones disponible;
- documentacion de vistas disponible;
- arquitectura y rutas documentadas;
- riesgos y deuda tecnica registrados;
- siguiente etapa definida sin ejecutarla.

La ETAPA 5 no introduce cambios funcionales.
# Filtro por especie en reportes de calicatas

## Solicitud funcional

Se agrego el filtro opcional `gen_especie` exclusivamente al reporte general de calicatas. El cambio permite filtrar la grilla y sus exportaciones PDF/Excel por la especie asociada a cada variedad.

La relacion utilizada es:

```sql
GEN_VARIEDAD.gen_especie = GEN_ESPECIE.Gen_especie
```

El catalogo muestra solo especies activas:

```sql
SELECT Gen_especie AS gen_especie, Nombre AS nombre_especie
FROM GEN_ESPECIE
WHERE estado = 1
ORDER BY Nombre
```

La estructura JSON del catalogo es:

```json
[
  { "gen_especie": 1, "nombre_especie": "UVA DE MESA" }
]
```

## Implementacion

Archivos modificados:

- `repositories/catalogosCalicatasRepository.js`: agrega `getEspecies()`.
- `controllers/calicatasReportesController.js`: carga `especies` en la vista y acepta `gen_especie` en el reporte.
- `repositories/calicatasRepository.js`: agrega especie a las opciones dependientes, consulta paginada y conteo total.
- `views/reporte_general.ejs`: agrega el select `gen_especie` con la opcion `Todas las especies`.
- `public/js/calicatas/reporte-general.js`: conserva el filtro en opciones, consulta y paginacion.

`models/calicatasModels.js` no requirio cambios porque ya expone las funciones de `catalogosCalicatasRepository` mediante su fachada de compatibilidad.

Endpoints existentes ampliados, sin cambiar sus rutas publicas:

- `GET /calicatas/getOpcionesReporteGeneral`: acepta `gen_especie` y agrega la clave `especies`, manteniendo `fundos`, `campos`, `variedades` y `cuarteles`.
- `GET /calicatas/getReporteGeneral`: acepta `gen_especie` y filtra mediante la relacion entre `Calicatas_Nueva.id_variedad`, `GEN_VARIEDAD.gen_variedad` y `GEN_VARIEDAD.gen_especie`.

Si `gen_especie` esta vacio o no es un entero positivo, no se aplica el filtro de especie. Las variedades y demas opciones dependientes se restringen cuando se selecciona una especie valida.

PDF y Excel no fueron reescritos: ambos se generan en el navegador desde el mismo lote filtrado devuelto por `getReporteGeneral`, por lo que respetan `gen_especie` sin cambiar formato ni estructura.

## Alcance preservado

No se modificaron:

- panel de alertas ni su PDF;
- formulario o insercion de calicatas;
- calculo de alertas;
- usuarios o autenticacion;
- modulo de plagas;
- modulo SFR;
- base de datos, tablas o columnas;
- rutas publicas;
- formato de PDF o Excel.

El panel de alertas queda fuera de esta etapa por solicitud explicita. No se agrego deuda tecnica ni refactorizacion general asociada.

## Validacion de especies activas

La consulta local devolvio:

- CLEMENTINA.
- MANDARINA.
- PALTOS.
- UVA DE MESA.
- UVA PISQUERA.

No devolvio las especies inactivas CEREZA ni TOMATES.

## Checklist manual

- [ ] Abrir reporte general de calicatas.
- [ ] Confirmar que aparece el filtro `Especie`.
- [ ] Confirmar que lista UVA DE MESA, CLEMENTINA, UVA PISQUERA, PALTOS y MANDARINA.
- [ ] Confirmar que no lista CEREZA ni TOMATES.
- [ ] Seleccionar UVA DE MESA.
- [ ] Confirmar que las variedades correspondan a UVA DE MESA.
- [ ] Filtrar solo por especie.
- [ ] Filtrar por especie y fundo.
- [ ] Filtrar por especie, fundo y campo.
- [ ] Filtrar por especie, fundo, campo y variedad.
- [ ] Confirmar que el reporte no muestra variedades de otra especie.
- [ ] Probar paginacion conservando la especie.
- [ ] Exportar Excel y confirmar que respeta el filtro.
- [ ] Exportar PDF y confirmar que respeta el filtro.
- [ ] Confirmar que el formulario de ingreso de calicatas sigue funcionando.
- [ ] Confirmar que plagas sigue funcionando.
- [ ] Revisar consola del navegador.
- [ ] Revisar consola del servidor.
