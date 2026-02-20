import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true }, // Keeping string ID to match potential frontend expectations or migrate easily
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    full_name: { type: String, required: true },
    role: { type: String, enum: ['customer', 'chef', 'cashier', 'admin'], default: 'customer' },
    is_active: { type: Boolean, default: true },
    points: { type: Number, default: 0 },
    created_at: { type: Date, default: Date.now }
});

export default mongoose.model('User', userSchema);
