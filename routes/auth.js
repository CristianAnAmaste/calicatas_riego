/*// routes/auth.js
const express = require('express');
const sql = require('mssql');
const router = express.Router();

const dbConfig = {
    user: 'sa',
    password: 'dba',
    server: 'localhost',
    port: 1433,
    database: 'SistemaRiego',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

// Página de login
router.get('/login', (req, res) => {
    res.render('login');
});

// Ruta para mostrar el formulario
router.get('/form', async (req, res) => {
    try {
        await sql.connect(dbConfig);

        const camposResult = await sql.query`SELECT id_campo, nombre_campo FROM Campo`;
        const variedadesResult = await sql.query`SELECT id_variedad, nombre_variedad FROM VariedadUva`;
        const vigorResult = await sql.query`SELECT id_vigor, nombre_vigor FROM vigor_planta`;
        const estadoFenologicoResult = await sql.query`SELECT id_estadofenologico, nom_estadofenologico FROM estado_fenologico`;
        const metodosResult = await sql.query`SELECT id_metodo, nombre_metodo FROM metodo`;

        const campos = camposResult.recordset;
        const variedades = variedadesResult.recordset;
        const vigor = vigorResult.recordset;
        const estadoFenologico = estadoFenologicoResult.recordset;
        const metodos = metodosResult.recordset;

        res.render('form', { campos, variedades, vigor, estadoFenologico, metodos });
    } catch (err) {
        console.error(err);
        res.status(500).send('Error en el servidor');
    }
});

// Procesar login
router.post('/login', async (req, res) => {
    const { usuario, contrasena } = req.body;

    try {
        await sql.connect(dbConfig);
        const result = await sql.query`SELECT * FROM Usuarios WHERE usuario = ${usuario} AND contrasena = ${contrasena}`;

        if (result.recordset.length > 0) {
            const user = result.recordset[0];
            await sql.query`UPDATE Usuarios SET fecha_ultimo_ingreso = GETDATE(), contador_logeos = contador_logeos + 1 WHERE id = ${user.id}`;

            req.session.userId = user.id;
            req.session.usuario = user.usuario;

            res.redirect('/form');
        } else {
            res.send('Usuario o contraseña incorrectos');
        }
    } catch (err) {
        console.error(err);
        res.status(500).send('Error en el servidor');
    }
});

// Función ensureAuthenticated para proteger rutas
function ensureAuthenticated(req, res, next) {
    if (req.session && req.session.userId) {
        return next();
    }
    res.redirect('/login');
}

module.exports = {
    ensureAuthenticated,
    router, // Exportar el router para las rutas de autenticación
};*/
/*
const express = require('express');
const passport = require('passport');
const router = express.Router();

// Página de login
router.get('/login', (req, res) => {
    res.render('login');
});
// Procesar login con Passport
router.post('/login', passport.authenticate('local', {
    successRedirect: '/calicatas/form',
    failureRedirect: '/login',
    failureFlash: true
}));
// Cerrar sesión
router.get('/logout', (req, res) => {
    req.logout((err) => {
        if (err) {
            console.error('Error al cerrar sesión:', err);
        }
        req.session.destroy(() => {
            res.redirect('/login');
        });
    });
});
// Middleware para proteger rutas
function ensureAuthenticated(req, res, next) {
    console.log('🔍 Middleware de autenticación:', req.isAuthenticated());
    if (req.isAuthenticated()) {
        return next();
    }
    res.redirect('/login');
}
module.exports = { ensureAuthenticated, router };*/

const express = require('express');
const passport = require('passport');
const { sql, poolPromise } = require('../db');

const router = express.Router();

// Página de login
router.get('/login', (req, res) => {
    res.render('login');
});

// Procesar login usando Passport
/*router.post('/login', passport.authenticate('local', {
    failureRedirect: '/login',
    failureFlash: true
}), (req, res) => {
    console.log('✅ Usuario autenticado:', req.user);

    // Guardamos el usuario en la sesión si aún no lo está
    req.session.usuario = req.user;

    // Redirección condicional según el usuario
    const username = req.user.usuario?.toLowerCase();

    if (username === 'ccalidad' || username === 'produccion') {
    return res.redirect('/dashboard'); // con el prefijo correcto
}

    res.redirect('/menu'); // Redirección estándar para el resto
});*/


