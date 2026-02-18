import express from 'express';
import MenuItem from '../models/MenuItem.js';
import auth from '../middleware/auth.js';
import role from '../middleware/role.js';
import { z } from 'zod';
import validate from '../middleware/validate.js';

const router = express.Router();

// Validation Schemas
const menuItemCreateSchema = z.object({
    name: z.string().min(1),
    description: z.string().optional(),
    price: z.number().nonnegative(),
    category: z.string().min(1),
    image_url: z.string().optional(),
    is_available: z.boolean().optional()
});

const menuItemUpdateSchema = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    price: z.number().nonnegative().optional(),
    category: z.string().min(1).optional(),
    image_url: z.string().optional(),
    is_available: z.boolean().optional()
}).refine(
    (data) =>
        data.name !== undefined ||
        data.description !== undefined ||
        data.price !== undefined ||
        data.category !== undefined ||
        data.image_url !== undefined ||
        data.is_available !== undefined,
    { message: 'At least one field must be provided for update' }
);

// Get all items
router.get('/', async (req, res) => {
    try {
        const items = await MenuItem.find().sort({ category: 1 });
        res.json(items);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Add item (Chef only)
router.post('/', auth, role(['chef']), validate(menuItemCreateSchema), async (req, res) => {
    try {
        const newItem = new MenuItem(req.body);
        const item = await newItem.save();

        const io = req.app.get('io');
        if (io) {
            io.emit('menu_update', item);
        }

        res.json(item);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Update item (Chef only)
router.put('/:id', auth, role(['chef']), validate(menuItemUpdateSchema), async (req, res) => {
    try {
        const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true });

        const io = req.app.get('io');
        if (io) {
            io.emit('menu_update', item);
        }

        res.json(item);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Delete item (Chef only)
router.delete('/:id', auth, role(['chef']), async (req, res) => {
    try {
        await MenuItem.findByIdAndDelete(req.params.id);

        const io = req.app.get('io');
        if (io) {
            io.emit('menu_update', { _id: req.params.id, deleted: true });
        }

        res.json({ msg: 'Item removed' });
    } catch (err) {
        res.status(500).send('Server error');
    }
});

export default router;
