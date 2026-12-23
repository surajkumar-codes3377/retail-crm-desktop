/*
 * server.js — Combined server for the Samsung Store CRM
 * -----------------------------------------------------
 * Serves BOTH:
 *   1. The static frontend (index.html, style.css, app.js, data.api.js, data.js)
 *   2. The REST API:
 *        GET    /api/customers
 *        POST   /api/customers
 *        PUT    /api/customers/:id
 *        DELETE /api/customers/:id
 *
 * This module exports startServer() so Electron can launch it in-process.
 * It can also be run directly with: node server.js
 */
'use strict';

const path = require('path');

// Load .env from THIS folder explicitly.
// This works in both development and the packaged Electron app.
require('dotenv').config({
    path: path.join(__dirname, '.env')
});

const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

// In development, frontend is one level above /server.
// In packaged mode, Electron passes the correct frontend directory
// through startServer({ frontendDir }).
const DEFAULT_FRONTEND_DIR = path.join(__dirname, '..');

const app = express();

app.use(cors());
app.use(express.json());

// --- MySQL connection pool -----------------------------------------

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'samsung_crm',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// --- Input sanitizing ----------------------------------------------

function sanitize(body) {
    const allowed = ['Yes', 'No', 'Maybe', 'Purchased'];

    return {
        name: String(body.name || '').trim(),
        whatsapp_number: String(body.whatsapp_number || '').trim(),
        address: String(body.address || '').trim(),

        budget:
            body.budget === '' ||
            body.budget === null ||
            body.budget === undefined
                ? null
                : Number(body.budget),

        model_interested: String(body.model_interested || '').trim(),
        remarks: String(body.remarks || '').trim(),

        interested: allowed.includes(body.interested)
            ? body.interested
            : 'Maybe'
    };
}

function validate(c) {
    if (!c.name) {
        return 'Name is required.';
    }

    if (!c.whatsapp_number) {
        return 'WhatsApp number is required.';
    }

    return null;
}

// --- API Routes ----------------------------------------------------

// GET all customers
app.get('/api/customers', async (req, res) => {
    try {
        const [rows] = await pool.query(
            'SELECT id, name, whatsapp_number, address, budget, model_interested, remarks, interested FROM customers ORDER BY id'
        );

        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: 'Failed to fetch customers.'
        });
    }
});

// CREATE a customer
app.post('/api/customers', async (req, res) => {
    try {
        const c = sanitize(req.body);
        const error = validate(c);

        if (error) {
            return res.status(400).json({ error });
        }

        const [result] = await pool.query(
            'INSERT INTO customers (name, whatsapp_number, address, budget, model_interested, remarks, interested) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                c.name,
                c.whatsapp_number,
                c.address,
                c.budget,
                c.model_interested,
                c.remarks,
                c.interested
            ]
        );

        res.status(201).json(
            Object.assign(
                { id: result.insertId },
                c
            )
        );
    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: 'Failed to create customer.'
        });
    }
});

// UPDATE a customer
app.put('/api/customers/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        const c = sanitize(req.body);
        const error = validate(c);

        if (error) {
            return res.status(400).json({ error });
        }

        const [result] = await pool.query(
            'UPDATE customers SET name=?, whatsapp_number=?, address=?, budget=?, model_interested=?, remarks=?, interested=? WHERE id=?',
            [
                c.name,
                c.whatsapp_number,
                c.address,
                c.budget,
                c.model_interested,
                c.remarks,
                c.interested,
                id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Customer not found.'
            });
        }

        res.json(
            Object.assign(
                { id },
                c
            )
        );
    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: 'Failed to update customer.'
        });
    }
});

// DELETE a customer
app.delete('/api/customers/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        const [result] = await pool.query(
            'DELETE FROM customers WHERE id=?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Customer not found.'
            });
        }

        res.json({
            success: true
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: 'Failed to delete customer.'
        });
    }
});

// --- Start combined server -----------------------------------------

/**
 * Start the Express server.
 *
 * Development:
 *   startServer()
 *
 * Electron packaged:
 *   startServer({
 *       frontendDir: app.getAppPath()
 *   })
 *
 * Returns:
 *   {
 *      port,
 *      url,
 *      dbOk,
 *      dbError,
 *      server
 *   }
 */
function startServer(options = {}) {
    return new Promise(async (resolve, reject) => {
        const PORT = Number(process.env.PORT || 3000);

        const frontendDir =
            options.frontendDir || DEFAULT_FRONTEND_DIR;

        // Serve frontend from the directory supplied by Electron
        // or from ../ during normal development.
        app.use(express.static(frontendDir));

        // Verify database connectivity before listening.
        const dbError = await checkDatabase();

        const server = app.listen(PORT, () => {
            const url = `http://localhost:${PORT}`;

            if (dbError) {
                console.error(
                    'MySQL connection failed:',
                    dbError.message
                );

                console.log(
                    `Samsung CRM server listening on ${url} (DATABASE UNAVAILABLE)`
                );
            } else {
                console.log(
                    `Samsung CRM server listening on ${url}`
                );
            }

            resolve({
                port: PORT,
                url,
                dbOk: !dbError,
                dbError: dbError
                    ? dbError.message
                    : null,
                server
            });
        });

        server.on('error', reject);
    });
}

// --- Database health check -----------------------------------------

async function checkDatabase() {
    let conn;

    try {
        conn = await pool.getConnection();

        await conn.query('SELECT 1');

        return null;
    } catch (err) {
        return err;
    } finally {
        if (conn) {
            conn.release();
        }
    }
}

// --- Exports -------------------------------------------------------

module.exports = {
    startServer,
    app,
    pool
};

// --- Standalone mode -----------------------------------------------
// Allows:
//   node server.js
// or:
//   npm start
//
// when this file is run directly.
if (require.main === module) {
    startServer().catch((err) => {
        console.error(
            'Failed to start server:',
            err
        );

        process.exit(1);
    });
}