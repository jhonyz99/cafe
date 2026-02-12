import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { UtensilsCrossed } from "lucide-react";

export default function OrderStatus() {
  const [readyOrders, setReadyOrders] = useState<any[]>([]);
  const [preparingOrders, setPreparingOrders] = useState<any[]>([]);

  const fetchOrders = async () => {
    const { data: ready } = await supabase
      .from("orders")
      .select("order_number, status")
      .eq("status", "ready")
      .order("updated_at", { ascending: false });
    setReadyOrders(ready ?? []);

    const { data: preparing } = await supabase
      .from("orders")
      .select("order_number, status")
      .eq("status", "preparing")
      .order("created_at", { ascending: true });
    setPreparingOrders(preparing ?? []);
  };

  useEffect(() => {
    fetchOrders();
    const channel = supabase
      .channel("order-status-display")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => fetchOrders())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Speak new ready orders
  useEffect(() => {
    if (readyOrders.length > 0 && "speechSynthesis" in window) {
      const latest = readyOrders[0];
      const utterance = new SpeechSynthesisUtterance(`Order number ${latest.order_number} is ready!`);
      utterance.volume = 1;
      utterance.rate = 0.9;
      speechSynthesis.speak(utterance);
    }
  }, [readyOrders.map(o => o.order_number).join(",")]);

  return (
    <div className="min-h-screen bg-foreground text-background p-8">
      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-3 mb-4">
          <div className="h-12 w-12 rounded-full hero-gradient flex items-center justify-center">
            <UtensilsCrossed className="h-6 w-6 text-primary-foreground" />
          </div>
          <h1 className="font-display text-4xl font-bold">Order Status</h1>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-12 max-w-5xl mx-auto">
        {/* Ready orders */}
        <div>
          <h2 className="text-2xl font-bold mb-6 text-center flex items-center justify-center gap-2">
            <span className="h-3 w-3 rounded-full bg-success animate-pulse-gentle" />
            Ready for Pickup
          </h2>
          <div className="grid grid-cols-2 gap-4">
            {readyOrders.map(order => (
              <div
                key={order.order_number}
                className="hero-gradient rounded-xl p-6 text-center animate-slide-up"
              >
                <p className="text-sm font-medium opacity-80">Order</p>
                <p className="text-5xl font-display font-bold">#{order.order_number}</p>
                <Badge className="mt-2 bg-background/20 text-background border-0">READY</Badge>
              </div>
            ))}
            {readyOrders.length === 0 && (
              <p className="col-span-2 text-center opacity-50 py-12">No orders ready yet</p>
            )}
          </div>
        </div>

        {/* Preparing orders */}
        <div>
          <h2 className="text-2xl font-bold mb-6 text-center flex items-center justify-center gap-2">
            <span className="h-3 w-3 rounded-full bg-primary animate-pulse-gentle" />
            Now Preparing
          </h2>
          <div className="grid grid-cols-2 gap-4">
            {preparingOrders.map(order => (
              <div
                key={order.order_number}
                className="border border-background/20 rounded-xl p-6 text-center"
              >
                <p className="text-sm font-medium opacity-60">Order</p>
                <p className="text-4xl font-display font-bold opacity-80">#{order.order_number}</p>
                <Badge variant="outline" className="mt-2 border-background/30 text-background/70">PREPARING</Badge>
              </div>
            ))}
            {preparingOrders.length === 0 && (
              <p className="col-span-2 text-center opacity-50 py-12">No orders being prepared</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
