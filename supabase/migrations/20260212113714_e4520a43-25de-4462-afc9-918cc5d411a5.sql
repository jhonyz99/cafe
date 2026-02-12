
-- Role enum
CREATE TYPE public.app_role AS ENUM ('customer', 'chef', 'cashier');

-- Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- User roles table (separate as required)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  UNIQUE(user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Helper function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Menu items
CREATE TABLE public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  price NUMERIC(10,2) NOT NULL,
  category TEXT NOT NULL DEFAULT 'Main',
  image_url TEXT DEFAULT '',
  is_available BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;

-- Payment methods (configured by cashier)
CREATE TABLE public.payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  instructions TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

-- Orders
CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'awaiting_payment', 'paid', 'preparing', 'ready', 'completed')),
  total_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_method TEXT DEFAULT '',
  payment_proof_url TEXT DEFAULT '',
  order_number SERIAL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Order items
CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES public.menu_items(id),
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(10,2) NOT NULL,
  plate_name TEXT DEFAULT NULL
);
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Enable realtime for orders (for status display)
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;

-- Trigger for auto-creating profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  -- Default role is customer
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- RLS POLICIES

-- Profiles: users can read own, staff can read all
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "Staff read all profiles" ON public.profiles FOR SELECT USING (
  public.has_role(auth.uid(), 'chef') OR public.has_role(auth.uid(), 'cashier')
);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (id = auth.uid());
CREATE POLICY "System inserts profiles" ON public.profiles FOR INSERT WITH CHECK (id = auth.uid());

-- User roles: users can read own role
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Staff read all roles" ON public.user_roles FOR SELECT USING (
  public.has_role(auth.uid(), 'cashier')
);

-- Menu items: everyone can read available, chef/cashier can manage
CREATE POLICY "Anyone reads available menu" ON public.menu_items FOR SELECT USING (is_available = true);
CREATE POLICY "Staff reads all menu" ON public.menu_items FOR SELECT USING (
  public.has_role(auth.uid(), 'chef') OR public.has_role(auth.uid(), 'cashier')
);
CREATE POLICY "Chef manages menu" ON public.menu_items FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'chef'));
CREATE POLICY "Chef updates menu" ON public.menu_items FOR UPDATE USING (public.has_role(auth.uid(), 'chef'));
CREATE POLICY "Chef deletes menu" ON public.menu_items FOR DELETE USING (public.has_role(auth.uid(), 'chef'));

-- Payment methods: authenticated can read active, cashier manages
CREATE POLICY "Read active payment methods" ON public.payment_methods FOR SELECT USING (is_active = true);
CREATE POLICY "Cashier manages payment methods" ON public.payment_methods FOR ALL USING (public.has_role(auth.uid(), 'cashier'));

-- Orders: customer reads own, staff reads relevant
CREATE POLICY "Customer reads own orders" ON public.orders FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Staff reads orders" ON public.orders FOR SELECT USING (
  public.has_role(auth.uid(), 'chef') OR public.has_role(auth.uid(), 'cashier')
);
CREATE POLICY "Public reads ready orders" ON public.orders FOR SELECT USING (status IN ('ready'));
CREATE POLICY "Customer creates orders" ON public.orders FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Customer updates pending orders" ON public.orders FOR UPDATE USING (
  user_id = auth.uid() AND status IN ('pending', 'awaiting_payment')
);
CREATE POLICY "Cashier updates orders" ON public.orders FOR UPDATE USING (public.has_role(auth.uid(), 'cashier'));
CREATE POLICY "Chef updates paid orders" ON public.orders FOR UPDATE USING (
  public.has_role(auth.uid(), 'chef') AND status IN ('paid', 'preparing')
);

-- Order items: follow order access
CREATE POLICY "Read own order items" ON public.order_items FOR SELECT USING (
  order_id IN (SELECT id FROM public.orders WHERE user_id = auth.uid())
);
CREATE POLICY "Staff reads order items" ON public.order_items FOR SELECT USING (
  public.has_role(auth.uid(), 'chef') OR public.has_role(auth.uid(), 'cashier')
);
CREATE POLICY "Customer creates order items" ON public.order_items FOR INSERT WITH CHECK (
  order_id IN (SELECT id FROM public.orders WHERE user_id = auth.uid() AND status = 'pending')
);
CREATE POLICY "Customer deletes order items" ON public.order_items FOR DELETE USING (
  order_id IN (SELECT id FROM public.orders WHERE user_id = auth.uid() AND status = 'pending')
);
