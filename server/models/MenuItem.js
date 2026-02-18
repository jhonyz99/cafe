import mongoose from 'mongoose';

const menuItemSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String },
    price: { type: Number, required: true },
    category: { type: String, required: true },
    ingredients: { type: [String], default: [] },
    image_url: { type: String },
    is_available: { type: Boolean, default: true },
    created_at: { type: Date, default: Date.now }
});

export default mongoose.model('MenuItem', menuItemSchema);
