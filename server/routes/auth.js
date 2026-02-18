import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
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

// Register
router.post('/register', validate(registerSchema), async (req, res) => {
    const { email, password, full_name, role } = req.body;
    try {
        let user = await User.findOne({ email });
        if (user) return res.status(400).json({ error: 'User already exists' });

        const hashedPassword = await bcrypt.hash(password, 10);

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

        const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
        res.json({ token, user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name } });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});

// Login
router.post('/login', validate(loginSchema), async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ error: 'Invalid credentials' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ error: 'Invalid credentials' });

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

        const hashedPassword = await bcrypt.hash(password, 10);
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

export default router;
