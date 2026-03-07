const express = require('express');
const router = express.Router();
const db = require('../config/database');

// Dashboard
router.get('/', async (req, res) => {
    try {
        // Estadísticas generales
        const [stats] = await db.query(`
            SELECT 
                COUNT(*) as total_ordenes,
                SUM(CASE WHEN estado = 'cotizacion' THEN 1 ELSE 0 END) as cotizaciones_pendientes,
                SUM(CASE WHEN estado = 'en_produccion' THEN 1 ELSE 0 END) as en_produccion,
                SUM(CASE WHEN estado = 'terminada' THEN 1 ELSE 0 END) as terminadas_hoy,
                SUM(CASE WHEN fecha_entrega = CURDATE() THEN 1 ELSE 0 END) as entregas_hoy,
                SUM(total) as ventas_mes
            FROM ordenes 
            WHERE MONTH(created_at) = MONTH(CURRENT_DATE()) 
            AND YEAR(created_at) = YEAR(CURRENT_DATE())
        `);

        // Órdenes recientes
        const [ordenesRecientes] = await db.query(`
            SELECT o.*, c.nombre as cliente_nombre 
            FROM ordenes o 
            JOIN clientes c ON o.cliente_id = c.id 
            ORDER BY o.created_at DESC LIMIT 5
        `);

        // Órdenes urgentes (prioridad alta)
        const [urgentes] = await db.query(`
            SELECT o.*, c.nombre as cliente_nombre 
            FROM ordenes o 
            JOIN clientes c ON o.cliente_id = c.id 
            WHERE o.prioridad = 'urgente' AND o.estado != 'entregada'
            ORDER BY o.fecha_entrega ASC LIMIT 5
        `);

        res.render('index', {
            title: 'Dashboard - Sistema de Producción',
            stats: stats[0],
            ordenesRecientes,
            urgentes
        });
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cargar dashboard');
    }
});

module.exports = router;