const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { body, validationResult } = require('express-validator');

// Listar clientes
router.get('/', async (req, res) => {
    try {
        const [clientes] = await db.query('SELECT * FROM clientes ORDER BY nombre');
        res.render('clientes/lista', {
            title: 'Clientes',
            clientes
        });
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cargar clientes');
    }
});

// Ver detalle de cliente
router.get('/:id', async (req, res) => {
    try {
        const [clientes] = await db.query('SELECT * FROM clientes WHERE id = ?', [req.params.id]);
        if (clientes.length === 0) {
            return res.status(404).send('Cliente no encontrado');
        }

        // Obtener órdenes del cliente
        const [ordenes] = await db.query(
            `SELECT o.*, 
                (SELECT COUNT(*) FROM orden_detalles WHERE orden_id = o.id) as productos_count
             FROM ordenes o 
             WHERE o.cliente_id = ? 
             ORDER BY o.created_at DESC`,
            [req.params.id]
        );

        res.render('clientes/detalle', {
            title: `Cliente: ${clientes[0].nombre}`,
            cliente: clientes[0],
            ordenes
        });
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cargar cliente');
    }
});

// API - Obtener cliente para editar
router.get('/api/:id', async (req, res) => {
    try {
        const [clientes] = await db.query('SELECT * FROM clientes WHERE id = ?', [req.params.id]);
        if (clientes.length === 0) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }
        res.json(clientes[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al obtener cliente' });
    }
});

// API - Actualizar cliente
router.put('/api/:id', [
    body('nombre').notEmpty().withMessage('El nombre es requerido'),
    body('email').optional().isEmail().withMessage('Email inválido'),
    body('telefono').optional(),
    body('empresa').optional(),
    body('direccion').optional(),
    body('rfc').optional(),
    body('tipo_cliente').isIn(['regular', 'premium', 'corporativo']).withMessage('Tipo de cliente inválido')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    try {
        const { nombre, email, telefono, empresa, direccion, rfc, tipo_cliente } = req.body;
        
        await db.query(
            `UPDATE clientes SET 
                nombre = ?, 
                email = ?, 
                telefono = ?, 
                empresa = ?, 
                direccion = ?, 
                rfc = ?, 
                tipo_cliente = ? 
             WHERE id = ?`,
            [nombre, email, telefono, empresa, direccion, rfc, tipo_cliente, req.params.id]
        );

        res.json({ success: true, message: 'Cliente actualizado correctamente' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al actualizar cliente' });
    }
});

// API - Eliminar cliente
router.delete('/api/:id', async (req, res) => {
    try {
        // Verificar si tiene órdenes
        const [ordenes] = await db.query('SELECT COUNT(*) as count FROM ordenes WHERE cliente_id = ?', [req.params.id]);
        
        if (ordenes[0].count > 0) {
            return res.status(400).json({ 
                error: 'No se puede eliminar el cliente porque tiene órdenes asociadas' 
            });
        }

        await db.query('DELETE FROM clientes WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Cliente eliminado correctamente' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al eliminar cliente' });
    }
});

// API para búsqueda de clientes (AJAX)
router.get('/api/buscar', async (req, res) => {
    try {
        const { q } = req.query;
        const [clientes] = await db.query(
            'SELECT id, nombre, empresa, telefono FROM clientes WHERE nombre LIKE ? OR empresa LIKE ? LIMIT 10',
            [`%${q}%`, `%${q}%`]
        );
        res.json(clientes);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error en búsqueda' });
    }
});

// Crear cliente rápido (API)
router.post('/api/crear', async (req, res) => {
    try {
        const { nombre, telefono, email, empresa, direccion, rfc, tipo_cliente } = req.body;
        const [result] = await db.query(
            'INSERT INTO clientes (nombre, telefono, email, empresa, direccion, rfc, tipo_cliente) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [nombre, telefono, email, empresa, direccion || '', rfc || '', tipo_cliente || 'regular']
        );
        res.json({ 
            id: result.insertId, 
            nombre, 
            telefono, 
            email, 
            empresa,
            tipo_cliente: tipo_cliente || 'regular'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al crear cliente' });
    }
});

module.exports = router;