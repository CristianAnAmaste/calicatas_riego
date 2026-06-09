# Arquitectura Técnica del Proyecto `calicatas_riego`

## 1. Descripción general del sistema

`calicatas_riego` es una aplicación web interna orientada al registro y consulta de información agrícola asociada a:

- calicatas de riego y suelo
- mediciones por profundidad y lado de planta
- registros SFR
- monitoreo de plagas
- reportes operativos y exportación a PDF/Excel

El sistema está construido como una aplicación monolítica de servidor renderizado con Express y EJS, conectada directamente a SQL Server. Su enfoque principal es operativo: capturar datos de terreno, consultarlos, administrarlos y generar salidas imprimibles o exportables.

En términos funcionales, el sistema combina al menos cuatro áreas principales:

- autenticación y navegación por roles
- módulo de calicatas
- módulo de monitoreo de plagas
- reportes y salidas documentales

## 2. Stack tecnológico

### Backend

- Node.js
- Express 4
- EJS como motor de vistas
- `mssql` para acceso a SQL Server
- `express-session` para sesión
- `passport` + `passport-local` para autenticación
- `multer` para carga de archivos
- `pdfkit` para generación de PDF en backend
- `exceljs` para exportaciones Excel
- `sharp` para optimización de imágenes en monitoreo

### Frontend renderizado por servidor

- EJS
- HTML
- CSS propio en `public/css/styles.css`
- Bootstrap vía CDN
- JavaScript embebido en las vistas para comportamiento dinámico de formularios y filtros

### Base de datos

- SQL Server
- conexión persistente mediante `ConnectionPool` de `mssql`

## 3. Arquitectura actual del proyecto

### Patrón general detectado

La base del proyecto sigue una arquitectura **MVC server-side rendered**:

- **Routes**: reciben la solicitud HTTP y definen el endpoint
- **Controllers**: concentran parte de la orquestación de vistas y formularios
- **Models**: ejecutan consultas SQL directamente
- **Views**: renderizan HTML con EJS

Sin embargo, la implementación real es **híbrida** y no completamente estricta:

- parte de la lógica de aplicación está en controladores
- otra parte está directamente en archivos de rutas, especialmente en `routes/calicata.js` y `routes/plagas.js`
- el servicio `services/calicataAlertasService.js` introduce una separación más limpia para reglas de negocio del panel de alertas

### Estilo arquitectónico real

El sistema funciona como un **monolito Express acoplado a SQL Server**, con estas características:

- renderizado en servidor
- consultas SQL escritas manualmente
- ausencia de ORM
- lógica funcional distribuida entre rutas, controladores, modelos y scripts embebidos en vistas

### Flujo general

Un flujo típico del sistema es:

1. el usuario accede a una ruta
2. la ruta aplica middleware de autenticación/autorización
3. la ruta delega al controlador o ejecuta lógica directamente
4. el modelo consulta SQL Server
5. el resultado vuelve a controlador/ruta
6. se renderiza una vista EJS o se responde JSON/PDF/Excel

## 4. Estructura de carpetas y responsabilidades

```text
calicatas_riego/
├── app.js
├── db.js
├── config/
│   └── passportConfig.js
├── controllers/
│   ├── calicatasController.js
│   └── sfrController.js
├── models/
│   ├── calicatasModels.js
│   ├── sfrModels.js
│   └── userModel.js
├── routes/
│   ├── auth.js
│   ├── calicata.js
│   ├── dashboard.js
│   ├── plagas.js
│   └── sfr.js
├── services/
│   └── calicataAlertasService.js
├── views/
│   ├── calicatas/
│   ├── dashboardmenu/
│   ├── partials/
│   ├── plagas/
│   └── *.ejs
└── public/
    ├── css/
    └── images/
```

### Responsabilidad por carpeta

#### `app.js`

Punto de entrada de la aplicación. Configura:

- Express
- sesiones
- Passport
- rutas principales
- archivos estáticos
- puerto de escucha

