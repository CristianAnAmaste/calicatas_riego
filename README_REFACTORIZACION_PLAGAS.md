# Refactorizacion segura del modulo de monitoreo de plagas

## Objetivo

Este documento registra el diagnostico y las etapas ejecutadas para modularizar el modulo de monitoreo de plagas sin cambiar sus rutas publicas, contratos HTTP, consultas SQL ni comportamiento funcional.

El modulo se encuentra montado desde `app.js` con el prefijo:

```js
app.use('/plagas', plagasRoutes);
```

La implementacion principal permanece en `routes/plagas.js`.

## Estado inicial

El diagnostico de la Etapa 0 determino que:

- `routes/plagas.js` tiene aproximadamente 1.674 lineas.
- Mezcla routing, autorizacion, validacion, SQL, transacciones, imagenes, renderizado EJS, PDF y Excel.
- No existian controllers, services ni repositories propios de plagas.
- Plagas reutiliza catalogos agricolas y el logo mediante `models/calicatasModels.js`.
- Las operaciones de registro, historial, imagenes, PDF, Excel y administracion son de riesgo alto.
- Las primeras rutas aptas para extraccion eran navegacion y catalogos simples.

## Dependencias compartidas con calicatas

Plagas utiliza actualmente estas funciones de `models/calicatasModels.js`:

| Funcion | Uso en plagas | Clasificacion |
|---|---|---|
| `getFundos()` | Carga inicial del formulario de registro | Catalogo agricola compartido |
| `getCampos(idFundo)` | Select Fundo -> Campo | Catalogo agricola compartido |
| `getVariedadesPorCampo(idCampo)` | Select Campo -> Variedad | Catalogo agricola compartido |
| `getCuarteles(fundo, campo, variedad)` | Select Variedad -> Cuartel | Catalogo agricola compartido |
| `getLogoBase64()` | Logo para frontend y PDF | Recurso visual compartido |

Estas dependencias se mantienen temporalmente para evitar cambios simultaneos en calicatas, plagas y SFR.

## Vistas detectadas

### Vistas activas existentes

- `views/plagas/menu_monitoreo.ejs`
- `views/plagas/registro.ejs`
- `views/plagas/historial.ejs`
- `views/plagas/datosmonitoreo.ejs`
- `views/plagas/monitoreolisto.ejs`

### Referencias a vistas ausentes

- `views/plagas/ver.ejs`
- `views/plagas/buscar.ejs`
- `views/plagas/control.ejs`

No se corrigieron estas referencias durante la Etapa 1.

Tambien existe un enlace a `/plagas/reportes`, pero no se encontro una ruta ni una vista asociada. Se mantiene sin cambios.

## Etapa 1: controladores simples

### Objetivo

Extraer exclusivamente handlers de navegacion y catalogos de bajo riesgo, conservando `routes/plagas.js` como router y manteniendo exactamente los contratos existentes.

### Archivos creados

#### `controllers/plagasNavigationController.js`

Contiene:

- `showMenu(req, res)`

Responsabilidad:

- Obtener el usuario desde `req.session.usuario` o `req.user`.
- Renderizar `plagas/menu_monitoreo` con `{ usuario }`.

#### `controllers/plagasCatalogosController.js`

Contiene:

- `getLogoBase64(req, res)`
- `getCampos(req, res)`
- `getVariedades(req, res)`
- `getCuarteles(req, res)`

Responsabilidades preservadas:

- Validacion de parametros numericos.
- Uso de `models/calicatasModels.js`.
- Respuestas JSON originales.
- Estados HTTP `400` y `500` originales.
- Mensajes de error originales.
- Estructura original de los catalogos.

### Archivo modificado

#### `routes/plagas.js`

Se agregaron los imports:

```js
const plagasNavigationController = require('../controllers/plagasNavigationController');
const plagasCatalogosController = require('../controllers/plagasCatalogosController');
```

Las cinco rutas permitidas ahora delegan en controladores.

## Rutas delegadas

