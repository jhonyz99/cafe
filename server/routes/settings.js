import express from 'express';
import Setting from '../models/Setting.js';
import auth from '../middleware/auth.js';
import role from '../middleware/role.js';
import { z } from 'zod';
import validate from '../middleware/validate.js';

const router = express.Router();

const settingSchema = z.object({
    value: z.any() // Setting values can be anything depending on key, but for now we validate presence
});

// Get a setting by key (Public)
router.get('/:key', async (req, res) => {
    try {
        const setting = await Setting.findOne({ key: req.params.key });
        if (!setting) {
            // Return default for announcement-template if not set
            if (req.params.key === 'announcement-template') {
                return res.json({ key: 'announcement-template', value: 'Order number {number} is ready!' });
            }
            return res.status(404).json({ error: 'Setting not found' });
        }
        res.json(setting);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Update a setting (Admin only)
router.put('/:key', auth, role(['admin']), validate(settingSchema), async (req, res) => {
    try {
        const { value } = req.body;
        const setting = await Setting.findOneAndUpdate(
            { key: req.params.key },
            { value, updated_at: Date.now() },
            { upsert: true, new: true }
        );

        // Emit socket update
        const io = req.app.get('io');
        if (io) {
            io.emit('setting_update', { key: req.params.key, value });
        }

        res.json(setting);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

export default router;
