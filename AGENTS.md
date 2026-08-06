# AGENTS.md - Contexto del proyecto Calicatas

## Proposito del archivo

Este archivo mantiene contexto tecnico permanente para futuras sesiones de Codex en el repositorio del sistema interno de Calicatas de Fruticola Atacama / Atacama Grapes.

Debe ayudar a entender la arquitectura real del proyecto, los nombres reales de archivos, las tablas SQL observadas en el codigo y las decisiones tecnicas confirmadas. No debe convertirse en un historial de conversacion.

## Resumen del proyecto

El proyecto corresponde al sistema interno de Calicatas y Monitoreo Agricola. Permite registrar, consultar y reportar calicatas agricolas con informacion de riego, suelo, conductividad, pH, humedad, temperatura si aplica, SFR si corresponde, nota de sistema radicular, tipo de suelo, fundo, campo, cuartel, variedad, especie y estado fenologico.

El sistema se usa para Copiapo y Vicuna. Copiapo trabaja principalmente con UVA DE MESA. Vicuna incorpora especies adicionales, entre ellas UVA DE MESA, CLEMENTINA, UVA PISQUERA, PALTOS y MANDARINA.

## Stack tecnico

- Node.js + Express.
- EJS como motor de vistas.
- SQL Server mediante `mssql`.
- Bootstrap en vistas.
- Passport con estrategia local para autenticacion.
- `express-session` y `express-flash`.
- `multer` para carga de imagenes en calicatas.
- `pdfkit` para algunos reportes PDF del backend.
- `exceljs` para exportaciones Excel del backend.
- `xlsx`, `pdfmake` y CDN frontend en `views/reporte_general.ejs` para exportaciones del reporte general en navegador.
- `sharp` esta instalado como dependencia.

## Estructura real del proyecto

- `app.js`: configura Express, sesiones, Passport, EJS, rutas principales y servidor en puerto `4000`.
- `db.js`: conexion principal a SQL Server `SistemaRiego` mediante `mssql`.
- `routes/`: contiene `auth.js`, `calicata.js`, `dashboard.js`, `plagas.js`, `sfr.js`.
- `controllers/`: contiene controladores de calicatas, reportes, alertas, plagas y SFR.
- `repositories/`: contiene `calicatasRepository.js` y `catalogosCalicatasRepository.js`.
- `models/`: contiene `calicatasModels.js`, `sfrModels.js`, `userModel.js`.
- `services/`: contiene logica auxiliar de calicatas y alertas.
- `utils/`: utilidades de fechas y tratamientos.
- `views/`: varias vistas historicas de calicatas viven directamente en la raiz de `views/`, no todas bajo `views/calicatas/`.
- `views/calicatas/`: contiene `menu_calicatas.ejs`, `reporte_cantidad_calicatas.ejs` y parciales compartidos.
- `public/js/calicatas/`: JavaScript cliente separado para formularios, historial, reporte general, panel de alertas, datos y control.
- `public/css/`: estilos globales y tema de calicatas.

## Modulos principales

- Calicatas: registro, detalle de mediciones, busqueda, control admin, visualizacion, reportes generales, cantidad de calicatas y panel de alertas.
- SFR: registro opcional ligado a calicatas cuando `sfr_medido` es `si`.
- Plagas: modulo separado con rutas propias en `routes/plagas.js` y controladores parciales.
- Dashboard / menu: rutas y vistas de navegacion general.
- Autenticacion: `routes/auth.js` y `config/passportConfig.js`.

## Menu principal y resumen operativo

- `routes/auth.js` renderiza el menu principal admin en `views/menu_seleccion.ejs` y el menu de usuarios solo Calicatas en `views/calicatas/menu_calicatas.ejs`.
- `controllers/plagasNavigationController.js` renderiza el menu de usuarios de Monitoreo en `views/plagas/menu_monitoreo.ejs`.
- `services/dashboardHomeService.js` arma las tarjetas resumen del menu principal segun permisos del usuario.
- El resumen de Calicatas usa `VW_Calicatas_PBI` y cuenta `COUNT(DISTINCT id_calicata)`, coherente con el modulo de cantidad de calicatas.
- En el resumen de Calicatas del menu principal, usuarios no admin se filtran por fundos asignados en `usuario_fundo` mediante `usuario_fundo.id_usuario` y `usuario_fundo.gen_fundo = VW_Calicatas_PBI.gen_fundo`. Admin mantiene vista global.
- Si un usuario no admin no tiene fundos asignados en `usuario_fundo`, el resumen de Calicatas no debe usar datos globales como fallback; muestra tarjetas sobrias sin informacion de alcance.
- El resumen de Monitoreo usa `dbo.moni_cabeceramonitoreo`, donde una fila representa un monitoreo, y usa `fecha_monitoreo` para el conteo mensual y ultimo monitoreo.
- Las tarjetas resumen se renderizan con el parcial `views/partials/home_summary_cards.ejs`, solo cuando existe `dashboardResumen.cards`.
- Si una consulta de resumen falla, `dashboardHomeService` registra el error y devuelve una tarjeta sobria de informacion no disponible para ese modulo, sin bloquear el acceso al menu.