#### `db.js`

Centraliza la conexión a SQL Server mediante un `ConnectionPool`. Expone:

- `sql`
- `poolPromise`

Es el punto común usado por modelos, rutas y controladores para ejecutar consultas.

#### `config/`

- `passportConfig.js`: define la estrategia local de autenticación con Passport

#### `controllers/`

- `calicatasController.js`: concentra la parte más estructurada del módulo de calicatas y del panel de alertas
- `sfrController.js`: orquesta el guardado y carga de combos del módulo SFR

#### `models/`

Contienen acceso directo a datos SQL:

- `calicatasModels.js`: catálogo, inserción, consulta de calicatas, detalle y panel de alertas
- `sfrModels.js`: persistencia de SFR
- `userModel.js`: autenticación y carga de usuario

#### `routes/`

Definen endpoints HTTP y, en varios casos, también contienen lógica de negocio, acceso a base de datos y generación documental:

- `auth.js`: login, logout, menús y middlewares de autorización
- `calicata.js`: historial, detalle, PDF por calicata, reporte general, administración y rutas auxiliares
- `plagas.js`: módulo de monitoreo de plagas, exportación, historial y APIs
- `sfr.js`: registro SFR
- `dashboard.js`: rutas visuales de dashboards

#### `services/`

- `calicataAlertasService.js`: encapsula la lógica del panel de alertas, especialmente:
  - umbral de conductividad
  - nota radicular
  - agrupación por calicata
  - ordenamiento
  - matriz de conductividad

Es una de las piezas con mejor separación de responsabilidades del proyecto.

#### `views/`

Vistas EJS del sistema:

- formularios y flujos de calicatas
- menús por rol
- reporte general
- panel de alertas
- vistas del módulo plagas
- dashboards

#### `public/`

Activos estáticos:

- `styles.css`
- imágenes institucionales
- algunos archivos HTML/CSS auxiliares

## 5. Flujo general de funcionamiento

### Inicio de aplicación

`app.js`:

- configura `view engine` como EJS
- activa `body-parser`
- configura `express-session`
- inicializa Passport
- registra logging de sesión/usuario por request
- monta rutas públicas y protegidas
- sirve archivos estáticos
- inicia el servidor en el puerto `4000`

### Flujo de autenticación

1. el usuario entra a `/login`
2. envía `usuario` y `contrasena`
3. Passport usa `LocalStrategy`
4. `userModel.getUserByUsername()` consulta la tabla `Usuarios`
5. si autentica, Passport serializa `user.id`
6. la sesión guarda además un objeto normalizado en `req.session.usuario`
7. el usuario es redirigido según rol:
   - `produccion` -> `/dashboard`
   - admin -> `/menu`
   - solo monitoreo -> `/plagas/monitoreos`
   - resto -> `/calicatas/menu`

### Flujo de calicatas

1. `/form` carga catálogos base desde `calicatasController.showForm`
2. la vista `views/form.ejs` usa fetch para poblar combos dependientes:
   - fundo -> campo
   - campo -> variedad
   - fundo + campo + variedad -> cuartel
3. el formulario se envía a `/calicatas/insertCalicata`
4. `calicatasController.insertCalicata` valida contexto, resuelve `gen_cuartel` real y guarda cabecera en `Calicatas_Nueva`
5. si corresponde, inserta también datos SFR en `DatosSFR`
6. redirige al formulario de detalle `/calicatas/datos/:id_calicata`
7. luego se insertan los 12 puntos del detalle en `DatosCalicata`

### Flujo del panel de alertas

1. `/calicatas/panel-alertas`
2. el controlador obtiene filtros y opciones de combos
3. si `buscar=1`, consulta datos base desde `getPanelAlertasData`
4. `calicataAlertasService.buildAlertPanel()`:
   - agrupa por calicata
   - evalúa 12 puntos de conductividad
   - evalúa nota radicular
   - filtra solo calicatas con alertas visibles
   - ordena resultados
