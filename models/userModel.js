// userModel.js
/*const db = require('../db');

async function getUserByUsername(username) {
  const result = await db.query('SELECT * FROM Usuarios WHERE username = @username', {
    username
  });
  return result.recordset[0];
}

async function getUserById(id) {
  const result = await db.query('SELECT * FROM Usuarios WHERE id = @id', { id });
  return result.recordset[0];
}

module.exports = {
  getUserByUsername,
  getUserById
};*/

const { sql, poolPromise } = require('../db');

// getUserByUsername
async function getUserByUsername(usuario) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('usuario', sql.NVarChar, usuario)
      .query(`
        SELECT id AS id, usuario, contrasena, es_admin
        FROM Usuarios
        WHERE usuario = @usuario
      `);

    return result.recordset[0] || null;
  } catch (error) {
    console.error('Error obteniendo usuario por nombre:', error);
    throw error;
  }
}

// getUserById
async function getUserById(id) {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('id', sql.Int, id)
      .query(`
        SELECT id AS id, usuario, es_admin
        FROM Usuarios
        WHERE id = @id
      `); // 👈 corrección aquí

    return result.recordset[0] || null;
  } catch (error) {
    console.error('Error obteniendo usuario por ID:', error);
    throw error;
  }
}

module.exports = {
  getUserByUsername,
  getUserById
};

