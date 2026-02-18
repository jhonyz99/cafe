import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { Server } from 'socket.io';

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


// Security Middleware
// Allow the frontend (different origin/port) to embed images served by this backend.
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
})); // Set security HTTP headers

// CORS Configuration
const corsOptions = {
    origin: process.env.NODE_ENV === 'production'
        ? ["https://your-domain.com"] // Placeholder for production
        : ["http://localhost:8080"], // Vite development port
    methods: ["GET", "POST", "PUT", "DELETE"],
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
            : ["http://localhost:8080"],
        methods: ["GET", "POST", "PUT", "DELETE"],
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
            const hashedPassword = await bcrypt.hash('admin@123', 10);
            const adminUser = new User({
                id: 'admin_primary',
                email: adminEmail,
                password: hashedPassword,
                full_name: 'System Admin',
                role: 'admin'
            });
            await adminUser.save();
            console.log('Default admin seeded: admin@gmail.com / admin');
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

// Start Server
httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
