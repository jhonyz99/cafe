export interface MenuItem {
    _id: string;
    name: string;
    description?: string;
    price: number;
    category: string;
    ingredients?: string[];
    image_url?: string;
    is_available: boolean;
}

export interface OrderItem {
    menu_item_id: MenuItem | string; // Populated or ID
    quantity: number;
    unit_price: number;
    plate_name?: string;
}

export interface Order {
    _id: string;
    user_id: string;
    order_number: number;
    status: 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled' | 'paid';
    total_price: number;
    payment_method?: string;
    payment_proof_url?: string;
    transaction_id?: string;
    items: OrderItem[];
    created_at: string;
    updated_at: string;
}

export interface PaymentMethod {
    _id: string;
    name: string;
    instructions?: string;
    account_number?: string;
    phone_number?: string;
    type: 'cash' | 'bank' | 'mobile_pay';
    is_active: boolean;
}