## Modulo de calicatas

### Rutas reales

El archivo principal es `routes/calicata.js`. Rutas relevantes confirmadas:

- `GET /calicatas/form`: formulario de registro, `calicatasController.showForm`.
- `GET /calicatas/getFundos`: catalogo de fundos.
- `GET /calicatas/getCampos/:idFundo`: campos por fundo.
- `GET /calicatas/getVariedades/:idCampo`: variedades por campo.
- `GET /calicatas/getCuarteles/:fundo/:campo/:variedad`: cuarteles por fundo, campo y variedad.
- `GET /calicatas/getEstadoFenologico`: estados fenologicos actuales sin filtro por especie.
- `GET /calicatas/estados-fenologicos?variedad=:id`: estados fenologicos filtrados por grupo de la especie asociada a la variedad. Tambien acepta `gen_especie`.
- `GET /calicatas/getVigor`: vigor.
- `GET /calicatas/getMetodos`: metodos.
- `POST /calicatas/insertCalicata`: inserta cabecera con imagen opcional.
- `GET /calicatas/datos/:id_calicata`: formulario de datos por profundidad/lado.
- `POST /calicatas/insertDatosCalicata`: inserta mediciones.
- `GET /calicatas/confirmacion/:id_calicata`: confirmacion.
- `GET /calicatas/ver/:id_calicata`: vista solo lectura.
- `GET /calicatas/control`: control admin.
- `GET /calicatas/control/editar/:id_calicata`: edicion admin.
- `POST /calicatas/actualizar/:id_calicata`: actualiza cabecera editable y mediciones.
- `POST /calicatas/control/eliminar/:id_calicata`: elimina calicata y datos asociados.
- `GET /calicatas/registro_calicata`: historial.
- `GET /calicatas/getCalicatas/:idFundo/:idCampo/:idVariedad`: listado filtrado por fundo/campo/variedad y fechas.
- `GET /calicatas/getDetalles/:idCalicata`: detalle de mediciones.
- `GET /calicatas/downloadPDF/:idCalicata`: PDF individual.
- `GET /calicatas/reporteGeneral`: reporte general.
- `GET /calicatas/getOpcionesReporteGeneral`: opciones dependientes del reporte general.
- `GET /calicatas/getReporteGeneral`: datos paginados del reporte general.
- `GET /calicatas/reporte-cantidad`: reporte de cantidad de calicatas.
- `GET /calicatas/reporte-cantidad/excel`: exportacion Excel.
- `GET /calicatas/reporte-cantidad/pdf`: exportacion PDF.
- `GET /calicatas/reporte-cantidad/opciones`: opciones dependientes.
- `GET /calicatas/panel-alertas`: panel de alertas.
- `GET /calicatas/panel-alertas/opciones`: opciones del panel.
- `GET /calicatas/panel-alertas/pdf`: exportacion PDF del panel.
- `GET /calicatas/panel-alertas/pdf/:id_calicata`: PDF comparativo de alerta.

### Controladores

- `controllers/calicatasController.js`: formulario, catalogos JSON simples, insercion de cabecera, insercion de datos, control, busqueda, visualizacion, edicion y eliminacion.
- `controllers/calicatasReportesController.js`: historial, detalle para historial, PDF individual, reporte general, reporte de cantidad, Excel y PDF.
- `controllers/calicatasAlertasController.js`: panel de alertas, filtros, PDF general y PDF comparativo.

### Repositorios y modelo puente

