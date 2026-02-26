import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema({
    menu_item_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    quantity: { type: Number, required: true },
    unit_price: { type: Number, required: true },
    plate_name: { type: String }
});

const orderSchema = new mongoose.Schema({
    user_id: { type: String, required: true }, // Referring to User.id (string)
    order_number: { type: Number }, // Removed unique: true to allow wrap-around
    status: { type: String, enum: ['pending', 'preparing', 'ready', 'completed', 'cancelled', 'paid'], default: 'pending' },
    total_price: { type: Number, required: true },
    payment_method: { type: String },
    payment_proof_url: { type: String },
    transaction_id: { type: String },
    items: [orderItemSchema],
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
});

// Auto-increment order_number (1-199 wrap around)
orderSchema.pre('save', async function () {
    if (!this.order_number) {
        // Reset numbering every calendar day. Find the most recent order created today
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const lastOrderToday = await this.constructor.findOne({ created_at: { $gte: startOfToday } }).sort({ created_at: -1 });

        let nextNumber = lastOrderToday ? (lastOrderToday.order_number || 0) + 1 : 1;

        // Safety cap: keep numbers reasonable
        if (nextNumber < 1) nextNumber = 1;

        this.order_number = nextNumber;
    }
});

export default mongoose.model('Order', orderSchema);
