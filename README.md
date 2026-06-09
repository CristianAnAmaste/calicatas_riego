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
