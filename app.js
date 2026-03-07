const express = require('express');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');
const methodOverride = require('method-override');
const session = require('express-session');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Configuración de EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', 'layout');

// Middlewares
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

// Sesiones
app.use(session({
    secret: process.env.SESSION_SECRET || 'secret_key_produccion',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false }
}));

// Variables globales
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    res.locals.moment = require('moment');
    next();
});

// Rutas
app.use('/', require('./routes/index'));
app.use('/ordenes', require('./routes/ordenes'));
app.use('/clientes', require('./routes/clientes'));
app.use('/productos', require('./routes/productos'));

// Manejo de errores 404
app.use((req, res) => {
    res.status(404).render('error', { 
        title: 'Página no encontrada',
        message: 'La página que buscas no existe'
    });
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});