| Metodo | Ruta relativa | URL final | Middleware | Controlador |
|---|---|---|---|---|
| GET | `/monitoreos` | `/plagas/monitoreos` | `ensureAuthenticated`, `ensureMonitoreo` | `plagasNavigationController.showMenu` |
| GET | `/logoBase64` | `/plagas/logoBase64` | `ensureAuthenticated` | `plagasCatalogosController.getLogoBase64` |
| GET | `/getCampos/:gen_fundo` | `/plagas/getCampos/:gen_fundo` | `ensureAuthenticated` | `plagasCatalogosController.getCampos` |
| GET | `/getVariedades/:gen_campo` | `/plagas/getVariedades/:gen_campo` | `ensureAuthenticated` | `plagasCatalogosController.getVariedades` |
| GET | `/getCuarteles/:gen_fundo/:gen_campo/:gen_variedad` | `/plagas/getCuarteles/:gen_fundo/:gen_campo/:gen_variedad` | `ensureAuthenticated` | `plagasCatalogosController.getCuarteles` |

## Contratos preservados

La Etapa 1 no cambio:

- El prefijo `/plagas`.
- Las rutas relativas.
- Los nombres de parametros.
- Los middlewares de autenticacion y autorizacion.
- Las funciones consumidas desde `calicatasModels`.
- Los filtros agricolas existentes.
- Las respuestas JSON.
- Los codigos HTTP.
- Los mensajes de error.
- Las vistas ni sus variables EJS.

## Imports conservados en `routes/plagas.js`

El import de `calicatasModel` no fue eliminado porque el router todavia lo utiliza en:

- `GET /registro`, para `getFundos()`.
- `GET /downloadPDFMonitoreo/:id`, para `getLogoBase64()`.

Tambien permanecen sin cambios:

- `sql` y `poolPromise`.
- `ExcelJS`.
- `PDFDocument`.
- `sharp`.
- `multer`.

Estas dependencias siguen siendo necesarias para rutas que no pertenecen al alcance de la Etapa 1.

## Bloques que quedaron intactos

No se modificaron:

- `POST /insert`.
- `GET /historial`.
- `GET /detalle/:id`.
- `GET /imagen/:id/:n`.
- `GET /ver/:id_monitoreo`.
- `GET /downloadPDFMonitoreo/:id`.
- `GET /exportExcel`.
- Rutas de busqueda.
- Rutas administrativas.
- `GET /monitoreolisto`.
- `GET /api/monitoreos`.
- `GET /datosmonitoreo`.
- `POST /insert-detalle-form`.
- Helpers de imagenes.
- Fallback de imagenes legacy.
- Helpers de columnas dinamicas.
- Resolucion SDP/CSG.
- Logica PDF y Excel.
- Consultas SQL complejas.
- Vistas EJS y JavaScript frontend.

## Validacion tecnica ejecutada

Se comprobo la sintaxis con:

```powershell
node --check routes\plagas.js
node --check controllers\plagasNavigationController.js
node --check controllers\plagasCatalogosController.js
```

Las tres comprobaciones finalizaron correctamente.

Tambien se reviso el diff para confirmar que los cambios se limitaron a:

- Dos imports nuevos.
- Delegacion de cinco rutas.
- Creacion de dos controladores.

## Riesgos pendientes

- La validacion estatica no reemplaza las pruebas con sesion y base de datos reales.
- Plagas continua dependiendo temporalmente de `calicatasModels`.
- `routes/plagas.js` conserva bloques de alto riesgo y gran tamano.
- Las vistas `plagas/ver`, `plagas/buscar` y `plagas/control` siguen ausentes.
- `/plagas/reportes` sigue sin ruta conocida.
- No existen pruebas automatizadas configuradas en `package.json`.

## Checklist manual de la Etapa 1