5. el controlador pagina resultados de 5 en 5
6. la vista `panel_alertas.ejs` renderiza filtros, tarjetas, paginación y exportación PDF

### Flujo de monitoreo de plagas

El módulo está implementado principalmente dentro de `routes/plagas.js` y tiene un flujo más procedural:

1. carga de formulario
2. fetch de combos dependientes
3. inserción de cabecera de monitoreo
4. resolución dinámica de cuartel, SDP y CSG
5. almacenamiento de imágenes en `MONI_IMAGENES`
6. persistencia de detalle en `moni_detallemonitoreo`
7. consultas de historial, exportación y administración

## 6. Base de datos y modelo de datos

## Conexión

La conexión actual está en `db.js` y usa `mssql` con `ConnectionPool`.

Características observadas:

- base: `SistemaRiego`
- servidor: `localhost`
- usuario SQL: `sa`
- `trustServerCertificate: true`
- `encrypt: false`

La conexión está centralizada correctamente, pero la configuración está fija en código.

### Tablas y entidades detectadas

#### Calicatas

- `Calicatas_Nueva`
- `DatosCalicata`
- `Profundidad`
- `LadoPlanta`
- `TipoSuelo`
- `vigor_planta`
- `estado_fenologico`
- `metodo`

#### Estructura territorial/agronómica

- `GEN_FUNDO`
- `GEN_CAMPO`
- `GEN_CUARTEL`
- `GEN_VARIEDAD`
- `GEN_VARIEDAD_CAMPO`

#### Usuarios y seguridad

- `Usuarios`

#### SFR

- `DatosSFR`

#### Monitoreo de plagas

- `moni_cabeceramonitoreo`
- `moni_detallemonitoreo`
- `MONI_IMAGENES`
- `MONI_SDPPRUEBA2`
- `MONI_CUARTELSDPMONI2`
- `MONI_ESTADOCHANCHITO`
- `MONI_ESTADOPOSICION`
- `moni_monitoreadores`

#### Configuración institucional

- `ParametrosSistema`

### Relaciones funcionales relevantes

- una calicata pertenece a un fundo, campo, cuartel y variedad
- una calicata tiene múltiples filas en `DatosCalicata`
- los catálogos de profundidad y lado permiten construir matrices 4x3
- el monitoreo de plagas usa cabecera + detalle + imágenes
- el módulo SFR puede registrarse en paralelo a la calicata

### Consideraciones del modelo actual

- la lógica de negocio depende fuertemente de nombres y estructura física de tablas
- hay consultas SQL embebidas en muchas capas
- el sistema no usa capa de repositorio ni abstracción de acceso a datos
- la consistencia depende de que las consultas manuales se mantengan alineadas con la base

## 7. Módulos o funcionalidades principales

### 7.1 Autenticación y menús por rol

Archivos principales:

- `routes/auth.js`
- `config/passportConfig.js`
- `models/userModel.js`
- `views/login.ejs`
- `views/menu_seleccion.ejs`
- `views/calicatas/menu_calicatas.ejs`

Responsabilidades:

- login local
- sesión con Passport
- autorización básica por roles
- redirección a menús según permisos

### 7.2 Calicatas

Archivos principales:

- `controllers/calicatasController.js`
- `models/calicatasModels.js`
- `routes/calicata.js`
- vistas `form.ejs`, `datoscalicata_form.ejs`, `ver_calicata.ejs`, `editar_calicata.ejs`, `registro_calicatas.ejs`

Responsabilidades:

- registrar cabecera de calicata
- registrar detalle por profundidad/lado
- consultar historial
- ver y editar calicatas
- administración básica por ID
- generar PDF por calicata individual

### 7.3 Panel de alertas

Archivos principales:

- `controllers/calicatasController.js`
- `models/calicatasModels.js`
- `services/calicataAlertasService.js`
- `views/panel_alertas.ejs`
- `views/partials/panel_alertas_cards.ejs`