- `models/calicatasModels.js` reexporta funciones desde `repositories/catalogosCalicatasRepository.js` y `repositories/calicatasRepository.js`.
- `repositories/catalogosCalicatasRepository.js` contiene catalogos y busquedas auxiliares: fundos, especies, campos, variedades, cuarteles, tipo suelo, vigor, estado fenologico, metodos, lados, profundidades y resolucion de cuartel.
- `repositories/catalogosCalicatasRepository.js` contiene la lectura de estados fenologicos por grupo mediante `obtenerEstadosFenologicosPorVariedad`, `obtenerEstadosFenologicosPorEspecie` y `obtenerTodosLosEstadosFenologicos`.
- `repositories/calicatasRepository.js` contiene insercion y consulta principal de calicatas, datos, reportes, panel de alertas, reporte general y cantidad de calicatas.

## Base de datos y tablas relevantes

Tablas y vistas confirmadas en consultas del codigo:

- `Calicatas_Nueva`: cabecera de calicatas. Usa `id_calicata`, `gen_fundo`, `gen_campo`, `gen_cuartel`, `id_variedad`, `id_estadofenologico`, `id_vigor`, `id_metodo`, fechas, riego, imagen, pH, conductividad de agua, SFR, tipo suelo y nota radicular.
- `DatosCalicata`: mediciones por `id_calicata`, `id_lado`, `id_profundidad`, `humedad`, `ph`, `conductividad_electrica`.
- `GEN_FUNDO`: fundos.
- `GEN_CAMPO`: campos.
- `GEN_VARIEDAD`: variedades. El codigo usa `GEN_VARIEDAD.gen_especie` para relacionar variedad con especie en el reporte general.
- `GEN_VARIEDAD_CAMPO`: relacion campo-variedad usada para cargar variedades del formulario.
- `GEN_CUARTEL`: cuarteles. En registro se muestra `CODIGO`, luego el backend resuelve `GEN_CUARTEL` real con fundo, campo, variedad y codigo.
- `GEN_ESPECIE`: especies. Se consulta con `Gen_especie AS gen_especie` y `Nombre AS nombre_especie`.
- `estado_fenologico`: estados fenologicos. Campos confirmados: `id_estadofenologico`, `nom_estadofenologico`.
- `vigor_planta`: vigor.
- `Metodo` / `metodo`: metodos. Hay consultas con distinto casing.
- `TipoSuelo`: tipo de suelo.
- `LadoPlanta`: lados de planta.
- `Profundidad`: rangos de profundidad.
- `ParametrosSistema`: logo.
- `VW_Calicatas_PBI`: vista usada por reporte de cantidad de calicatas.
- `DatosSFR`: tabla usada desde `models/sfrModels.js`.

Existe `sql/migrations/001_estados_fenologicos_por_grupo.sql` para crear y poblar de forma idempotente las tablas de grupos fenologicos.

## Convenciones del proyecto

- Rutas de calicatas centralizadas en `routes/calicata.js`.
- Controladores con funciones `show...`, `get...`, `insert...`, `export...`, `actualizar...`.
- Repositorios usan `poolPromise` y parametros `.input(...)` de `mssql`.
- La cabecera de calicata usa `id_variedad` para almacenar `GEN_VARIEDAD.gen_variedad`.
- En SQL de estados fenologicos se debe usar exactamente `id_estadofenologico`.
- Las vistas historicas de calicatas estan en raiz de `views/` y las vistas nuevas/parciales pueden estar bajo `views/calicatas/`.
- El codigo tiene mezcla de casing SQL (`Gen_Fundo`, `gen_fundo`, `GEN_FUNDO`), por lo que cambios futuros deben respetar los nombres existentes por consulta y probar contra SQL Server.
- Hay documentacion previa en `README_CALICATAS.md`, `README_FUNCIONES.md`, `README_VISTAS_CALICATAS.md`, `ARQUITECTURA_TECNICA.md` y `DOCUMENTACION_PANEL_ALERTAS_CALICATAS.md`.

## Flujo funcional de calicatas

### Registro

1. `GET /calicatas/form` llama `calicatasController.showForm`.
2. `showForm` carga en paralelo fundos, vigor, estados fenologicos, metodos y tipos de suelo.
3. `views/form.ejs` renderiza el formulario.
4. `public/js/calicatas/form-registro.js` carga dependientes:
   - Fundo seleccionado -> `GET /calicatas/getCampos/:idFundo`.
   - Campo seleccionado -> `GET /calicatas/getVariedades/:idCampo`.
   - Variedad seleccionada -> `GET /calicatas/getCuarteles/:fundo/:campo/:variedad`.
