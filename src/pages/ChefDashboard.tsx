import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Check, Clock } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type MenuItem = Tables<"menu_items">;

export default function ChefDashboard() {
  const [orders, setOrders] = useState<any[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const { toast } = useToast();

  const fetchOrders = async () => {
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*, menu_items(name))")
      .in("status", ["paid", "preparing"])
      .order("created_at", { ascending: true });
    setOrders(data ?? []);
  };

  const fetchMenu = async () => {
    const { data } = await supabase.from("menu_items").select("*").order("category");
    setMenuItems(data ?? []);
  };

  useEffect(() => {
    fetchOrders();
    fetchMenu();

    const channel = supabase
      .channel("chef-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => fetchOrders())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const updateOrderStatus = async (orderId: string, status: string) => {
    const { error } = await supabase.from("orders").update({ status }).eq("id", orderId);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: `Order marked as ${status}` });
      fetchOrders();
    }
  };

  const toggleAvailability = async (item: MenuItem) => {
    await supabase.from("menu_items").update({ is_available: !item.is_available }).eq("id", item.id);
    fetchMenu();
  };

  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold mb-6">🍳 Kitchen Dashboard</h1>

      <Tabs defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders">
            <Clock className="h-4 w-4 mr-1" /> Orders ({orders.length})
          </TabsTrigger>
          <TabsTrigger value="menu">Menu Availability</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="mt-6">
          {orders.length === 0 && <p className="text-muted-foreground text-center py-12">No pending orders. 🎉</p>}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {orders.map(order => (
              <Card key={order.id} className="card-shadow border-l-4 border-l-primary">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Order #{order.order_number}</CardTitle>
                    <Badge variant={order.status === "preparing" ? "default" : "secondary"}>
                      {order.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleTimeString()}</p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1 mb-4">
                    {order.order_items?.map((oi: any) => (
                      <div key={oi.id} className="text-sm flex justify-between">
                        <span className="font-medium">{oi.quantity}x {oi.menu_items?.name}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    {order.status === "paid" && (
                      <Button size="sm" className="w-full" onClick={() => updateOrderStatus(order.id, "preparing")}>
                        Start Preparing
                      </Button>
                    )}
                    {order.status === "preparing" && (
                      <Button size="sm" className="w-full bg-success hover:bg-success/90" onClick={() => updateOrderStatus(order.id, "ready")}>
                        <Check className="mr-1 h-4 w-4" /> Mark Ready
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="menu" className="mt-6">
          <div className="space-y-2">
            {menuItems.map(item => (
              <div key={item.id} className="flex items-center justify-between p-3 bg-card rounded-lg card-shadow">
                <div>
                  <span className="font-medium">{item.name}</span>
                  <span className="text-sm text-muted-foreground ml-2">({item.category})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">{item.is_available ? "Available" : "Unavailable"}</span>
                  <Switch checked={item.is_available} onCheckedChange={() => toggleAvailability(item)} />
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