// Ruta para menú después del login
router.get('/menu', ensureAuthenticated, (req, res) => {
    res.render('menu_seleccion', { usuario: req.session.usuario });
});

router.get('/graficobi', ensureAuthenticated, (req, res) => {
    res.render('graficobi', { usuario: req.user });
});

// Ruta para mostrar el formulario (requiere autenticación) AQUI SE HACE EL ORDEN ALFABETICO

router.get('/form', ensureAuthenticated, async (req, res) => {
    try {
        const pool = await poolPromise;

        const [fundosResult, variedadesResult, vigorResult, estadoFenologicoResult, metodosResult, tiposueloResult] = await Promise.all([
            pool.request().query(`
                SELECT Gen_Fundo AS id_fundo, Nombre AS nombre_fundo
                FROM GEN_FUNDO
                WHERE estado = 1
                AND ES_PACKING = 0
                AND ES_ROL_PRIVADO = 0
                AND Gen_Fundo NOT IN (2, 5, 17, 35, 39)
                ORDER BY Nombre
            `),
            pool.request().query('SELECT id_variedad, nombre_variedad FROM VariedadUva'),
            pool.request().query('SELECT id_vigor, nombre_vigor FROM vigor_planta'),
            pool.request().query('SELECT id_estadofenologico, nom_estadofenologico FROM estado_fenologico'),
            pool.request().query('SELECT id_metodo, nombre_metodo FROM metodo'),
            pool.request().query('SELECT id_tiposuelo, nomtiposuelo FROM TipoSuelo') // consulta nueva por el suelo          
        ]);

        res.render('form', {
            fundos: fundosResult.recordset,
            variedades: variedadesResult.recordset,
            vigor: vigorResult.recordset,
            estadoFenologico: estadoFenologicoResult.recordset,
            metodos: metodosResult.recordset,
            tiposuelo: tiposueloResult.recordset
        });
    } catch (err) {
        console.error('Error obteniendo datos del formulario:', err);
        res.status(500).send('Error en el servidor');
    }
});

// Procesar login con Passport

router.post('/login', (req, res, next) => {
    passport.authenticate('local', (err, user, info) => {
        if (err) return next(err);
        if (!user) return res.redirect('/login');

        req.logIn(user, (err) => {
            if (err) return next(err);
          
            // ✅ Guardar el objeto completo en sesión
            req.session.usuario = {
                id: user.id, 
                usuario: user.usuario,
                es_admin: user.es_admin
            };

            console.log('✅ Usuario autenticado y guardado en sesión:', req.session.usuario);

            // Redirección según tipo de usuario
            const username = user.usuario?.toLowerCase();
            if (username === 'ccalidad' || username === 'produccion') {
                return res.redirect('/dashboard');
            }

            return res.redirect('/menu');
        });
    })(req, res, next);
});


// Cerrar sesión
router.get('/logout', (req, res, next) => {
    req.logout(function(err) {  // ✅ Usa un callback para evitar errores en Passport 0.6+
        if (err) {
            console.error('Error cerrando sesión:', err);
            return next(err);
        }
        req.session.destroy(() => {
            res.redirect('/login');  // ✅ Redirigir a /login tras cerrar sesión
        });
    });
});

// Middleware para proteger rutas
function ensureAuthenticated(req, res, next) {
    console.log('🔍 Middleware autenticación:', req.isAuthenticated(), req.user);
    if (req.isAuthenticated()) return next();
    res.redirect('/login');
}

function ensureAdmin(req, res, next) {
    const usuario = req.user || req.session.usuario;

    if (usuario && usuario.es_admin === true) {
        return next();
    }

    console.warn('🔒 Acceso denegado: no es administrador');
    return res.status(403).send('Acceso denegado: solo administradores');
}



module.exports = router;
module.exports.ensureAuthenticated = ensureAuthenticated;
module.exports.ensureAdmin = ensureAdmin;