5. El selector de estado fenologico se renderiza inicialmente desde `estadoFenologico`.
6. Desde la primera fase de grupos fenologicos, al cambiar variedad `public/js/calicatas/form-registro.js` recarga `estadoFenologicoSelect` con `GET /calicatas/estados-fenologicos?variedad=:id`. Si falla, intenta fallback con `GET /calicatas/getEstadoFenologico`.
7. El formulario envia `POST /calicatas/insertCalicata`.
8. `insertCalicata` resuelve `GEN_CUARTEL` real desde codigo visible y guarda cabecera en `Calicatas_Nueva`.
9. Si `sfr_medido` es `si`, tambien intenta insertar en `DatosSFR`.
10. Luego redirige a `GET /calicatas/datos/:id_calicata`.
11. `POST /calicatas/insertDatosCalicata` guarda las mediciones en `DatosCalicata`.

### Edicion

- `GET /calicatas/control/editar/:id_calicata` renderiza `views/editar_calicata.ejs`.
- La edicion actual permite modificar hilera, planta, observaciones, pH agua, CE agua y mediciones.
- La edicion actual no muestra ni modifica `id_estadofenologico`.
- `POST /calicatas/actualizar/:id_calicata` normaliza datos con `services/calicatasService.js` y actualiza con `calicatasRepository.updateCalicata`.

### Visualizacion

- `GET /calicatas/ver/:id_calicata` usa `getCalicataById`, `getDatosCalicataById` y `getPreviousCalicataByContext`.
- `views/ver_calicata.ejs` muestra datos generales, comparacion con calicata anterior y matrices de humedad, pH y conductividad.

### Reportes

- Historial: `GET /calicatas/registro_calicata`, vista `views/registro_calicatas.ejs`, JS `public/js/calicatas/historial.js`.
- PDF individual: `GET /calicatas/downloadPDF/:idCalicata`, generado con `pdfkit` en backend.
- Reporte general: `GET /calicatas/reporteGeneral`, vista `views/reporte_general.ejs`, JS `public/js/calicatas/reporte-general.js`.
- El reporte general ya tiene filtro opcional de especie. Filtra por la relacion `Calicatas_Nueva.id_variedad -> GEN_VARIEDAD.gen_variedad -> GEN_VARIEDAD.gen_especie -> GEN_ESPECIE.Gen_especie`.
- En reporte general, Excel y PDF se generan en navegador sobre el lote devuelto por `getReporteGeneral`.
- `getReporteGeneral` ya devuelve `nota_sistema_radicular`, `tipo_suelo` y `observaciones`; el tipo de suelo se obtiene con `LEFT JOIN TipoSuelo TS ON CF.id_tiposuelo = TS.id_tiposuelo`.
- El PDF del reporte general se arma en `public/js/calicatas/reporte-general.js` con `pdfMake`; muestra las matrices seleccionadas apiladas verticalmente y agrega la observacion bajo las columnas de cabecera de cada calicata sin crear una columna adicional.
- El Excel del reporte general se arma en `public/js/calicatas/reporte-general.js` y expande `dato.datos` a una fila por medicion, repitiendo los datos de cabecera de la calicata en cada fila.
- Reporte de cantidad: usa `VW_Calicatas_PBI`, temporadas desde 2025-2026, zona `COPIAPO` como `gen_fundo <> 35` y zona `VICUNA` como `gen_fundo = 35`.
- Panel de alertas: usa consultas en `calicatasRepository.getPanelAlertasData` y reglas en `services/calicataAlertasService.js`.
- Panel de alertas: la comparacion anterior usa `calicatasRepository.getCalicataComparisonContext` y no considera calicatas de la misma fecha como revision anterior. La jerarquia es: `EXACTA_HILERA_PLANTA` con mismo metodo, hilera y planta; `REFERENCIAL_CUARTEL_MISMO_METODO` con mismo metodo en el cuartel; `ANTERIOR_CON_METODO_DISTINTO` como advertencia sin comparacion automatica; `SIN_ANTERIOR_VALIDA` sin boton de comparacion. Si hay varias calicatas del mismo cuartel/variedad en la misma fecha, el panel muestra advertencia de mismo levantamiento.
- Panel de alertas: la comparacion muestra `Calicatas_Nueva.observaciones` como "Comentario aplicacion/revision" para la calicata actual, la anterior valida, la anterior con metodo distinto y las calicatas del mismo dia usadas solo como contexto. Si falta comentario, se muestra "Sin comentario registrado". No se interpreta ni clasifica automaticamente el texto libre de tratamientos.

## Estados fenologicos por especie/grupo

### Estado actual confirmado

- Los estados fenologicos iniciales se cargan desde `catalogosCalicatasRepository.getEstadoFenologico`.
- Consulta actual:

