import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Check, CreditCard, Plus, Trash2 } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type PaymentMethod = Tables<"payment_methods">;

export default function CashierDashboard() {
  const [orders, setOrders] = useState<any[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [newPmName, setNewPmName] = useState("");
  const [newPmInstructions, setNewPmInstructions] = useState("");
  const { toast } = useToast();

  const fetchOrders = async () => {
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*, menu_items(name))")
      .in("status", ["awaiting_payment", "paid", "preparing", "ready"])
      .order("created_at", { ascending: true });
    setOrders(data ?? []);
  };

  const fetchPMs = async () => {
    const { data } = await supabase.from("payment_methods").select("*").order("created_at");
    setPaymentMethods(data ?? []);
  };

  useEffect(() => {
    fetchOrders();
    fetchPMs();
    const channel = supabase
      .channel("cashier-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => fetchOrders())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const approveOrder = async (orderId: string) => {
    const { error } = await supabase.from("orders").update({ status: "paid" }).eq("id", orderId);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Payment approved!" }); fetchOrders(); }
  };

  const addPaymentMethod = async () => {
    if (!newPmName.trim()) return;
    const { error } = await supabase.from("payment_methods").insert({
      name: newPmName.trim(),
      instructions: newPmInstructions.trim(),
    });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      setNewPmName("");
      setNewPmInstructions("");
      fetchPMs();
      toast({ title: "Payment method added" });
    }
  };

  const togglePm = async (pm: PaymentMethod) => {
    await supabase.from("payment_methods").update({ is_active: !pm.is_active }).eq("id", pm.id);
    fetchPMs();
  };

  const deletePm = async (id: string) => {
    await supabase.from("payment_methods").delete().eq("id", id);
    fetchPMs();
  };

  const awaitingOrders = orders.filter(o => o.status === "awaiting_payment");
  const otherOrders = orders.filter(o => o.status !== "awaiting_payment");

  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold mb-6">💰 Cashier Dashboard</h1>

      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">Awaiting Payment ({awaitingOrders.length})</TabsTrigger>
          <TabsTrigger value="all">All Active Orders</TabsTrigger>
          <TabsTrigger value="payments"><CreditCard className="h-4 w-4 mr-1" /> Payment Methods</TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-6">
          {awaitingOrders.length === 0 && <p className="text-muted-foreground text-center py-12">No orders awaiting payment.</p>}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {awaitingOrders.map(order => (
              <Card key={order.id} className="card-shadow border-l-4 border-l-warning">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Order #{order.order_number}</CardTitle>
                    <Badge className="bg-warning/20 text-foreground">Awaiting</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {order.payment_method} • {new Date(order.created_at).toLocaleTimeString()}
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1 mb-3">
                    {order.order_items?.map((oi: any) => (
                      <div key={oi.id} className="text-sm">
                        {oi.quantity}x {oi.menu_items?.name} — ${(oi.unit_price * oi.quantity).toFixed(2)}
                      </div>
                    ))}
                  </div>
                  <div className="font-bold mb-3">Total: ${Number(order.total_price).toFixed(2)}</div>
                  {order.payment_proof_url && (
                    <p className="text-xs text-muted-foreground mb-2">📎 Receipt uploaded</p>
                  )}
                  <Button size="sm" className="w-full bg-success hover:bg-success/90" onClick={() => approveOrder(order.id)}>
                    <Check className="mr-1 h-4 w-4" /> Approve Payment
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="all" className="mt-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {otherOrders.map(order => (
              <Card key={order.id} className="card-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold">Order #{order.order_number}</span>
                    <Badge>{order.status.replace(/_/g, " ")}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">${Number(order.total_price).toFixed(2)}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="payments" className="mt-6">
          <Card className="card-shadow mb-6">
            <CardHeader><CardTitle>Add Payment Method</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={newPmName} onChange={e => setNewPmName(e.target.value)} placeholder="e.g. Cash, Bank Transfer, Mobile Pay" />
              </div>
              <div className="space-y-2">
                <Label>Instructions (shown to customer)</Label>
                <Textarea value={newPmInstructions} onChange={e => setNewPmInstructions(e.target.value)} placeholder="e.g. Transfer to Account #1234..." />
              </div>
              <Button onClick={addPaymentMethod} disabled={!newPmName.trim()}>
                <Plus className="mr-1 h-4 w-4" /> Add Method
              </Button>
            </CardContent>
          </Card>

          <div className="space-y-2">
            {paymentMethods.map(pm => (
              <div key={pm.id} className="flex items-center justify-between p-3 bg-card rounded-lg card-shadow">
                <div>
                  <span className="font-medium">{pm.name}</span>
                  {pm.instructions && <p className="text-xs text-muted-foreground">{pm.instructions}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <Switch checked={pm.is_active} onCheckedChange={() => togglePm(pm)} />
                  <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deletePm(pm.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
