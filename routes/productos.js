const express = require('express');
const router = express.Router();
const db = require('../config/database');

// API obtener producto por ID
router.get('/api/:id', async (req, res) => {
    try {
        const [productos] = await db.query('SELECT * FROM productos WHERE id = ?', [req.params.id]);
        if (productos.length === 0) {
            return res.status(404).json({ error: 'Producto no encontrado' });
        }
        res.json(productos[0]);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener producto' });
    }
});

// API listar todos los productos activos
router.get('/api', async (req, res) => {
    try {
        const [productos] = await db.query('SELECT * FROM productos WHERE activo = 1 ORDER BY nombre');
        res.json(productos);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener productos' });
    }
});

module.exports = router;