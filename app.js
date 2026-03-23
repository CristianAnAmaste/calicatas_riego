// app.js
const express = require('express');
const path = require('path');
const session = require('express-session');
const flash = require('express-flash');

const bodyParser = require('body-parser');
const passport = require('./config/passportConfig');
const authRoutes = require('./routes/auth'); // se importan las rutas
const { ensureAuthenticated } = require('./routes/auth'); // se importa la autenticacion
const calicataRoutes = require('./routes/calicata'); // calicatas
const calicatasController = require('./controllers/calicatasController');
const { formatDateForDisplay, formatDateForInput } = require('./utils/dateUtils');




const app = express();
const sfrRoutes = require('./routes/sfr');
const plagasRoutes = require('./routes/plagas');

const dashboardRoutes = require('./routes/dashboard');


app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views')); 
app.use(bodyParser.urlencoded({ extended: true }));
app.use(flash());

app.use(session({
    secret: 'mySecret',
    resave: false,
    saveUninitialized: false,
}));

app.use(passport.initialize());
app.use(passport.session());

app.use((req, res, next) => {
    res.locals.formatDateForDisplay = formatDateForDisplay;
    res.locals.formatDateForInput = formatDateForInput;
    next();
});

app.use((req, res, next) => {
    console.log('🔍 Sesión actual:', req.session);
    console.log('🔍 Usuario actual:', req.user);
    next();
});

app.get('/', (req, res) => {
    res.redirect('/login');
});


// Rutas públicas (sin autenticación)
app.use('/', authRoutes); // Rutas de autenticación como login, registro, etc.
app.use('/calicatas/getSectores', calicataRoutes); // Cargar dinámicamente sectores (sin autenticación)
app.use('/calicatas/getCuarteles', calicataRoutes); // Cargar dinámicamente cuarteles (sin autenticación)

// Rutas protegidas (necesitan autenticación)
app.use('/calicatas', ensureAuthenticated, calicataRoutes);
app.use('/graficobi', ensureAuthenticated, calicataRoutes);
app.use('/dashborad', ensureAuthenticated, calicataRoutes);

app.use('/plagas', plagasRoutes); // PARA TRABAJAR EN PLAGAS

// Agregar mostrar datos
app.use('/', dashboardRoutes);

// Servir archivos estáticos
app.use(express.static(path.join(__dirname, 'public')));

// Formulario principal (usa el controlador → carga fundos, vigor, etc.)
app.get('/form', ensureAuthenticated, calicatasController.showForm);

app.use('/', sfrRoutes); // O usa '/sfr' si quieres un prefijo

app.use(express.urlencoded({ extended: true }));
app.use(express.json());


// Iniciar el servidor
app.listen(4000, () => {
    console.log('Servidor corriendo en http://localhost:4000');
});

/*/ app.js para controlar
const express = require('express');
const path = require('path');
const session = require('express-session');
const bodyParser = require('body-parser');
const authRoutes = require('./routes/auth');
const calicataRoutes = require('./routes/calicata');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(bodyParser.urlencoded({ extended: true }));

// Configuración de express-session
app.use(session({
    secret: 'mySecret', // Cambia este secreto por algo más seguro
    resave: false,
    saveUninitialized: false,
}));

// Middleware para verificar si el usuario está autenticado
function ensureAuthenticated(req, res, next) {
    if (req.session.isAuthenticated) {
        return next();
    }
    res.redirect('/login');
}

// Rutas para autenticación y logout
app.use(authRoutes);

// Rutas protegidas para calicatas
app.use('/form', ensureAuthenticated, calicataRoutes); // Protege todas las rutas de calicata que empiezan con /form

// Iniciar el servidor
app.listen(3000, () => {
    console.log('Servidor corriendo en http://localhost:3000');
});*/
