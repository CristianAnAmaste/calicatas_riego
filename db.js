// db.js
const sql = require('mssql');

const dbConfig = {
  user: 'cyanez',
  password: 'Atacama11380',
  server: '192.168.1.250',
  database: 'SistemaRiego',
  options: {
    encrypt: false,
    trustServerCertificate: true,
    enableArithAbort: true
  },
  pool: {
    max: 15,  // cantidad máxima de conexiones
    min: 5,   // conexiones abiertas para evitar demoras
    idleTimeoutMillis: 60000 // actividad antes de cerrar conexiones
  },
  requestTimeout: 120000 // 2 minutos para ejecutar la consulta
};

// Conexión a la base de datos
const poolPromise = new sql.ConnectionPool(dbConfig)
  .connect()
  .then(pool => {
    console.log('Conectado a la base de datos de SQL Server');
    return pool;
  })
  .catch(err => console.error('Error de conexión con la base de datos:', err));

module.exports = {
  sql, poolPromise
};

