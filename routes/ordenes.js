const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { body, validationResult } = require('express-validator');

// Listar órdenes con filtros
router.get('/', async (req, res) => {
    try {
        const { estado, busqueda, fecha_inicio, fecha_fin } = req.query;
        
        let query = `
            SELECT o.*, c.nombre as cliente_nombre, c.empresa, u.nombre as vendedor_nombre 
            FROM ordenes o
            JOIN clientes c ON o.cliente_id = c.id
            JOIN usuarios u ON o.vendedor_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (estado) {
            query += ' AND o.estado = ?';
            params.push(estado);
        }
        
        if (busqueda) {
            query += ' AND (o.numero_orden LIKE ? OR c.nombre LIKE ? OR c.empresa LIKE ?)';
            const searchTerm = `%${busqueda}%`;
            params.push(searchTerm, searchTerm, searchTerm);
        }

        if (fecha_inicio) {
            query += ' AND o.fecha_entrega >= ?';
            params.push(fecha_inicio);
        }

        if (fecha_fin) {
            query += ' AND o.fecha_entrega <= ?';
            params.push(fecha_fin);
        }

        query += ' ORDER BY o.created_at DESC';

        const [ordenes] = await db.query(query, params);
        
        // Estadísticas para dashboard
        const [stats] = await db.query(`
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN estado = 'cotizacion' THEN 1 ELSE 0 END) as cotizaciones,
                SUM(CASE WHEN estado = 'en_produccion' THEN 1 ELSE 0 END) as en_produccion,
                SUM(CASE WHEN estado = 'terminada' THEN 1 ELSE 0 END) as terminadas
            FROM ordenes
        `);

        res.render('ordenes/lista', {
            title: 'Órdenes de Producción',
            ordenes,
            stats: stats[0],
            filtros: req.query
        });
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cargar órdenes');
    }
});

// Formulario nueva orden
router.get('/nueva', async (req, res) => {
    try {
        const [clientes] = await db.query('SELECT * FROM clientes ORDER BY nombre');
        const [productos] = await db.query('SELECT * FROM productos WHERE activo = 1 ORDER BY nombre');
        
        // Generar número de orden automático
        const fecha = new Date();
        const prefijo = `ORD-${fecha.getFullYear()}${String(fecha.getMonth()+1).padStart(2,'0')}`;
        const [lastOrder] = await db.query(
            "SELECT numero_orden FROM ordenes WHERE numero_orden LIKE ? ORDER BY id DESC LIMIT 1",
            [`${prefijo}%`]
        );
        
        let numero = 1;
        if (lastOrder.length > 0) {
            const lastNum = parseInt(lastOrder[0].numero_orden.split('-')[2]);
            numero = lastNum + 1;
        }
        const numeroOrden = `${prefijo}-${String(numero).padStart(4, '0')}`;

        res.render('ordenes/nueva', {
            title: 'Nueva Orden de Producción',
            clientes,
            productos,
            numeroOrden
        });
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cargar formulario');
    }
});

// Crear orden
router.post('/crear', [
    body('cliente_id').isInt().withMessage('Cliente requerido'),
    body('fecha_entrega').isDate().withMessage('Fecha de entrega inválida'),
    body('productos').isArray({ min: 1 }).withMessage('Debe agregar al menos un producto')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();
        
        const { cliente_id, fecha_entrega, prioridad, notas, productos } = req.body;
        const numero_orden = req.body.numero_orden;
        
        // Calcular totales
        let subtotal = 0;
        productos.forEach(p => {
            subtotal += parseFloat(p.total);
        });
        
        const iva = subtotal * 0.16;
        const total = subtotal + iva;

        // Insertar orden
        const [ordenResult] = await connection.query(
            `INSERT INTO ordenes (numero_orden, cliente_id, vendedor_id, fecha_entrega, 
             prioridad, estado, subtotal, iva, total, notas) 
             VALUES (?, ?, ?, ?, ?, 'cotizacion', ?, ?, ?, ?)`,
            [numero_orden, cliente_id, 1, fecha_entrega, prioridad, subtotal, iva, total, notas]
        );

        const ordenId = ordenResult.insertId;

        // Insertar detalles
        for (const prod of productos) {
            await connection.query(
                `INSERT INTO orden_detalles 
                 (orden_id, producto_id, descripcion, ancho, alto, cantidad, material, 
                  acabados, precio_unitario, total_linea) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [ordenId, prod.producto_id, prod.descripcion, prod.ancho, prod.alto, 
                 prod.cantidad, prod.material, prod.acabados, prod.precio, prod.total]
            );
        }

        // Registrar en bitácora
        await connection.query(
            `INSERT INTO seguimiento (orden_id, usuario_id, estado_nuevo, comentario) 
             VALUES (?, ?, 'cotizacion', 'Orden creada')`,
            [ordenId, 1]
        );

        await connection.commit();
        
        res.json({ success: true, orden_id: ordenId, numero_orden });
        
    } catch (error) {
        await connection.rollback();
        console.error(error);
        res.status(500).json({ error: 'Error al crear la orden' });
    } finally {
        connection.release();
    }
});

// Ver detalle de orden
router.get('/:id', async (req, res) => {
    try {
        const [ordenes] = await db.query(
            `SELECT o.*, c.*, u.nombre as vendedor_nombre 
             FROM ordenes o 
             JOIN clientes c ON o.cliente_id = c.id 
             JOIN usuarios u ON o.vendedor_id = u.id 
             WHERE o.id = ?`,
            [req.params.id]
        );

        if (ordenes.length === 0) {
            return res.status(404).send('Orden no encontrada');
        }

        const [detalles] = await db.query(
            `SELECT d.*, p.nombre as producto_nombre, p.categoria 
             FROM orden_detalles d 
             JOIN productos p ON d.producto_id = p.id 
             WHERE d.orden_id = ?`,
            [req.params.id]
        );

        const [seguimiento] = await db.query(
            `SELECT s.*, u.nombre as usuario_nombre 
             FROM seguimiento s 
             JOIN usuarios u ON s.usuario_id = u.id 
             WHERE s.orden_id = ? ORDER BY s.created_at DESC`,
            [req.params.id]
        );

        res.render('ordenes/detalle', {
            title: `Orden ${ordenes[0].numero_orden}`,
            orden: ordenes[0],
            detalles,
            seguimiento
        });
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cargar orden');
    }
});

// Actualizar estado
router.patch('/:id/estado', async (req, res) => {
    try {
        const { estado, comentario } = req.body;
        const ordenId = req.params.id;

        // Obtener estado actual
        const [current] = await db.query('SELECT estado FROM ordenes WHERE id = ?', [ordenId]);
        const estadoAnterior = current[0].estado;

        // Actualizar orden
        await db.query('UPDATE ordenes SET estado = ? WHERE id = ?', [estado, ordenId]);

        // Registrar cambio
        await db.query(
            `INSERT INTO seguimiento (orden_id, usuario_id, estado_anterior, estado_nuevo, comentario) 
             VALUES (?, ?, ?, ?, ?)`,
            [ordenId, 1, estadoAnterior, estado, comentario]
        );

        res.json({ success: true });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al actualizar estado' });
    }
});

module.exports = router;