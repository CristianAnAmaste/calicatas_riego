// routes/auth.js
'use strict';

const express = require('express');
const passport = require('passport');
const { sql, poolPromise } = require('../db');
const dashboardHomeService = require('../services/dashboardHomeService');

const router = express.Router();

/* Helpers */
const isTrue = (v) => v === 1 || v === true || v === '1';
const getUserCtx = (req) => req.session?.usuario || req.user || null;



/* =========================
 * Middlewares exportables
 * ========================= */
function ensureAuthenticated(req, res, next) {
  const authed = req.isAuthenticated && req.isAuthenticated();
  if (authed) return next();
  return res.redirect('/login');
}

function ensureAdmin(req, res, next) {
  const u = getUserCtx(req);
  if (u && isTrue(u.es_admin)) return next();
  return res.status(403).send('Acceso denegado: solo administradores');
}

function ensureMonitoreo(req, res, next) {
  const u = getUserCtx(req);
  if (u && isTrue(u.es_monitoreo)) return next();

  // Si no tiene permiso de monitoreo, enviarlo a su menú según rol
  if (u && isTrue(u.es_admin)) return res.redirect('/menu');
  return res.redirect('/calicatas/menu');
}

/* =========================
 * Rutas de Autenticación
 * ========================= */
router.get('/login', (_req, res) => res.render('login'));

router.post('/login', (req, res, next) => {
  passport.authenticate('local', async (err, user) => {
    try {
      if (err) return next(err);
      if (!user) return res.redirect('/login');

      // Establecer sesión de Passport
      await new Promise((resolve, reject) => {
        req.logIn(user, (e) => (e ? reject(e) : resolve()));
      });

      // Hidratar flags si faltan
      let es_admin = user.es_admin;
      let es_monitoreo = user.es_monitoreo;

      if (typeof es_admin === 'undefined' || typeof es_monitoreo === 'undefined') {
        try {
          const pool = await poolPromise;
          const r = await pool.request()
            .input('id', sql.Int, user.id)
            .query('SELECT es_admin, es_monitoreo FROM Usuarios WHERE id = @id;');
          if (r.recordset[0]) {
            es_admin = r.recordset[0].es_admin;
            es_monitoreo = r.recordset[0].es_monitoreo;
          }
        } catch (dbErr) {
          console.warn('⚠️ No se pudieron hidratar flags desde BD:', dbErr.message);
        }
      }

      // Guardar en sesión normalizados
      const sessionUser = {
        id: user.id,
        usuario: user.usuario,
        es_admin: isTrue(es_admin),
        es_monitoreo: isTrue(es_monitoreo),
      };
      req.session.usuario = sessionUser;

      // 🔀 Regla especial: usuario "produccion" => /dashboard
      const username = (sessionUser.usuario || '').toLowerCase();
      if (username === 'produccion') {
        return res.redirect('/dashboard');
      }

      // Resto de reglas:
      // - Admin (con o sin monitoreo) -> /menu (menu_seleccion)
      // - Solo monitoreo -> /plagas/monitoreos
      // - Ni admin ni monitoreo -> /calicatas/menu
      if (sessionUser.es_admin) return res.redirect('/menu');
      if (sessionUser.es_monitoreo) return res.redirect('/plagas/monitoreos');
      return res.redirect('/calicatas/menu');

    } catch (e) {
      return next(e);
    }
  })(req, res, next);
});

router.get('/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    req.session.destroy(() => res.redirect('/login'));
  });
});

/* =========================
 * Menús por rol
 * ========================= */
// /menu: ADMIN siempre ve menu_seleccion
router.get('/menu', ensureAuthenticated, async (req, res) => {
  const u = getUserCtx(req);
  const EA = isTrue(u?.es_admin);
  const EM = isTrue(u?.es_monitoreo);

  if (EA) {
    const dashboardResumen = await dashboardHomeService.getDashboardResumenHome(u);
    return res.render('menu_seleccion', { usuario: u, dashboardResumen }); // admin (con o sin monitoreo)
  }
  if (EM) return res.redirect('/plagas/monitoreos');           // solo monitoreo
  return res.redirect('/calicatas/menu');                      // ninguno de los dos
});

// Menú de calicatas (usuarios sin admin ni monitoreo)
router.get('/calicatas/menu', ensureAuthenticated, async (req, res) => {
  const usuario = getUserCtx(req);
  const dashboardResumen = await dashboardHomeService.getDashboardResumenHome(usuario);
  return res.render('calicatas/menu_calicatas', { usuario, dashboardResumen });
});

// 🔒 Dashboard: solo puede verlo el usuario "produccion"
router.get('/dashboard', ensureAuthenticated, (req, res) => {
  const u = getUserCtx(req);
  const username = (u?.usuario || '').toLowerCase();

  if (username === 'produccion') {
    // Renderiza: views/dashboardmenu/dashboard.ejs
    return res.render('dashboardmenu/dashboard', { usuario: u });
  }

  // Si otro usuario intenta entrar, lo mando a su menú según rol
  if (isTrue(u?.es_admin)) return res.redirect('/menu');
  if (isTrue(u?.es_monitoreo)) return res.redirect('/plagas/monitoreos');
  return res.redirect('/calicatas/menu');
});

/* =========================
 * Rutas utilitarias (opcional)
 * ========================= */
// Si tu vista de formulario está en /views/form.ejs y tu botón apunta a /form
/*router.get('/form', ensureAuthenticated, (req, res) => {
  const usuario = getUserCtx(req);
  return res.render('form', { usuario });
});*/

// Si usas /graficobi en el menú
router.get('/graficobi', ensureAuthenticated, (req, res) => {
  return res.render('graficobi', { usuario: getUserCtx(req) });
});

router.get('/grafiprogramaconsumo', ensureAuthenticated, (req, res) => {
  return res.render('dashboardmenu/grafiprogramaconsumo', { usuario: getUserCtx(req) });
});

module.exports = router;
// Middlewares exportables para otros routers
module.exports.ensureAuthenticated = ensureAuthenticated;
module.exports.ensureAdmin = ensureAdmin;
module.exports.ensureMonitoreo = ensureMonitoreo;

