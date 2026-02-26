import { useEffect, useState } from "react";
import api from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { io } from "socket.io-client";
import { useToast } from "@/hooks/use-toast";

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
  const { toast } = useToast();

  const fetchOrders = async () => {
    if (!user) return;
    try {
      const { data } = await api.get("/orders/my-orders");
      setOrders(data);
      setLoading(false);
    } catch (error) {
      console.error("Failed to fetch orders", error);
      setLoading(false);
    }
  };

  const handleReceived = async (orderId: string) => {
    try {
      await api.put(`/orders/${orderId}/status`, { status: "completed" });
      toast({ title: "Order marked as received! Enjoy your meal!" });
      fetchOrders();
    } catch (error: any) {
      toast({ title: "Error", description: "Failed to update status", variant: "destructive" });
    }
  };

  useEffect(() => {
    fetchOrders();

    const socket = io(import.meta.env.VITE_API_URL?.replace('/api', '') || window.location.origin, {
      auth: { token: localStorage.getItem("token") }
    });

    socket.on("order_update", (updatedOrder: any) => {
      // Re-fetch to be safe, or update local state if we trust the payload
      // For simplicity and correctness with population, let's re-fetch
      fetchOrders();
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  return (
    <div className="container py-8 max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">My Orders</h1>
      {loading && <p className="text-muted-foreground">Loading...</p>}
      {!loading && orders.length === 0 && <p className="text-muted-foreground">No orders yet.</p>}
      <div className="space-y-4">
        {orders.map(order => (
          <Card key={order._id} className="card-shadow">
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
                {order.items?.map((oi: any) => (
                  <div key={oi._id || oi.menu_item_id?._id} className="flex justify-between text-sm">
                    <span>{oi.quantity}x {oi.menu_item_id?.name ?? "Item"}</span>
                    <span>${(oi.unit_price * oi.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-semibold border-t pt-2">
                <span>Total</span>
                <span>${Number(order.total_price).toFixed(2)}</span>
              </div>
              {order.payment_method && (
                <p className="text-xs text-muted-foreground mt-1 mb-3">Payment: {order.payment_method}</p>
              )}
              {order.status === "ready" && (
                <Button className="w-full bg-success hover:bg-success/90" onClick={() => handleReceived(order._id)}>
                  <Check className="mr-1 h-4 w-4" /> I have received my order
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
