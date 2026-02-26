import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import os from 'os';
import fs from 'fs';

// Routes
import authRoutes from './routes/auth.js';
import menuRoutes from './routes/menu.js';
import orderRoutes from './routes/orders.js';
import uploadRoutes from './routes/upload.js';
import paymentMethodsRoutes from './routes/payment-methods.js';
import settingsRoutes from './routes/settings.js';
import voiceRoutes from './routes/voice.js';

import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';

dotenv.config();

const app = express();

// Fail fast on missing critical secrets/configuration
if (!process.env.JWT_SECRET) {
    console.error('FATAL: Missing required env var JWT_SECRET');
    process.exit(1);
}
if (!process.env.MONGO_URI) {
    console.error('FATAL: Missing required env var MONGO_URI');
    process.exit(1);
}

// Default bcrypt salt rounds (can be configured via env)
const SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;


// Security Middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            ...helmet.contentSecurityPolicy.getDefaultDirectives(),
            "upgrade-insecure-requests": null,
        },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS Configuration
const corsOptions = {
    origin: true, // Allow all origins to make testing on LAN/IP easier
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true
};
app.use(cors(corsOptions));

// Rate Limiting (enabled only in production)
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again after 15 minutes'
});

if (process.env.NODE_ENV === 'production') {
    app.use('/api/', limiter);
}

app.use(express.json({ limit: '10kb' })); // Body parser, limiting data size
app.use(mongoSanitize()); // Data sanitization against NoSQL query injection

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: process.env.NODE_ENV === 'production'
            ? ["https://your-domain.com"]
            : true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
        credentials: true
    }
});

const PORT = process.env.PORT || 5000;

// Static folder for uploads
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
}
app.use('/uploads', express.static(uploadsDir));

import bcrypt from 'bcryptjs';
import User from './models/User.js';

const seedAdmin = async () => {
    try {
        const adminEmail = 'admin@gmail.com';
        const existingAdmin = await User.findOne({ email: adminEmail });
        if (!existingAdmin) {
            // Only seed when explicitly enabled to avoid accidental default credentials
            if (process.env.SEED_ADMIN === 'true') {
                const defaultPassword = process.env.SEED_ADMIN_PASSWORD || 'admin@123';
                const hashedPassword = await bcrypt.hash(defaultPassword, SALT_ROUNDS);
                const adminUser = new User({
                    id: 'admin_primary',
                    email: adminEmail,
                    password: hashedPassword,
                    full_name: 'System Admin',
                    role: 'admin'
                });
                await adminUser.save();
                console.log('Default admin seeded with email:', adminEmail);
                console.log('Seeding was enabled via SEED_ADMIN environment variable');
            } else {
                console.log('Admin user not present. To seed a default admin set SEED_ADMIN=true');
            }
        }
    } catch (err) {
        console.error('Error seeding admin:', err);
    }
};

// Database Connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log('MongoDB connected');
        seedAdmin();
    })
    .catch(err => console.error('MongoDB connection error:', err));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/payment-methods', paymentMethodsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/voice', voiceRoutes);

// Static folder for frontend in production
if (process.env.NODE_ENV === 'production') {
    const frontendDist = path.join(__dirname, '..', 'dist');
    if (fs.existsSync(frontendDist)) {
        app.use(express.static(frontendDist));
        app.get('*', (req, res) => {
            // Only serve index.html for non-API and non-asset requests
            if (!req.path.startsWith('/api/') && !req.path.includes('.')) {
                res.sendFile(path.join(frontendDist, 'index.html'));
            }
        });
    }
}

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
    console.error('API Error:', err.stack);

    const statusCode = err.status || 500;
    const message = process.env.NODE_ENV === 'production'
        ? 'An unexpected error occurred. Please try again later.'
        : err.message;

    res.status(statusCode).json({
        error: message,
        stack: process.env.NODE_ENV === 'production' ? null : err.stack
    });
});

// Socket.io Authentication Middleware
io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
        // Allow unauthenticated connection for public status boards
        socket.user = { role: 'guest', id: 'guest' };
        return next();
    }
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.user = decoded;
        next();
    } catch (err) {
        // If token is provided but invalid, reject
        next(new Error('Authentication error: Invalid token'));
    }
});

io.on('connection', (socket) => {
    const { id, role } = socket.user;
    console.log(`User connected: ${id} (${role})`);

    // Join rooms for targeted emissions
    if (role === 'chef' || role === 'cashier' || role === 'admin') {
        socket.join('staff');
    }
    if (id !== 'guest') {
        socket.join(`user_${id}`);
    }

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${id}`);
    });
});

// Make io accessible to routes
app.set('io', io);

// Helper to get local LAN IPv4 address for convenience (used in logs)
const getLocalExternalIp = () => {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            if (net.family === 'IPv4' && !net.internal) return net.address;
        }
    }
    return 'localhost';
};

// Start Server (bind to all interfaces so LAN devices can connect)
httpServer.listen(PORT, '0.0.0.0', () => {
    const localIp = getLocalExternalIp();
    console.log(`Server running on port ${PORT}`);
    console.log(`Accessible on this machine: http://localhost:${PORT}`);
    console.log(`Accessible on your LAN: http://${localIp}:${PORT}`);
});
