import mongoose from 'mongoose';

const paymentMethodSchema = new mongoose.Schema({
    name: { type: String, required: true },
    instructions: { type: String },
    account_number: { type: String },
    phone_number: { type: String },
    type: { type: String, enum: ['cash', 'bank', 'mobile_pay'], default: 'cash' },
    is_active: { type: Boolean, default: true },
    created_at: { type: Date, default: Date.now }
});

export default mongoose.model('PaymentMethod', paymentMethodSchema);
