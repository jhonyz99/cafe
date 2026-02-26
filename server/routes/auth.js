import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import auth from '../middleware/auth.js';

import { z } from 'zod';
import validate from '../middleware/validate.js';

const router = express.Router();

// Validation Schemas
const registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
    full_name: z.string().min(2),
    role: z.string().optional()
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1)
});

const profileSchema = z.object({
    full_name: z.string().min(2).optional(),
    email: z.string().email().optional(),
    password: z.string().min(6).optional()
}).refine(data => data.full_name || data.email || data.password, {
    message: "At least one field must be provided for update"
});

// Rate limit registration to avoid abuse
const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10,
    message: 'Too many registration attempts from this IP, please try again later.'
});

// Register
router.post('/register', registerLimiter, validate(registerSchema), async (req, res) => {
    const { email, password, full_name, role } = req.body;
    try {
        let user = await User.findOne({ email });
        if (user) return res.status(400).json({ error: 'User already exists' });

        const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Public registration ONLY allows 'customer' role
        const finalRole = 'customer';

        user = new User({
            id: new Date().getTime().toString(),
            email,
            password: hashedPassword,
            full_name,
            role: finalRole
        });

        await user.save();

        // Emit socket event for new user registration (for admins)
        const io = req.app.get('io');
        if (io) {
            io.to('staff').emit('new_user', { id: user.id, email: user.email, full_name: user.full_name, role: user.role, created_at: user.created_at });
        }

        const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
        res.json({ token, user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name } });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// Rate limit login attempts to mitigate brute force
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 8,
    message: 'Too many login attempts, please try again later.'
});

// Login
router.post('/login', loginLimiter, validate(loginSchema), async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ error: 'Invalid credentials' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ error: 'Invalid credentials' });

        if (user.is_active === false) {
            return res.status(403).json({ error: 'Your account has been disabled. Please contact an administrator.' });
        }

        const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
        res.json({ token, user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name } });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// Create Staff account (Admin only)
router.post('/create-staff', auth, async (req, res) => {
    try {
        // Double check role middleware or manual check
        const currentUser = await User.findOne({ id: req.user.id });
        if (currentUser.role !== 'admin') {
            return res.status(403).json({ error: 'Only admins can create staff accounts' });
        }

        const { email, password, full_name, role } = req.body;
        if (!['chef', 'cashier'].includes(role)) {
            return res.status(400).json({ error: 'Invalid staff role' });
        }

        let existingUser = await User.findOne({ email });
        if (existingUser) return res.status(400).json({ error: 'User already exists' });

        const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;
        const hashedPassword = await bcrypt.hash(password, saltRounds);
        const newUser = new User({
            id: new Date().getTime().toString(),
            email,
            password: hashedPassword,
            full_name,
            role
        });

        await newUser.save();
        res.json({ msg: 'Staff account created', user: { email, full_name, role } });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// Get Staff List (Admin only)
router.get('/staff', auth, async (req, res) => {
    try {
        const currentUser = await User.findOne({ id: req.user.id });
        if (currentUser.role !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }
        const staff = await User.find({ role: { $in: ['chef', 'cashier'] } }).select('-password');
        res.json(staff);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Delete Staff Account (Admin only)
router.delete('/staff/:id', auth, async (req, res) => {
    try {
        const currentUser = await User.findOne({ id: req.user.id });
        if (currentUser.role !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }
        const target = await User.findOne({ id: req.params.id });
        if (!target) return res.status(404).json({ error: 'User not found' });
        if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot delete yourself' });
        if (!['chef', 'cashier'].includes(target.role)) {
            return res.status(400).json({ error: 'Can only delete staff accounts' });
        }
        await User.deleteOne({ id: req.params.id });
        res.json({ msg: 'Staff account deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// Toggle Enable/Disable Staff Account (Admin only)
router.patch('/staff/:id/toggle-active', auth, async (req, res) => {
    try {
        const currentUser = await User.findOne({ id: req.user.id });
        if (currentUser.role !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }
        const target = await User.findOne({ id: req.params.id });
        if (!target) return res.status(404).json({ error: 'User not found' });
        if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot disable yourself' });
        if (!['chef', 'cashier'].includes(target.role)) {
            return res.status(400).json({ error: 'Can only manage staff accounts' });
        }
        target.is_active = !target.is_active;
        await target.save();
        res.json({ msg: `Account ${target.is_active ? 'enabled' : 'disabled'}`, user: { id: target.id, is_active: target.is_active } });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});



// Get User
router.get('/me', auth, async (req, res) => {
    try {
        const user = await User.findOne({ id: req.user.id }).select('-password');
        res.json(user);
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// Update Profile
router.put('/profile', auth, validate(profileSchema), async (req, res) => {
    const { full_name, email, password } = req.body;
    try {
        let user = await User.findOne({ id: req.user.id });
        if (!user) return res.status(404).json({ error: 'User not found' });

        // Update fields if provided
        if (full_name) user.full_name = full_name;

        if (email && email !== user.email) {
            const emailExists = await User.findOne({ email });
            if (emailExists) return res.status(400).json({ error: 'Email already in use' });
            user.email = email;
        }

        if (password) {
            user.password = await bcrypt.hash(password, 10);
        }

        await user.save();

        // Return updated user (excluding password)
        const updatedUser = {
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            role: user.role
        };

        res.json(updatedUser);
    } catch (err) {
        console.error('Update Profile Error:', err);
        res.status(500).send('Server error');
    }
});

// Get Customer List (Admin only)
router.get('/customers', auth, async (req, res) => {
    try {
        const currentUser = await User.findOne({ id: req.user.id });
        if (currentUser.role !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }
        const customers = await User.find({ role: 'customer' }).select('-password');
        res.json(customers);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Delete Customer Account (Admin only)
router.delete('/customers/:id', auth, async (req, res) => {
    try {
        const currentUser = await User.findOne({ id: req.user.id });
        if (currentUser.role !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }
        const target = await User.findOne({ id: req.params.id });
        if (!target) return res.status(404).json({ error: 'User not found' });
        if (target.role !== 'customer') {
            return res.status(400).json({ error: 'Can only delete customer accounts via this endpoint' });
        }
        await User.deleteOne({ id: req.params.id });

        // Emit socket events
        const io = req.app.get('io');
        if (io) {
            io.to('staff').emit('user_update', { id: req.params.id, type: 'deleted' });
            io.to(`user_${req.params.id}`).emit('force_logout', { reason: 'Account deleted by administrator' });
        }

        res.json({ msg: 'Customer account deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// Toggle Enable/Disable Customer Account (Admin only)
router.patch('/customers/:id/toggle-active', auth, async (req, res) => {
    try {
        const currentUser = await User.findOne({ id: req.user.id });
        if (currentUser.role !== 'admin') {
            return res.status(403).json({ error: 'Access denied' });
        }
        const target = await User.findOne({ id: req.params.id });
        if (!target) return res.status(404).json({ error: 'User not found' });
        if (target.role !== 'customer') {
            return res.status(400).json({ error: 'Can only manage customer accounts via this endpoint' });
        }
        target.is_active = !target.is_active;
        await target.save();

        // Emit socket events
        const io = req.app.get('io');
        if (io) {
            io.to('staff').emit('user_update', { id: target.id, is_active: target.is_active, type: 'status_toggle' });
            if (target.is_active === false) {
                io.to(`user_${target.id}`).emit('force_logout', { reason: 'Account deactivated by administrator' });
            }
        }

        res.json({ msg: `Account ${target.is_active ? 'enabled' : 'disabled'}`, user: { id: target.id, is_active: target.is_active } });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

export default router;