```sql
SELECT id_estadofenologico, nom_estadofenologico
FROM estado_fenologico
```

- El formulario de registro recibe `estadoFenologico` desde `showForm` y renderiza todos los estados en `views/form.ejs`.
- Existe endpoint legado `GET /calicatas/getEstadoFenologico`, sin especie ni variedad.
- Existe endpoint nuevo `GET /calicatas/estados-fenologicos`, que acepta `variedad` o `gen_especie`.
- En el alta de calicata no existe selector directo de especie.
- La especie puede inferirse desde la variedad usando `GEN_VARIEDAD.gen_especie`; esta relacion ya se usa en el reporte general.
- El endpoint nuevo obtiene `GEN_VARIEDAD.gen_especie` desde `GEN_VARIEDAD.gen_variedad` cuando recibe `variedad`.
- Si una variedad o especie no tiene grupo configurado, el backend devuelve todos los estados fenologicos como fallback de compatibilidad.

### Regla de negocio futura

Algunas especies deben usar conjuntos distintos de estados fenologicos. No se deben crear estados artificiales como `BrotacionPalto`, `FloracionMandarina` o `CuajaPalto`, porque ensucian datos y reportes.

La solucion futura debe ser relacional mediante grupos fenologicos.

Grupos iniciales:

- `UVA_DE_MESA`
- `FRUTAL_PERSISTENTE`

No usar el termino `VID` por ahora.

Relacion esperada:

```txt
GEN_ESPECIE
  -> grupo_fenologico
  -> grupo_fenologico_estado
  -> estado_fenologico
```

Forma mas completa esperada:

```txt
GEN_ESPECIE
  -> gen_especie_grupo_fenologico
  -> grupo_fenologico
  -> grupo_fenologico_estado
  -> estado_fenologico
```

### Tabla existente importante

La tabla existente es:

```txt
estado_fenologico
```

Campos correctos:

```txt
id_estadofenologico
nom_estadofenologico
```

En SQL se debe usar exactamente `id_estadofenologico`. No usar `id_estado_fenologico`, `idEstadoFenologico` ni `id_estado` para columnas SQL nuevas o joins con `estado_fenologico`.

### Tablas nuevas esperadas para implementacion futura

#### `grupo_fenologico`

```sql
id_grupo_fenologico INT IDENTITY(1,1) PRIMARY KEY,
nombre_grupo VARCHAR(100) NOT NULL,
descripcion VARCHAR(255) NULL,
estado BIT NOT NULL DEFAULT 1
```

#### `gen_especie_grupo_fenologico`

```sql
id INT IDENTITY(1,1) PRIMARY KEY,
gen_especie INT NOT NULL,
id_grupo_fenologico INT NOT NULL,
estado BIT NOT NULL DEFAULT 1
```

#### `grupo_fenologico_estado`

```sql
id INT IDENTITY(1,1) PRIMARY KEY,
id_grupo_fenologico INT NOT NULL,
id_estadofenologico INT NOT NULL,
orden INT NULL,
estado BIT NOT NULL DEFAULT 1
```

`orden` debe quedar creado, pero puede quedar `NULL` por ahora. El orden se llenara mas adelante. Si se consulta con `orden`, ordenar primero por `orden` cuando tenga valor y luego por `nom_estadofenologico`.

### Datos iniciales esperados

Grupo `UVA_DE_MESA`:

- Receso
- Yema Algodonosa
- Puntas Verdes
- Brotacion
- Floracion
- Cuaja
- Pinta
- Cosecha
- Post Cosecha
- Caliptra Cuarteada
- Crecimiento de baya
- Formacion
- Pre flor
- Pre cosecha

Grupo `FRUTAL_PERSISTENTE`:

- Brotacion
- Floracion
- Cuaja
- Crecimiento de fruto
- Maduracion
- Cosecha
- Receso

Asignaciones iniciales esperadas:

- `UVA DE MESA` -> `UVA_DE_MESA`.
- `PALTOS` -> `FRUTAL_PERSISTENTE`.
- `MANDARINA` -> `FRUTAL_PERSISTENTE`.

## Reglas de implementacion segura