- [ ] Iniciar sesion con usuario normal.
- [ ] Abrir `/plagas/monitoreos`.
- [ ] Confirmar que renderiza el menu de monitoreo.
- [ ] Confirmar que respeta usuario y rol igual que antes.
- [ ] Abrir `/plagas/registro`.
- [ ] Confirmar que carga el formulario.
- [ ] Confirmar que carga fundos.
- [ ] Seleccionar fundo y verificar `GET /plagas/getCampos/:gen_fundo`.
- [ ] Seleccionar campo y verificar `GET /plagas/getVariedades/:gen_campo`.
- [ ] Seleccionar variedad y verificar `GET /plagas/getCuarteles/:gen_fundo/:gen_campo/:gen_variedad`.
- [ ] Verificar que `/plagas/logoBase64` responde igual que antes.
- [ ] Revisar consola del navegador.
- [ ] Revisar consola del servidor.
- [ ] Confirmar que no se rompio el modulo de calicatas.
- [ ] Confirmar que no se rompio el registro de plagas.
- [ ] Confirmar que no se rompio el historial de plagas.

## Criterio de cierre

La Etapa 1 se considera cerrada cuando el menu, el logo y los selects dependientes funcionan igual que antes, sin regresiones en calicatas, registro o historial de plagas.

## Siguiente etapa recomendada

No avanzar hasta completar el checklist manual.

La proxima etapa debe mantener un alcance pequeno. Antes de mover SQL complejo, conviene diagnosticar la extraccion del handler de carga inicial `GET /plagas/registro` y del catalogo propio `GET /plagas/getMonitoreadores`, determinando si pueden pasar a controller sin crear services ni repositories todavia.

## Etapa 2.5: Correccion gradual de vistas faltantes

### Problema detectado

Al acceder a rutas existentes de busqueda, detalle y administracion, Express no podia encontrar las vistas solicitadas. El error observado fue:

```text
Error: Failed to lookup view "plagas/control" in views directory
```

El mismo problema estructural afectaba a las vistas `plagas/buscar` y `plagas/ver`.

### Vistas creadas

| Vista | Rutas que la utilizan | Variables manejadas |
|---|---|---|
| `views/plagas/control.ejs` | `GET /plagas/admin`, `POST /plagas/admin/buscar` | `usuario`, `monitoreo`, `datos`, `buscado` |
| `views/plagas/buscar.ejs` | `GET /plagas/buscar`, `POST /plagas/buscar` | `monitoreo`, `buscado` |
| `views/plagas/ver.ejs` | `GET /plagas/ver/:id_monitoreo` | `cab`, `det` y soporte defensivo para `id` |

Las vistas se implementaron de forma minima y defensiva:

- No exigen variables nuevas al backend.
- Comprueban variables indefinidas antes de utilizarlas.
- Comprueban que las colecciones sean arrays.
- Muestran mensajes seguros cuando no existen resultados o detalles.
- No contienen `fetch` ni JavaScript frontend complejo.
- No agregan librerias nuevas.
- Utilizan Bootstrap y `/css/styles.css`, igual que otras vistas existentes del modulo.

### Acciones existentes conservadas

`control.ejs` utiliza exclusivamente:

- `POST /plagas/admin/buscar`
- `POST /plagas/admin/actualizar/:id`
- `POST /plagas/admin/eliminar/:id`
- `GET /plagas/monitoreos`

`buscar.ejs` utiliza exclusivamente:

- `POST /plagas/buscar`
- `GET /plagas/ver/:id`
- `GET /plagas/downloadPDFMonitoreo/:id`
- `GET /plagas/monitoreos`

`ver.ejs` utiliza exclusivamente:

- `GET /plagas/historial`
- `GET /plagas/downloadPDFMonitoreo/:id`
- `GET /plagas/monitoreos`

### Elementos no modificados

Esta etapa no modifico:

- `routes/plagas.js`.
- Controladores, services, repositories o models.
- Consultas SQL.
- Middlewares, rutas publicas o redirecciones.
- Logica de busqueda, detalle o administracion.
- `POST /plagas/insert`.
- Historial de plagas.
- Imagenes y fallback legacy.
- PDF o Excel.
- Helpers SDP/CSG.
- Modulo de calicatas o SFR.