Responsabilidades:

- filtrar calicatas por fundo/campo/variedad/fecha
- recalcular opciones de filtros cruzados
- identificar alertas de conductividad y nota radicular
- paginar resultados
- exportar PDF del panel

Este módulo es una de las zonas más ordenadas del proyecto porque introduce una capa de servicio explícita.

### 7.4 Reporte general de calicatas

Archivos principales:

- `routes/calicata.js`
- `views/reporte_general.ejs`

Responsabilidades:

- consulta paginada de calicatas
- filtros cruzados para combos
- exportación a Excel del lote actual
- exportación a PDF del lote actual vía `pdfmake` en frontend

Observación:

El reporte general combina backend JSON con lógica de render y exportación en el navegador.

### 7.5 SFR

Archivos principales:

- `controllers/sfrController.js`
- `models/sfrModels.js`
- `routes/sfr.js`
- `views/registro_sfr.ejs`

Responsabilidades:

- registrar valores SFR
- reutilizar catálogos de fundo/campo/variedad/cuartel

### 7.6 Monitoreo de plagas

Archivos principales:

- `routes/plagas.js`
- `views/plagas/*`
- apoyo parcial en `models/calicatasModels.js`

Responsabilidades:

- formulario de monitoreo
- carga y optimización de imágenes
- persistencia de cabecera y detalle
- historial
- exportaciones
- administración

Es el módulo más grande y más cargado dentro de un solo archivo de rutas.

### 7.7 Dashboards y BI

Archivos principales:

- `routes/dashboard.js`
- `views/dashboardmenu/*`
- `views/graficobi.ejs`

Responsabilidades:

- navegación a dashboards
- accesos a visualizaciones o páginas embebidas

## 8. Seguridad, autenticación y validaciones

### Autenticación

Existe autenticación con Passport Local, pero con una limitación importante:

- en `config/passportConfig.js` la contraseña se compara en texto plano
- `bcrypt` está instalado, pero no se está usando activamente en la estrategia local

Esto implica que el mecanismo actual no aprovecha hashing de contraseñas en autenticación.

### Sesiones

Se usa `express-session` con persistencia en memoria del proceso de Node.

Implicancias:

- adecuado para entorno simple o interno
- frágil para reinicios de proceso
- no escalable horizontalmente

### Middlewares de autorización

En `routes/auth.js` existen:

- `ensureAuthenticated`
- `ensureAdmin`
- `ensureMonitoreo`

La autorización está basada en flags del usuario:

- `es_admin`
- `es_monitoreo`

### Validaciones observadas

Las validaciones existen pero son heterogéneas:

- algunas se hacen en rutas/controladores
- otras dependen del frontend
- otras se apoyan en restricciones del formulario HTML

No se observa una capa centralizada de validación.

### Riesgos de seguridad observables

- secreto de sesión hardcodeado: `mySecret`
- credenciales SQL hardcodeadas en `db.js`
- logging de sesión y usuario en cada request desde `app.js`
- uso de rutas grandes con mezcla de responsabilidades, lo que dificulta auditar seguridad

## 9. Vistas e interfaz

### Organización de vistas

Las vistas están divididas por áreas:

- raíz de `views/`: calicatas, login, reportes, formularios base
- `views/calicatas/`: menú de usuarios de calicatas
- `views/plagas/`: módulo de monitoreo
- `views/dashboardmenu/`: dashboards
- `views/partials/`: parcial reutilizable del panel de alertas

### Patrón de interacción frontend-backend

El frontend es mayormente SSR, pero usa JavaScript embebido para:

- cargar combos dependientes
- consumir endpoints JSON
- poblar tablas
- exportar datos desde navegador

No hay framework SPA.

### Componentes reutilizables

Reutilización detectada:

- parcial `views/partials/panel_alertas_cards.ejs`
- CSS global en `public/css/styles.css`

