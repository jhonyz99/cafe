import express from 'express';
import Order from '../models/Order.js';
import User from '../models/User.js';
import auth from '../middleware/auth.js';
import role from '../middleware/role.js';

import { z } from 'zod';
import validate from '../middleware/validate.js';

const router = express.Router();

// Validation Schemas
const orderItemFrontendSchema = z.object({
    menu_item_id: z.string(),
    quantity: z.number().int().positive(),
    unit_price: z.number().nonnegative(),
    plate_name: z.string().nullable().optional()
});

const orderItemLegacySchema = z.object({
    menu_item_id: z.string(),
    quantity: z.number().int().positive(),
    price: z.number().nonnegative(),
    plate_id: z.string().optional()
});

const orderSchema = z.object({
    items: z.array(z.union([orderItemFrontendSchema, orderItemLegacySchema])).min(1),
    total_price: z.number().nonnegative(),
    payment_method: z.string().min(1),
    payment_proof_url: z.string().optional(),
    transaction_id: z.string().optional()
}).transform((data) => ({
    ...data,
    items: data.items.map((i) => ({
        menu_item_id: i.menu_item_id,
        quantity: i.quantity,
        unit_price: 'unit_price' in i ? i.unit_price : i.price,
        plate_name: ('plate_name' in i ? i.plate_name : i.plate_id) || undefined
    }))
}));

const statusSchema = z.object({
    status: z.enum(['pending', 'paid', 'preparing', 'ready', 'completed', 'cancelled'])
});

// Create Order (Customer)
router.post('/', auth, validate(orderSchema), async (req, res) => {
    try {
        const { items, total_price, payment_method, payment_proof_url, transaction_id } = req.body;
        const newOrder = new Order({
            user_id: req.user.id,
            items,
            total_price,
            payment_method,
            payment_proof_url,
            transaction_id
        });
        const order = await newOrder.save();


        // Emit socket event
        // Emit socket events
        const io = req.app.get('io');
        if (io) {
            // Full order to staff
            io.to('staff').emit('new_order', order);
            // Minimal update for public status board
            io.emit('order_update_public', {
                order_number: order.order_number,
                status: order.status,
                updated_at: order.updated_at
            });
        }

        // Loyalty points: customers earn 1 point per $10 spent
        try {
            const pointsEarned = Math.floor((total_price || 0) / 10);
            if (pointsEarned > 0) {
                await User.findOneAndUpdate({ id: req.user.id }, { $inc: { points: pointsEarned } });
                // Optionally emit an update for the user's points
                if (io) io.emit('points_update', { user_id: req.user.id, pointsEarned });
            }
        } catch (err) {
            console.error('Error updating loyalty points:', err);
        }

        res.json(order);
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
});


// Get My Orders (Customer)
router.get('/my-orders', auth, async (req, res) => {
    try {
        const orders = await Order.find({ user_id: req.user.id })
            .populate('items.menu_item_id')
            .sort({ created_at: -1 });
        res.json(orders);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Get All Orders (Chef/Cashier)
router.get('/', auth, role(['chef', 'cashier']), async (req, res) => {
    try {
        const orders = await Order.find()
            .populate('items.menu_item_id')
            .sort({ created_at: -1 });
        res.json(orders);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

// Update Status (Chef/Cashier/Owner)
router.put('/:id/status', auth, validate(statusSchema), async (req, res) => {
    try {
        const { status } = req.body;
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        // Staff (chef/cashier) can update any status
        // Customers can ONLY update to 'completed' if they own the order
        const isStaff = req.user.role === 'chef' || req.user.role === 'cashier';
        const isOwner = order.user_id.toString() === req.user.id;

        if (isStaff) {
            order.status = status;
        } else if (isOwner && status === 'completed') {
            order.status = 'completed';
        } else {
            return res.status(403).json({ error: 'Not authorized to update this status' });
        }

        await order.save();

        // Emit socket event for real-time updates
        // Emit socket events for real-time updates
        const io = req.app.get('io');
        if (io) {
            // Full details for staff and owner
            io.to('staff').to(`user_${order.user_id}`).emit('order_update', order);

            // Minimal update for public status board (privacy first)
            io.emit('order_update_public', {
                order_number: order.order_number,
                status: order.status,
                updated_at: order.updated_at
            });
        }

        res.json(order);
    } catch (err) {
        console.error('Error updating order status:', err);
        res.status(500).send('Server error');
    }
});

// Get Public Order Status (Display Board)
router.get('/public/status', async (req, res) => {
    try {
        const orders = await Order.find({
            status: { $in: ['preparing', 'ready'] }
        })
            .select('order_number status updated_at created_at')
            .sort({ updated_at: -1 });
        res.json(orders);
    } catch (err) {
        res.status(500).send('Server error');
    }
});

export default router;