No se corrigio `/plagas/reportes`; el enlace sigue sin ruta ni vista conocida.

### Objetivo de compatibilidad

Las vistas creadas recuperan la navegacion basica y evitan errores de render por archivos ausentes. No representan una ampliacion funcional ni una reorganizacion visual completa del modulo.

### Riesgos pendientes

- Las operaciones administrativas de eliminacion y actualizacion siguen ejecutando la logica backend existente.
- No debe probarse eliminacion con datos productivos.
- Las vistas muestran IDs de estado y posicion porque las consultas actuales de `/plagas/ver` y `/plagas/admin/buscar` no entregan nombres descriptivos.
- `/plagas/reportes` continua pendiente.
- Las rutas deben validarse con una sesion y una base de datos reales.

### Checklist manual de la Etapa 2.5

- [ ] Iniciar sesion con usuario normal.
- [ ] Abrir `/plagas/monitoreos`.
- [ ] Abrir `/plagas/buscar`.
- [ ] Confirmar que no falla por vista faltante.
- [ ] Buscar un ID existente de prueba.
- [ ] Buscar un ID inexistente.
- [ ] Abrir `/plagas/ver/:id_monitoreo` con un ID existente.
- [ ] Confirmar que no falla por vista faltante.
- [ ] Abrir `/plagas/admin` con usuario administrador.
- [ ] Confirmar que no falla por vista faltante.
- [ ] Buscar un monitoreo desde administracion.
- [ ] Confirmar que muestra datos o un mensaje seguro.
- [ ] No probar eliminacion en produccion.
- [ ] No probar actualizacion destructiva sin respaldo.
- [ ] Revisar consola del servidor.
- [ ] Revisar consola del navegador.
- [ ] Confirmar que `/plagas/registro` sigue funcionando.
- [ ] Confirmar que `/plagas/historial` sigue funcionando.
- [ ] Confirmar que calicatas sigue funcionando.

### Criterio de cierre de la Etapa 2.5

La etapa queda cerrada cuando `/plagas/buscar`, `/plagas/ver/:id_monitoreo` y `/plagas/admin` renderizan sin errores por vistas faltantes y muestran datos o mensajes defensivos conforme a las variables actuales del backend.

## Etapa 2.6: Correccion critica de resolucion SDP

### Problema detectado

Los monitoreos nuevos podian guardar `sdp` como `NULL` aunque la combinacion agricola tuviera un SDP valido. Esto dejaba el valor vacio en historial, detalle, vista individual, API, PDF, Excel y pantalla de confirmacion, porque todos esos flujos consumen el campo persistido en `moni_cabeceramonitoreo.sdp`.

El problema era critico porque el modulo se utiliza para monitoreo de plagas e informes SAG.

### Ubicacion de la logica SDP

La resolucion permanece en `routes/plagas.js`, dentro de:

- `resolveCodigoYSdpByCodigo(tx, f, c, v, codigoInput)`.
- `resolveCodigoYSdpById(tx, f, c, v, cu)`.
- `POST /plagas/insert`, que persiste el resultado en `moni_cabeceramonitoreo.sdp` y conserva `csg` cuando la columna existe.

### Causa raiz

Ambos resolvers apuntaban a `MONI_CUARTELSDPMONI2`. En la base local esa tabla no existe, por lo que la deteccion dinamica de columnas devolvia `null` y los resolvers terminaban de forma anticipada con `sdp: null` y `csg: null`.

El historial Git confirma que la logica funcional anterior utilizaba `MONI_CUARTELSDPMONI`. La tabla fuente `MONI_SDPPRUEBA2` si existe y contiene `CODIGO_SDP`, `GEN_FUNDO`, `GEN_CAMPO`, `GEN_VARIEDAD`, `CUARTEL` y `CODIGO_TRAZABILIDAD`.

### Correccion aplicada

Se corrigieron exclusivamente las dos constantes `tablaMapeo`:

