const mongoose = require('mongoose');

// Cache for tenant connections to avoid creating new connections for every request
// Key: tenantId, Value: Connection Object
const connectionCache = new Map();

const tenantMiddleware = async (req, res, next) => {
    try {
        const studentId = req.headers['x-student-id'];
        const defaultDbName = 'store-backend'; // Default DB if no header is present

        let dbName = defaultDbName;

        if (studentId) {
            // Sanitize studentId to prevent injection or invalid characters
            const sanitizedId = studentId.replace(/[^a-zA-Z0-9_-]/g, '');
            if (sanitizedId) {
                dbName = `store-backend-${sanitizedId}`;
            }
        }

        // Check if we already have a connection for this DB
        if (connectionCache.has(dbName)) {
            // Check if connection is ready (1 = connected)
            const cachedConn = connectionCache.get(dbName);
            if (cachedConn.readyState === 1) {
                req.db = cachedConn;
                return next();
            }
        }

        // If not cached or not connected, create a new logical connection using useDb
        // We assume the main connection is already established in index.js
        // However, useDb works best when created from the main connection instance.
        // Since we don't have easy access to the exact 'mongoose.connection' object from index.js 
        // without exporting it, we can use mongoose.connection global which references the default connection.

        if (mongoose.connection.readyState !== 1) {
            // If main connection is not ready, wait or error? 
            // Ideally index.js ensures main connection. 
            // For now, we proceed assuming index.js connects.
        }

        const db = mongoose.connection.useDb(dbName, { useCache: true });

        // Cache the connection
        connectionCache.set(dbName, db);

        // Attach to request
        req.db = db;

        next();
    } catch (error) {
        console.error('Tenant Middleware Error:', error);
        res.status(500).json({ error: 'Failed to switch tenant database' });
    }
};

module.exports = tenantMiddleware;