La reutilización existe, pero la mayoría de las vistas siguen siendo pantallas completas con scripts inline propios.

### Dependencia de CDNs

Varias vistas cargan recursos desde CDN:

- Bootstrap
- Bootstrap Icons
- jQuery
- `xlsx`
- `pdfmake`

## 10. Observaciones técnicas

### Fortalezas

- la aplicación ya tiene una estructura base entendible para un monolito MVC
- existe conexión centralizada a base de datos
- el dominio agrícola está bien representado en catálogos y relaciones
- el módulo de alertas introdujo una capa de servicio con reglas explícitas
- el sistema ofrece valor operativo real: captura, consulta, PDF y Excel
- hay rutas protegidas y navegación diferenciada por roles

### Debilidades

- la separación de responsabilidades es irregular
- hay lógica de negocio importante dentro de archivos de rutas
- `routes/plagas.js` y `routes/calicata.js` concentran demasiadas responsabilidades
- existen duplicidades e inconsistencias en nombres y endpoints
- parte del frontend depende de scripts embebidos y fetch manual

### Inconsistencias detectadas en el código

- `package.json` declara `"main": "index.js"`, pero el arranque real usa `app.js`
- `app.js` monta `dashboardRoutes` en `/`, mientras `routes/auth.js` también define `/dashboard`
- `app.js` tiene un mount typo: `'/dashborad'`
- `models/calicatasModels.js` declara `getCalicataById` dos veces; la segunda definición pisa la anterior
- `routes/calicata.js` define rutas duplicadas o muy cercanas para `getCampos` y `getVariedades`
- hay lógica de reporte y PDF tanto en backend como en frontend, según el módulo

### Deuda técnica

- consultas SQL muy distribuidas
- poca centralización de reglas
- ausencia de validación estructurada
- configuración sensible en código fuente
- uso de sesión en memoria
- mezcla de estilo antiguo y reciente dentro del mismo proyecto

## 11. Recomendaciones de evolución

### Corto plazo

- mover secretos de sesión y credenciales SQL a variables de entorno
- eliminar logs sensibles de sesión/usuario en producción
- corregir autenticación para usar hashing real con `bcrypt`
- documentar tablas críticas y dependencias SQL del sistema
- unificar rutas duplicadas o ambiguas

### Mediano plazo

- dividir `routes/plagas.js` en router + controller + service
- reducir la lógica SQL dentro de rutas
- consolidar consultas repetidas en modelos o servicios
- introducir una capa de validación de entrada
- unificar criterios de exportación PDF/Excel

### Evolución de arquitectura

- mantener MVC, pero con servicios más explícitos por módulo
- separar mejor:
  - acceso a datos
  - reglas de negocio
  - generación documental
  - composición de vistas

Una evolución razonable sería:

- `routes/` muy delgadas
- `controllers/` solo orquestación HTTP
- `services/` para reglas y composición
- `models/` solo acceso SQL

### Documentación adicional sugerida

- diagrama de flujos por módulo
- inventario de tablas usadas por cada funcionalidad
- matriz de permisos por rol
- guía de despliegue y configuración segura
- catálogo de endpoints JSON y páginas renderizadas

## 12. Resumen final

El proyecto implementa una aplicación monolítica interna basada en Express, EJS y SQL Server, con una arquitectura MVC parcial y varias extensiones pragmáticas propias de un sistema en evolución.

Su fortaleza principal es que resuelve procesos reales del negocio agrícola y ya contiene módulos funcionales relevantes:

- autenticación y menús por rol
- calicatas
- monitoreo de plagas
- SFR
- panel de alertas
- exportaciones PDF/Excel

Desde el punto de vista técnico, la base es utilizable y mantenible, pero presenta señales claras de crecimiento orgánico:

- lógica repartida entre varias capas
- archivos de rutas demasiado grandes
- duplicidades
- configuraciones sensibles hardcodeadas
- validación y seguridad mejorables

