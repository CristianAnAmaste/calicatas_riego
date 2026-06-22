Sistema de Calicatas y Monitoreo Agrícola

## Documentacion tecnica actual

- [Modulo de calicatas y cierre de refactorizacion](README_CALICATAS.md)
- [Inventario de funciones de calicatas](README_FUNCIONES.md)
- [Inventario y propuesta de vistas EJS](README_VISTAS_CALICATAS.md)
- [Arquitectura tecnica general](ARQUITECTURA_TECNICA.md)
- [Panel de alertas de calicatas](DOCUMENTACION_PANEL_ALERTAS_CALICATAS.md)

Descripción general

El Sistema de Calicatas y Monitoreo Agrícola es una plataforma desarrollada por Cristian Yáñez para la gestión, registro y análisis de datos de riego y monitoreo de suelos en los campos de Frutícola y Exportadora Atacama.
El sistema permite registrar calicatas, variables climáticas y monitoreos de humedad, temperatura, pH y conductividad eléctrica a distintas profundidades y lados de la planta, integrando toda la información en una base de datos central conectada a Power BI para su análisis en tiempo real.

Tecnologías utilizadas
Componente	Tecnología
Backend	Node.js + Express
Base de datos	SQL Server (SistemaRiego)
Frontend	EJS + HTML + CSS + JS
Autenticación	Passport.js (estrategia Local)
Sesiones	express-session
Conexión DB	mssql
Visualización de datos	Power BI Embedded
Otros módulos	bcrypt, PDFKit, XLSX, dotenv

Arquitectura general

El sistema sigue una arquitectura Modelo–Vista–Controlador:

SistemaCalicatas/
│
├── controllers/
│   ├── calicatasController.js
│   ├── monitoreoController.js
│
├── models/
│   ├── calicatasModels.js
│   ├── monitoreoModels.js
│
├── views/
│   ├── calicatas/
│   │   ├── nueva_calicata.ejs
│   │   ├── editar_calicata.ejs
│   │   ├── ver_calicata.ejs
│   ├── monitoreo/
│   │   ├── nuevo_monitoreo.ejs
│   │   ├── reporte_general.ejs
│
├── routes/
│   ├── calicatasRoutes.js
│   ├── monitoreoRoutes.js
│
├── public/
│   ├── css/
│   ├── js/
│
├── database/
│   └── dbconfig.js
│
├── app.js
├── package.json
└── README.md

Estructura de la base de datos

Tablas principales

GEN_FUNDO: Identifica el fundo (unidad productiva principal).

GEN_CAMPO: Campos asociados a cada fundo.

GEN_SECTOR: Sectores pertenecientes a cada campo.

GEN_CUARTEL: Cuarteles con sus respectivos IDs y códigos.

GEN_VARIEDAD: Variedades de uva disponibles.

CALICATAS_NUEVA: Registro principal de calicatas con atributos como:

Fecha, Variedad, Estado Fenológico, Fecha último riego, Horas de riego, Frecuencia, ppmmhrs, Vigor, pH, CE.

MONI_CABECERAMONITOREO: Cabecera del monitoreo, relacionada con:

codigo_cuartel, sdp, CSG, fecha, usuario.

MONI_DETALLEMONITOREO: Datos específicos del monitoreo por profundidad y lado (OLR, LLR, PLT).

Funcionalidades principales
Módulo de Calicatas

Registro de calicatas con selección dinámica de:

Fundo → Campo → Sector → Cuartel → Variedad.

Ingreso de datos de riego:

Fecha último riego, horas, frecuencia, ppmmhrs, vigor.

Registro de variables:

Humedad, pH, Conductividad eléctrica a diferentes profundidades y lados (OLR, LLR, PLT).

Generación automática de reportes en PDF.

Exportación de datos a Excel.

Visualización en Power BI.

Módulo de Monitoreo

Registro de monitoreos de plagas, humedad y CSG (Código Sanitario del Cuartel).

Sincronización con la tabla MONI_CUARTELSDPMONI para validar correspondencia de sdp y codigo_cuartel.

Carga masiva desde Excel (moni_csg_temporal).

Actualización automática del atributo CSG en registros existentes.

Reportes comparativos por fecha, cuartel y plaga.

Autenticación y control de usuarios

Login con validación contra SQL Server (calidad_usuarios o usuarios_sistema).

Contraseñas cifradas con bcrypt.

Sesiones persistentes con express-session.

Rutas protegidas mediante ensureAuthenticated.

Integración con Power BI

El sistema genera vistas SQL (VistaCalicataProfundidad, VistaPivotadaCalicatas, VistaMonitoreoDetallado) conectadas mediante Gateway a Power BI.
Esto permite:

Visualizar métricas en tiempo real (Humedad, CE, pH, Vigor).

