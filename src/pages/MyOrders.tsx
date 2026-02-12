import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const statusColors: Record<string, string> = {
  pending: "bg-muted text-muted-foreground",
  awaiting_payment: "bg-warning/20 text-foreground",
  paid: "bg-primary/20 text-foreground",
  preparing: "bg-accent/20 text-foreground",
  ready: "bg-success/20 text-foreground",
  completed: "bg-secondary/20 text-foreground",
};

export default function MyOrders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("orders")
      .select("*, order_items(*, menu_items(name))")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setOrders(data ?? []);
        setLoading(false);
      });

    const channel = supabase
      .channel("my-orders")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `user_id=eq.${user.id}` },
        (payload) => {
          setOrders(prev => prev.map(o => o.id === payload.new.id ? { ...o, ...payload.new } : o));
        })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  return (
    <div className="container py-8 max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">My Orders</h1>
      {loading && <p className="text-muted-foreground">Loading...</p>}
      {!loading && orders.length === 0 && <p className="text-muted-foreground">No orders yet.</p>}
      <div className="space-y-4">
        {orders.map(order => (
          <Card key={order.id} className="card-shadow">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <span className="font-display font-bold text-lg">Order #{order.order_number}</span>
                  <p className="text-sm text-muted-foreground">{new Date(order.created_at).toLocaleString()}</p>
                </div>
                <Badge className={statusColors[order.status] ?? ""}>
                  {order.status.replace(/_/g, " ")}
                </Badge>
              </div>
              <div className="space-y-1 mb-2">
                {order.order_items?.map((oi: any) => (
                  <div key={oi.id} className="flex justify-between text-sm">
                    <span>{oi.quantity}x {oi.menu_items?.name ?? "Item"}</span>
                    <span>${(oi.unit_price * oi.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-semibold border-t pt-2">
                <span>Total</span>
                <span>${Number(order.total_price).toFixed(2)}</span>
              </div>
              {order.payment_method && (
                <p className="text-xs text-muted-foreground mt-1">Payment: {order.payment_method}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