- No implementar estados fenologicos por especie duplicando nombres de estados por cultivo.
- Detectar especie desde la variedad cuando el flujo no tenga selector directo de especie.
- En registro, al seleccionar especie o variedad, cargar solo estados permitidos para esa especie/grupo.
- Si una especie no tiene grupo configurado, el sistema no debe fallar; debe existir fallback controlado.
- En edicion, si una calicata antigua tiene un estado guardado que ya no pertenece al grupo actual, no eliminarlo ni reemplazarlo silenciosamente.
- En edicion, mostrar el estado guardado de forma segura si se incorpora el campo al formulario.
- En reportes, si hay filtro de especie, los estados fenologicos deben respetar la especie.
- En reportes, si no hay especie seleccionada, mostrar todos los estados activos.
- No romper PDF ni Excel existentes.
- No tocar login ni permisos al implementar esta mejora.
- Evitar refactorizaciones grandes junto con el cambio de estados fenologicos.
- Mantener compatibilidad con `Calicatas_Nueva.id_estadofenologico`.
- Cualquier SQL de migracion debe ser revisable e idempotente cuando sea posible.

## Comandos utiles

- `git status`
- `git status --short`
- `rg --files`
- `rg -n "estado_fenologico|id_estadofenologico|GEN_ESPECIE|gen_especie|GEN_VARIEDAD|gen_variedad"`
- `npm start`
- `npm run dev`
- `npm test` existe, pero actualmente ejecuta `echo "Error: no test specified" && exit 1`.
- `node --check app.js`
- `node --check routes/calicata.js`
- `node --check controllers/calicatasController.js`
- `node --check controllers/calicatasReportesController.js`
- `node --check repositories/catalogosCalicatasRepository.js`
- `node --check repositories/calicatasRepository.js`
- `node --check public/js/calicatas/form-registro.js`

## Pruebas recomendadas

Antes de implementar cambios de estados fenologicos:

- Verificar sintaxis con `node --check` en archivos modificados.
- Probar carga de `GET /calicatas/form`.
- Probar flujo de selects dependientes: fundo, campo, variedad, cuartel.
- Probar que el selector de estado fenologico responde correctamente al cambiar variedad.
- Probar insercion de calicata con y sin SFR.
- Probar `GET /calicatas/reporteGeneral` con y sin filtro de especie.
- Probar exportaciones de reporte general en navegador.
- Probar PDF individual `GET /calicatas/downloadPDF/:idCalicata`.
- Probar reporte de cantidad en Copiapo y Vicuna.
- Probar caso fallback: especie sin grupo configurado.
- Probar caso historico: calicata con estado guardado fuera del grupo actual.

## Pendientes conocidos

- Ejecutar en SQL Server `sql/migrations/001_estados_fenologicos_por_grupo.sql` antes de validar el filtrado real por grupos.
- Confirmar en datos reales que los nombres de estados existentes coinciden con los nombres esperados, especialmente variantes con y sin tilde de Brotacion, Floracion y Maduracion. Supuesto pendiente de confirmar.
- Confirmar en datos reales que `GEN_ESPECIE.Nombre` contiene exactamente `UVA DE MESA`, `PALTOS` y `MANDARINA` para poblar las relaciones iniciales.
- Revisar si el modulo SFR debe usar el mismo endpoint filtrado o mantener todos los estados segun su flujo.
- Revisar impacto en plagas, porque tambien consulta `estado_fenologico`, aunque no forma parte directa de esta tarea.
- Revisar si `views/formmonitoreo.ejs` esta activo o es legado antes de tocarlo.
- Definir si mas adelante `estado_fenologico` tendra columna `estado`; el codigo actual no tiene confirmada esa columna y no la filtra.

## Mantenimiento obligatorio de este archivo

Al final de cada tarea o sesion, Codex debe revisar si aprendio algo nuevo sobre:

- estructura del proyecto
- nombres reales de archivos
- rutas
- controladores
- repositorios
- vistas
- tablas SQL
- columnas reales
- reglas de negocio
- decisiones tecnicas
- errores corregidos
- convenciones de implementacion
- comandos de prueba
- limitaciones o supuestos

Si aprendio algo nuevo y confirmado por el codigo, debe actualizar `AGENTS.md`.

Reglas para actualizar `AGENTS.md`:

- No agregar informacion inventada.
- No agregar supuestos como hechos.
- Si algo es supuesto, marcarlo como `Supuesto pendiente de confirmar`.
- No borrar contexto anterior salvo que este claramente obsoleto.
- Si una regla cambia, dejar la nueva regla clara.
- Mantener el archivo ordenado y util.
- No convertir `AGENTS.md` en un historial largo de conversacion.
- Agregar solo informacion que ayude a futuras tareas.
- Al final de la respuesta, indicar si `AGENTS.md` fue actualizado o si no hubo nada nuevo que agregar.
