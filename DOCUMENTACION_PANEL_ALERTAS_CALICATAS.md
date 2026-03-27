# Documentacion Panel de Alertas de Calicatas

## Objetivo del modulo

El panel de alertas de calicatas permite detectar y revisar rapidamente calicatas que presentan condiciones anormales, compararlas contra la calicata anterior mas cercana del mismo contexto productivo y exportar esa informacion en PDF.

El objetivo operativo del modulo es:

- mostrar solo calicatas que realmente tengan alerta
- priorizar la revision de las mas recientes
- permitir comparar la calicata actual contra una referencia historica inmediata
- evitar navegar a otras vistas para analizar la comparacion
- entregar un PDF especifico del panel con comparacion detallada

---

## Alcance actual del sistema

Actualmente el sistema de alertas cubre estas capacidades:

- filtro por `fundo`
- filtro por `campo`
- filtro por `variedad`
- filtro por rango de fechas
- filtro por tipo de alerta:
  - `conductividad`
  - `nota_radicular`
  - ambas
- visualizacion de tarjetas de alerta
- comparacion expandible dentro de la misma tarjeta
- exportacion PDF masiva del panel
- exportacion PDF individual del panel con comparacion detallada

No forma parte de este modulo:

- seguimiento formal de tratamientos
- apertura o cierre de ciclos de seguimiento
- comparacion contra multiples calicatas historicas
- trazabilidad formal completa por estados

---

## Archivos principales involucrados

### Rutas

- `routes/calicata.js`

Rutas relevantes:

- `GET /calicatas/panel-alertas`
- `GET /calicatas/panel-alertas/opciones`
- `GET /calicatas/panel-alertas/pdf`
- `GET /calicatas/panel-alertas/pdf/:id_calicata`

### Controller

- `controllers/calicatasController.js`

Funciones relevantes:

- `showPanelAlertas`
- `getPanelAlertasFilterOptions`
- `exportPanelAlertasPdf`
- `exportPanelAlertaComparacionPdf`
- `getPanelAlertasResult`
- `enrichAlertasWithComparison`
- `getPanelAlertaById`

### Service

- `services/calicataAlertasService.js`

Funciones relevantes:

- `buildAlertPanel`
- `buildClosestPreviousComparison`
- `buildConductividadMatrix`
- `buildPointComparisonRows`

Constantes relevantes:

- `DELTA_CONDUCTIVIDAD_ALERTA = 0.6`
- `UMBRAL_NOTA_RADICULAR = 2.5`
- `PROFUNDIDADES_ORDEN = ['020', '2040', '4060', '6080']`
- `LADOS_ORDEN = ['OLR', 'PLT', 'LLR']`

### Model

- `models/calicatasModels.js`

Funciones relevantes:

- `getPanelAlertasData`
- `getPanelAlertasFilterOptions`
- `getPreviousCalicataByContext`
- `getDatosCalicataById`
- `getCalicataById`

### Vistas

- `views/panel_alertas.ejs`
- `views/partials/panel_alertas_cards.ejs`

---

## Como se construye una alerta

La logica principal vive en `services/calicataAlertasService.js`.

### 1. Agrupacion de datos

`buildAlertPanel(rows, options)` recibe filas crudas desde SQL y las agrupa por `id_calicata`.

Cada grupo conserva:

- identificacion de la calicata
- fecha
- fundo
- campo
- variedad
- cuartel
- pH del agua
- conductividad del agua
- nota radicular
- detalle de conductividad punto a punto

### 2. Matriz de conductividad

La matriz se arma con:

- profundidades:
  - `020`
  - `2040`
  - `4060`
  - `6080`
- lados:
  - `OLR`
  - `PLT`
  - `LLR`

En interfaz y PDF, esas profundidades se muestran como:

- `00-20`
- `20-40`
- `40-60`
- `60-80`

### 3. Regla de alerta por conductividad

La alerta de conductividad se determina comparando cada punto de la calicata contra la conductividad del agua.

Regla actual:

- un punto se considera comprometido si:
  - `conductividad_punto >= conductividad_agua + 0.60`

Si existe al menos un punto comprometido:

- `alertaConductividad = true`

### 4. Regla de alerta por nota radicular

La alerta radicular se determina asi:

- `alertaNotaRadicular = true` cuando:
  - `nota_sistema_radicular < 2.5`

### 5. Filtro final de visibilidad

El panel solo muestra calicatas que cumplan al menos una de estas condiciones:

- `alertaConductividad`
- `alertaNotaRadicular`

Si el usuario elige tipo de alerta:

- `conductividad`: solo se muestran las de conductividad
- `nota_radicular`: solo se muestran las radiculares
- sin seleccion: se muestran todas las que tengan al menos una alerta

---

## Como se ordenan las alertas

El orden final del panel se aplica en `compareCalicatas(...)`.

Regla actual:

1. `fecha DESC`
2. `id_calicata DESC` como desempate

Esto asegura que:

- primero se vean las mas nuevas
- si dos tienen la misma fecha, primero aparece la de mayor `id_calicata`

---

## Como se obtienen los filtros del panel

La vista `panel_alertas.ejs` consume el endpoint:

- `GET /calicatas/panel-alertas/opciones`

El backend usa `getPanelAlertasFilterOptions(...)` del model para cargar:

- fundos
- campos
- variedades

La interfaz actual recalcula opciones dinamicamente al cambiar los filtros superiores.

---

## Como funciona la comparacion con la calicata anterior

### Regla de comparacion

Cada alerta se compara contra una sola calicata anterior:

- la mas reciente anterior a la actual
- del mismo `gen_fundo`
- del mismo `gen_campo`
- de la misma `id_variedad`
- del mismo `gen_cuartel`

La busqueda la hace:

- `models/calicatasModels.js`
- funcion `getPreviousCalicataByContext(id_calicata)`

La consulta aplica esta logica:

- mismo contexto productivo
- fecha anterior a la actual
- si la fecha coincide, usa `id_calicata` menor como anterior
- ordena por:
  - `fecha DESC`
  - `id_calicata DESC`
- toma `TOP 1`

### Por que se compara con esa calicata y no con otra

La comparacion busca una referencia util y operativamente valida.

Se compara con la anterior mas proxima porque:

- evita comparar contra un historial muy antiguo
- mantiene coherencia productiva
- compara sobre el mismo contexto real:
  - mismo fundo
  - mismo campo
  - misma variedad
  - mismo cuartel
- permite medir si la condicion actual mejoro, empeoro o se mantuvo frente al muestreo inmediatamente anterior

Esta comparacion es simple y deliberada. No intenta construir todavia un historial formal completo.

---

## Como se arma la comparacion

La comparacion completa se prepara en el controller con ayuda del service.

Flujo:

1. `showPanelAlertas(...)` obtiene las alertas visibles
2. `enrichAlertasWithComparison(alertas)` enriquece cada tarjeta
3. para cada calicata:
   - busca la anterior con `getPreviousCalicataByContext(...)`
   - obtiene los puntos de la anterior con `getDatosCalicataById(...)`
   - construye la comparacion con `buildClosestPreviousComparison(...)`

El resultado final contiene tres bloques:

- `header`
- `agua`
- `puntos`

### Header

Incluye:

- id actual
- fecha actual
- id anterior
- fecha anterior
- fondo contextual del actual:
  - fundo
  - campo
  - variedad
  - cuartel

### Agua

Compara:

- pH agua actual vs anterior
- C.E. agua actual vs anterior
- diferencia entre ambas

### Puntos

Compara cada combinacion de:

- profundidad
- lado

Para cada punto se entrega:

- valor actual
- valor anterior
- diferencia
- estado textual
- clase visual

Estados posibles:

- `Aumento`
- `Disminuyo`
- `Sin cambio`
- `Sin dato comparable`

---

## Como se muestra la comparacion en el panel

La vista `views/partials/panel_alertas_cards.ejs` muestra cada alerta como tarjeta.

### Estado inicial de la tarjeta

La tarjeta muestra inicialmente solo el resumen de la calicata actual:

- id y fecha
- fundo, campo, cuartel
- badges de alerta
- variedad
- C.E. agua
- resumen de puntos evaluados
- puntos comprometidos
- nota radicular
- tabla actual de conductividad

### Comparacion expandible

La comparacion no se muestra abierta por defecto.

Se despliega con un boton:

- `Ver comparacion`

La seccion expandida muestra:

- cabecera comparativa
- comparacion de agua de riego
- comparacion punto a punto

Todo ocurre dentro de la misma tarjeta, sin navegar a otra vista.

---

## PDFs relacionados al panel

Actualmente existen dos salidas PDF asociadas al panel de alertas.

### 1. PDF masivo del panel

Ruta:

- `GET /calicatas/panel-alertas/pdf`

Funcion:

- exporta un resumen general del panel segun filtros actuales

Contenido:

- varias calicatas por pagina
- tarjetas compactas
- sin comparacion detallada por calicata

Este PDF sigue orientado a resumen general.

### 2. PDF individual del panel con comparacion

Ruta:

- `GET /calicatas/panel-alertas/pdf/:id_calicata`