El módulo de alertas muestra una dirección más saludable al incorporar un servicio dedicado y una lógica más explícita. Esa misma estrategia de separación puede servir como guía para futuras mejoras del resto del sistema.

---

## Anexo: mapa resumido de responsabilidades reales

### `app.js`

- bootstrap de Express
- sesiones
- Passport
- montaje de rutas

### `routes/auth.js`

- login/logout
- middlewares de permisos
- menús por rol

### `controllers/calicatasController.js`

- formulario de calicatas
- inserción cabecera/detalle
- panel de alertas
- exportación PDF del panel

### `routes/calicata.js`

- historial y consulta de calicatas
- detalle y edición
- PDF individual de calicata
- reporte general
- administración

### `models/calicatasModels.js`

- catálogos agrícolas
- inserción de calicatas
- inserción de detalle
- consultas base del panel de alertas

### `services/calicataAlertasService.js`

- reglas de negocio de alertas
- matriz de conductividad
- ordenamiento del panel

### `routes/plagas.js`

- módulo completo de monitoreo de plagas
- imágenes
- historial
- exportaciones
- administración

## Anexo B: mapa de rutas

Este mapa resume las rutas detectadas en el código actual. Se listan por módulo y propósito. Cuando una ruta está protegida por middleware, se indica de forma resumida.

### 1. Autenticación y navegación

Archivo principal: `routes/auth.js`

#### Públicas

- `GET /login`
- `POST /login`
- `GET /logout`

#### Protegidas

- `GET /menu`
  - acceso autenticado
  - redirección por rol o render de `menu_seleccion`
- `GET /calicatas/menu`
  - acceso autenticado
  - render del menú de calicatas
- `GET /dashboard`
  - acceso autenticado
  - restringida en la práctica al usuario `produccion`
- `GET /graficobi`
  - acceso autenticado

### 2. Módulo de calicatas

Archivo principal: `routes/calicata.js`

#### Formulario y catálogos

- `GET /calicatas/form`
- `GET /calicatas/getFundos`
- `GET /calicatas/getCampos/:idFundo`
- `GET /calicatas/getCampos/:gen_fundo`
- `GET /calicatas/getVariedades/:idCampo`
- `GET /calicatas/getVariedades/:gen_campo`
- `GET /calicatas/getCuarteles/:fundo/:campo/:variedad`
- `GET /calicatas/getVigor`
- `GET /calicatas/getEstadoFenologico`
- `GET /calicatas/getMetodos`

Observación:

- existen rutas conceptualmente duplicadas para `getCampos` y `getVariedades`
- el archivo mezcla endpoints JSON, vistas, reportes y administración

#### Registro e inserción

- `POST /calicatas/insertCalicata`
- `POST /calicatas/insertDatosCalicata`
- `GET /calicatas/confirmacion/:id_calicata`
- `GET /calicatas/datos/:id_calicata`

#### Historial y consulta

- `GET /calicatas/registro_calicata`
- `GET /calicatas/getCalicatas/:idFundo/:idCampo/:idVariedad`
- `GET /calicatas/getDetalles/:idCalicata`
- `GET /calicatas/ver/:id_calicata`
- `GET /calicatas/buscar-calicata`
- `POST /calicatas/buscar-calicata`
- `GET /calicatas/buscar/:id_calicata`

#### Edición y administración

- `GET /calicatas/control`
- `POST /calicatas/control/buscar`
- `GET /calicatas/control/editar/:id_calicata`
- `POST /calicatas/control/eliminar/:id_calicata`
- `POST /calicatas/actualizar/:id_calicata`

#### Reportes y exportación

- `GET /calicatas/downloadPDF/:idCalicata`
- `GET /calicatas/reporteGeneral`
- `GET /calicatas/getOpcionesReporteGeneral`
- `GET /calicatas/getReporteGeneral`

#### Panel de alertas

- `GET /calicatas/panel-alertas`
- `GET /calicatas/panel-alertas/opciones`
- `GET /calicatas/panel-alertas/pdf`