```js
const tablaPrueba = 'MONI_SDPPRUEBA2';
const tablaMapeo = 'MONI_CUARTELSDPMONI';
```

Se mantiene el criterio original:

- Resolver primero el cuartel exacto en `GEN_CUARTEL` mediante Fundo, Campo, Variedad y codigo, o mediante `gen_cuartel`.
- Obtener los SDP validos de `MONI_SDPPRUEBA2` para Fundo, Campo y Variedad.
- Intersectarlos con `MONI_CUARTELSDPMONI` mediante SDP y codigo visible de cuartel.
- Recuperar `sdp` y `csg` sin alterar sus contratos ni columnas de destino.

Caso de referencia verificado en la base local:

```text
GEN_FUNDO=3, GEN_CAMPO=4, GEN_VARIEDAD=22, CUARTEL=4
GEN_CUARTEL=3049, CODIGO_SDP=60195, CODIGO_TRAZABILIDAD=0404
```

### Archivos modificados

- `routes/plagas.js`.
- `README_REFACTORIZACION_PLAGAS.md`.

### Elementos mantenidos intactos

- Rutas publicas y middlewares.
- Controladores extraidos en las etapas 1 y 2.
- `getCuarteles` y filtros agricolas compartidos.
- Vistas EJS.
- Consultas de historial, detalle, API, PDF y Excel.
- Imagenes y fallback legacy.
- Administracion, eliminacion y actualizacion.
- Modulos de calicatas y SFR.
- Estructura, tablas y columnas de la base de datos.

Este cambio es un hotfix funcional y no una nueva etapa de refactorizacion.

### Impacto esperado

Los monitoreos insertados despues del hotfix deben persistir el SDP resuelto en `moni_cabeceramonitoreo.sdp`. Las rutas `/plagas/historial`, `/plagas/ver/:id_monitoreo`, `/plagas/downloadPDFMonitoreo/:id`, `/plagas/exportExcel`, `/plagas/api/monitoreos`, `/plagas/monitoreolisto` y `/plagas/datosmonitoreo` ya leen ese campo, por lo que no requirieron cambios.

Los registros historicos que ya tengan `sdp` nulo no se actualizan automaticamente con este hotfix.

### Validacion tecnica

```powershell
node --check routes\plagas.js
node --check controllers\plagasNavigationController.js
node --check controllers\plagasCatalogosController.js
node --check controllers\plagasRegistroController.js
```

### Checklist manual de la Etapa 2.6

- [ ] Registrar un monitoreo de prueba con datos que deberian resolver SDP.
- [ ] Confirmar que al guardar se persiste o se muestra el SDP correcto.
- [ ] Abrir historial.
- [ ] Confirmar que el SDP aparece en la fila principal.
- [ ] Expandir detalle.
- [ ] Confirmar que el SDP aparece en resumen si corresponde.
- [ ] Abrir `/plagas/ver/:id_monitoreo`.
- [ ] Confirmar que el SDP aparece si la vista lo muestra.
- [ ] Descargar PDF individual.
- [ ] Confirmar que el SDP aparece en PDF si corresponde.
- [ ] Exportar Excel.
- [ ] Confirmar que el SDP aparece en Excel si corresponde.
- [ ] Probar Fundo 3, Campo 4, Variedad 22 y Cuartel 4; debe resolver `CODIGO_SDP=60195`.
- [ ] Revisar consola del servidor.
- [ ] Revisar consola del navegador.
- [ ] Confirmar que `/plagas/registro` sigue funcionando.
- [ ] Confirmar que Fundo -> Campo -> Variedad -> Cuartel sigue funcionando.
- [ ] Confirmar que calicatas sigue funcionando.

### Riesgos pendientes

- La validacion funcional completa requiere sesion web y un registro de prueba controlado.
- Los datos historicos con SDP nulo requieren una correccion de datos separada y explicitamente autorizada.
- La resolucion sigue dependiendo de que `MONI_CUARTELSDPMONI` y `MONI_SDPPRUEBA2` tengan mapeos consistentes para el codigo visible del cuartel.
