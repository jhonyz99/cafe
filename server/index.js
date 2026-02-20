import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { Server } from 'socket.io';
import os from 'os';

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
// Allow the frontend (different origin/port) to embed images served by this backend.
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
})); // Set security HTTP headers

// CORS Configuration
// Allow access from any origin in development so devices on the same LAN can reach the API.
const corsOptions = {
    origin: process.env.NODE_ENV === 'production'
        ? ["https://your-domain.com"] // Placeholder for production
        : true,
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
import fs from 'fs';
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

// Socket.io
io.on('connection', (socket) => {
    console.log('A user connected');

    socket.on('disconnect', () => {
        console.log('User disconnected');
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