### 3. Módulo SFR

Archivo principal: `routes/sfr.js`

- `GET /registroSFR`
- `GET /getCampos/:idFundo`
- `GET /getVariedades/:idCampo`
- `GET /getCuarteles/:idFundo/:idCampo/:idVariedad`
- `POST /guardarSFR`
- `GET /sfr_insertado`

Observación:

- este módulo reutiliza catálogos del dominio de calicatas
- varias de sus rutas cuelgan de la raíz `/` y no de un prefijo funcional como `/sfr`

### 4. Módulo de monitoreo de plagas

Archivo principal: `routes/plagas.js`

#### Navegación y catálogos

- `GET /plagas/monitoreos`
- `GET /plagas/logoBase64`
- `GET /plagas/registro`
- `GET /plagas/getCampos/:gen_fundo`
- `GET /plagas/getVariedades/:gen_campo`
- `GET /plagas/getCuarteles/:gen_fundo/:gen_campo/:gen_variedad`
- `GET /plagas/getMonitoreadores`

#### Registro de monitoreo

- `POST /plagas/insert`
- `POST /plagas/insert-detalle-form`
- `GET /plagas/monitoreolisto`

#### Consulta, historial y detalle

- `GET /plagas/historial`
- `GET /plagas/detalle/:id`
- `GET /plagas/ver/:id_monitoreo`
- `GET /plagas/datosmonitoreo`
- `GET /plagas/api/monitoreos`
- `GET /plagas/buscar`
- `POST /plagas/buscar`

#### Archivos y exportación

- `GET /plagas/imagen/:id/:n`
- `GET /plagas/downloadPDFMonitoreo/:id`
- `GET /plagas/exportExcel`

#### Administración

- `GET /plagas/admin`
- `POST /plagas/admin/buscar`
- `POST /plagas/admin/eliminar/:id`
- `POST /plagas/admin/actualizar/:id`

### 5. Dashboard

Archivo principal: `routes/dashboard.js`

- `GET /dashboard`
- `GET /graficocalidad`
- `GET /graficofrigorifico`
- `GET /graficoriego`

Observación:

- existe solapamiento con `/dashboard` definido también en `routes/auth.js`

## Anexo C: mapa de tablas SQL usadas por módulo

Este anexo resume las tablas detectadas directamente en consultas SQL del código. El foco es mostrar dependencia funcional por módulo, no un diagrama entidad-relación exhaustivo.

### 1. Autenticación y autorización

Archivos principales:

- `config/passportConfig.js`
- `models/userModel.js`
- `routes/auth.js`

#### Tablas usadas

- `Usuarios`

#### Uso detectado

- validación de usuario por nombre
- recuperación por ID para sesión
- lectura de flags `es_admin` y `es_monitoreo`

### 2. Catálogos transversales agrícolas

Archivo principal:

- `models/calicatasModels.js`

#### Tablas usadas

- `GEN_FUNDO`
- `GEN_CAMPO`
- `GEN_CUARTEL`
- `GEN_VARIEDAD`
- `GEN_VARIEDAD_CAMPO`
- `TipoSuelo`
- `vigor_planta`
- `estado_fenologico`
- `metodo`
- `ParametrosSistema`
- `LadoPlanta`
- `Profundidad`

#### Uso detectado

- combos dependientes
- catálogos de formulario
- logo institucional
- nombres descriptivos para render de vistas

### 3. Módulo de calicatas

Archivos principales:

- `controllers/calicatasController.js`
- `models/calicatasModels.js`
- `routes/calicata.js`

#### Tablas usadas

- `Calicatas_Nueva`
- `DatosCalicata`
- `GEN_FUNDO`
- `GEN_CAMPO`
- `GEN_CUARTEL`
- `GEN_VARIEDAD`
- `TipoSuelo`
- `vigor_planta`
- `estado_fenologico`
- `metodo`
- `LadoPlanta`
- `Profundidad`

