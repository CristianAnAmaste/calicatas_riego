// passportConfig.js
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const UserModel = require('../models/userModel'); 

passport.use(new LocalStrategy(

  {
    usernameField: 'usuario', // especifica que el campo de usuario es 'usuario'
    passwordField: 'contrasena' // 
  },

  async (usuario, contrasena, done) => {
    try {
      // Buscar el usuario en la base de datos
      const user = await UserModel.getUserByUsername(usuario);
      if (!user) {
        return done(null, false, { message: 'Usuario incorrecto.' });
      }

      // Comparar contraseñas sin bcrypt (por ahora)
      if (contrasena !== user.contrasena) {
        return done(null, false, { message: 'Contraseña incorrecta.' });
      }

      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }
));

// Serializa el usuario para almacenar en la sesión
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserializa el usuario desde la sesión
passport.deserializeUser(async (id, done) => {
  try {
    const user = await UserModel.getUserById(id);
    console.log('Usuario cargado desde sesión:', user);
    done(null, user);
  } catch (err) {
    done(err);
  }
});

module.exports = passport;