Visualizar imagenes en modo carruzel con boostrap.

Comparar periodos de riego.

Detectar cuarteles con riesgo hídrico o desequilibrios eléctricos.

# Instalar dependencias
npm install

# Crear archivo .env con las variables de entorno
DB_USER=sa
DB_PASSWORD=tu_clave
DB_SERVER=192.168.1.250
DB_DATABASE=SistemaRiego
PORT=3000
SESSION_SECRET=supersecreto

# Ejecutar el servidor
node app.js


Luego, abre en tu navegador:
http://localhost:3000

Scripts disponibles
npm run dev     # Ejecuta en modo desarrollo con nodemon
npm start       # Ejecuta en modo producción

## Informe de cantidad de calicatas

El modulo **Cantidad de calicatas** es un reporte general de la empresa. Muestra
el avance agrupado por Fundo, Campo, Variedad y Cuartel y permite segmentar los
resultados por zona operativa. No es un reporte exclusivo de Copiapo ni de
Vicuna: ambas zonas permanecen disponibles mediante el filtro Zona.

- Ruta: `GET /calicatas/reporte-cantidad`
- Exportacion: `GET /calicatas/reporte-cantidad/excel`
- Exportacion PDF: `GET /calicatas/reporte-cantidad/pdf`
- Filtros: Temporada, Fecha desde, Fecha hasta, Zona, Fundo, Campo, Variedad y Cuartel.
- Fuente: `VW_Calicatas_PBI`.

`VW_Calicatas_PBI` es una vista SQL existente, no una tabla fisica. Este modulo
solo la consulta, no la modifica, y cuenta calicatas unicas mediante
`COUNT(DISTINCT id_calicata)`.

Las temporadas se obtienen dinamicamente desde `VW_Calicatas_PBI` y el selector
solo muestra temporadas con datos desde `2025-2026` en adelante. Cada temporada
comprende desde el 28 de abril del ano inicial, inclusive, hasta el 28 de abril
del ano siguiente, exclusivo.

La temporada sigue siendo el marco principal del reporte. Los filtros Fecha
desde y Fecha hasta permiten acotar el analisis dentro de sus limites. Si se
omiten o exceden la temporada, el backend normaliza el rango al periodo valido.
La fecha hasta es inclusiva para el usuario y se transforma en SQL a fin
exclusiva mediante `fecha < DATEADD(DAY, 1, @fecha_hasta)`.

El filtro temporal de Zona se aplica en todas las consultas del modulo:

- `COPIAPO`: incluye fundos con `gen_fundo <> 35`.
- `VICUNA`: incluye solamente `gen_fundo = 35`.

Este filtro es una solucion temporal hasta implementar alcance por zona asociado
a usuarios o permisos.

El detalle se ordena por cantidad de calicatas de mayor a menor y luego por
Fundo, Campo, Variedad y Cuartel. La pantalla muestra 15 agrupaciones por pagina.
Los indicadores se calculan sobre el resultado filtrado completo y las
exportaciones Excel y PDF incluyen todas las agrupaciones, sin paginacion.
Pantalla, Excel, PDF y filtros dependientes usan el mismo rango de fechas
normalizado y siguen consultando la vista SQL `VW_Calicatas_PBI`.

Validacion del total para Copiapo en la temporada inicial:

```sql
SELECT COUNT(DISTINCT id_calicata) AS total_calicatas
FROM VW_Calicatas_PBI
WHERE fecha >= '2025-04-28'
  AND fecha < '2026-04-28'
  AND gen_fundo <> 35;
```

Para validar Vicuna, usar el mismo rango con `gen_fundo = 35`. Una temporada sin
filas para la zona seleccionada no debe aparecer en el selector.

El repository tambien compara la suma de las agrupaciones con el total unico y
la vista muestra una advertencia si ambos valores no coinciden.

Archivos destacados
Archivo	Descripción
calicatasModels.js	Funciones para CRUD de calicatas y carga de combos dinámicos.
monitoreoModels.js	Funciones para carga y actualización de monitoreos.
ver_calicata.ejs	Vista detallada de calicatas con matrices por sección (Humedad, pH, CE).
editar_calicata.ejs	Vista para edición con formularios dinámicos.
plagas.js	Controlador de módulo de plagas.

Conexión a Power BI

Para habilitar el reporte dinámico, se debe:

Crear vistas SQL en el servidor (192.168.1.250).

Configurar Gateway en Power BI Service.

Usar modo DirectQuery para visualización en tiempo real.

Licencia

Este proyecto es de uso interno de Frutícola y Exportadora Atacama.
No se autoriza su reproducción ni distribución fuera de la empresa sin autorización.

Autor

Cristian Yáñez
Informatica y Desarrollo – Frutícola y Exportadora Atacama
cym@atacamagrapes.cl