#### Uso detectado

- inserción de cabecera de calicata
- inserción de detalle 4x3
- historial filtrado
- visualización de detalle
- edición y eliminación
- PDF individual de calicata
- reporte general

### 4. Panel de alertas de calicatas

Archivos principales:

- `controllers/calicatasController.js`
- `models/calicatasModels.js`
- `services/calicataAlertasService.js`

#### Tablas usadas

- `Calicatas_Nueva`
- `DatosCalicata`
- `GEN_FUNDO`
- `GEN_CAMPO`
- `GEN_VARIEDAD`
- `GEN_CUARTEL`
- `Profundidad`
- `LadoPlanta`

#### Uso detectado

- consulta filtrada de calicatas
- reconstrucción del detalle de conductividad
- cálculo de alertas visibles
- recálculo de opciones de filtros
- exportación PDF del panel

#### Nota

`services/calicataAlertasService.js` no consulta SQL directamente; consume filas ya obtenidas desde el modelo.

### 5. Reporte general de calicatas

Archivo principal:

- `routes/calicata.js`

#### Tablas usadas

- `Calicatas_Nueva`
- `DatosCalicata`
- `GEN_FUNDO`
- `GEN_CAMPO`
- `GEN_VARIEDAD`
- `GEN_CUARTEL`
- `TipoSuelo`
- `vigor_planta`
- `estado_fenologico`
- `metodo`
- `LadoPlanta`
- `Profundidad`
- `ParametrosSistema`

#### Uso detectado

- filtros cruzados
- consulta paginada
- serialización JSON del detalle
- exportación PDF y Excel desde frontend
- carga de logo institucional

### 6. Módulo SFR

Archivos principales:

- `controllers/sfrController.js`
- `models/sfrModels.js`
- `routes/sfr.js`

#### Tablas usadas

- `DatosSFR`
- `GEN_CUARTEL`

#### Tablas reutilizadas vía `calicatasModels`

- `GEN_FUNDO`
- `GEN_CAMPO`
- `GEN_VARIEDAD`
- `GEN_VARIEDAD_CAMPO`
- `estado_fenologico`

#### Uso detectado

- inserción de medición SFR
- resolución de cuartel
- carga de combos dependientes del dominio agrícola

### 7. Módulo de monitoreo de plagas

Archivo principal:

- `routes/plagas.js`

#### Tablas usadas

- `moni_cabeceramonitoreo`
- `moni_detallemonitoreo`
- `MONI_IMAGENES`
- `MONI_SDPPRUEBA2`
- `MONI_CUARTELSDPMONI2`
- `MONI_ESTADOCHANCHITO`
- `MONI_ESTADOPOSICION`
- `moni_monitoreadores`
- `GEN_FUNDO`
- `GEN_CAMPO`
- `GEN_VARIEDAD`
- `GEN_CUARTEL`
- `estado_fenologico`
- `sys.columns`

#### Uso detectado

- registro de cabecera de monitoreo
- registro de detalle por estado/posición
- almacenamiento y lectura de imágenes
- resolución dinámica de columnas y compatibilidad con esquema
- historial y reportes
- PDF y Excel
- administración de monitoreos

#### Nota

El uso de `sys.columns` indica que este módulo adapta consultas según columnas efectivamente existentes en ciertas tablas, lo que sugiere compatibilidad con esquemas variables o evolución de base de datos.

### 8. Dashboards y BI

Archivos principales:

- `routes/dashboard.js`
- `views/graficobi.ejs`

#### Tablas usadas directamente en código

- no se detectaron consultas SQL directas en este módulo
- se debe realizar una busqueda en las tablas GEN, estas deben venir desde el 39, o buscar la manera de actualizar las tablas del 250, con las tablas del 39

#### Observación

- la integración parece resolverse principalmente a nivel de vistas, enlaces o visualizaciones externas, no como consultas backend específicas dentro de este repositorio
