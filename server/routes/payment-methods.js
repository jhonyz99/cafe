import express from 'express';
import PaymentMethod from '../models/PaymentMethod.js';
import auth from '../middleware/auth.js';
import role from '../middleware/role.js';

const router = express.Router();

// Get all payment methods (Public or Auth)
router.get('/', async (req, res) => {
    try {
        const methods = await PaymentMethod.find().sort({ created_at: 1 });
        res.json(methods);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Add payment method (Cashier/Chef)
router.post('/', auth, role(['cashier', 'chef']), async (req, res) => {
    try {
        const newMethod = new PaymentMethod(req.body);
        const method = await newMethod.save();
        res.json(method);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Toggle active status (Cashier/Chef)
router.put('/:id', auth, role(['cashier', 'chef']), async (req, res) => {
    try {
        const method = await PaymentMethod.findByIdAndUpdate(req.params.id, req.body, { new: true });
        res.json(method);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Delete payment method (Cashier/Chef)
router.delete('/:id', auth, role(['cashier', 'chef']), async (req, res) => {
    try {
        await PaymentMethod.findByIdAndDelete(req.params.id);
        res.json({ msg: 'Method removed' });
    } catch (err) {
        res.status(500).send('Server error');
    }
});

export default router;