Funcion:

- exporta una sola alerta especifica desde el panel
- no modifica el PDF individual general historico de `/downloadPDF/:idCalicata`

Contenido actual:

- resumen de la calicata actual
- cabecera comparativa simplificada
- comparacion de agua de riego
- tabla consolidada punto a punto

Formato actual:

- `LETTER`
- vertical
- layout compacto para intentar salir en una sola pagina

---

## Diferencia entre el PDF del panel y el PDF individual historico

Es importante distinguirlos.

### PDF individual historico

Ruta:

- `/calicatas/downloadPDF/:idCalicata`

Uso:

- informe general historico de una calicata
- no pertenece especificamente al panel de alertas

### PDF individual del panel

Ruta:

- `/calicatas/panel-alertas/pdf/:id_calicata`

Uso:

- informe especifico de una alerta visible en el panel
- incluye comparacion contra la calicata anterior mas proxima

Esta separacion evita contaminar todos los PDFs individuales del sistema con la logica de alertas.

---

## Flujo tecnico completo del panel

### Carga del panel

1. Usuario entra a `/calicatas/panel-alertas`
2. El controller prepara filtros iniciales
3. La vista carga combos y opciones dependientes

### Aplicacion de filtros

1. Usuario aplica filtros
2. `showPanelAlertas(...)` llama `getPanelAlertasResult(filters)`
3. El model trae datos crudos desde `Calicatas_Nueva`, `DatosCalicata`, `Profundidad` y `LadoPlanta`
4. El service:
   - agrupa
   - calcula alertas
   - filtra visibles
   - ordena por fecha desc e id desc
5. El controller pagina el resultado
6. El controller enriquece solo las alertas visibles en la pagina con `comparacionAnterior`
7. La vista renderiza las tarjetas

### Exportacion del PDF de una alerta

1. Usuario hace clic en `PDF` dentro de una tarjeta
2. Se llama a `/calicatas/panel-alertas/pdf/:id_calicata`
3. El controller:
   - reconstruye esa calicata como alerta con `getPanelAlertaById(...)`
   - valida que efectivamente tenga alerta visible
   - la enriquece con comparacion
   - genera el PDF profesional del panel

---

## Criterios de negocio vigentes

### Cuando una calicata entra al panel

Una calicata entra al panel si cumple al menos una:

- alerta de conductividad
- alerta de nota radicular

### Cuando un punto se marca comprometido

Regla:

- `conductividad_punto >= conductividad_agua + 0.60`

### Cuando la nota radicular se considera alerta

Regla:

- `nota_sistema_radicular < 2.5`

### Con quien se compara una calicata

Con una sola calicata:

- la anterior mas proxima
- del mismo:
  - fundo
  - campo
  - variedad
  - cuartel

---

## Decisiones de diseño importantes

### 1. Comparacion dentro del panel

La comparacion se dejo dentro de la misma tarjeta porque:

- evita cambiar de contexto
- facilita la revision de varias alertas seguidas
- mantiene una experiencia de analisis continua

### 2. Comparacion con una sola anterior

Se eligio una sola referencia anterior porque:

- reduce complejidad visual
- es suficiente para una lectura operacional inicial
- no obliga a implementar todavia trazabilidad formal completa

### 3. PDF especifico del panel

Se creo un PDF propio del panel porque:

- el PDF individual general del sistema no debe contaminarse con logica de alertas
- el panel necesita una salida especializada
- la comparacion es una necesidad del panel, no de todos los informes del sistema

---

## Pendientes naturales para una segunda etapa

Si el modulo sigue creciendo, los siguientes pasos razonables serian:

- agregar filtro de cuartel al panel de alertas
- permitir resumen estadistico por cantidad de puntos comprometidos
- agregar comparacion visual entre umbral y valor observado
- registrar si la alerta ya fue revisada o intervenida
- conectar en el futuro con trazabilidad formal de tratamientos
- construir reporte consolidado multi-alerta con comparaciones resumidas

---

## Resumen ejecutivo

El sistema actual de alertas de calicatas:

- detecta alertas por conductividad y nota radicular
- muestra solo calicatas con alerta
- ordena de la mas nueva a la mas antigua
- permite comparar en la misma tarjeta contra la calicata anterior mas proxima del mismo contexto productivo
- exporta tanto un PDF masivo del panel como un PDF detallado individual del panel

La comparacion se hace con la calicata anterior mas cercana del mismo fundo, campo, variedad y cuartel porque esa es la referencia historica mas util para evaluacion operativa inmediata, sin entrar todavia en una trazabilidad formal completa.
