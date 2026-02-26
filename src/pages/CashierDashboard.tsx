import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Check, CreditCard, Pencil, Plus, Trash2 } from "lucide-react";
import type { PaymentMethod } from "@/types";
import { io } from "socket.io-client";

export default function CashierDashboard() {
  const [orders, setOrders] = useState<any[]>([]);
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [newPmName, setNewPmName] = useState("");
  const [newPmInstructions, setNewPmInstructions] = useState("");
  const [newPmAccount, setNewPmAccount] = useState("");
  const [newPmPhone, setNewPmPhone] = useState("");
  const [newPmType, setNewPmType] = useState<"cash" | "bank" | "mobile_pay">("cash");
  const [editingPm, setEditingPm] = useState<PaymentMethod | null>(null);
  const { toast } = useToast();

  const fetchOrders = async () => {
    try {
      const { data } = await api.get("/orders");
      setAllOrders(data);
      // Filter for relevant statuses
      const filtered = data.filter((o: any) => ["pending", "awaiting_payment", "paid", "preparing", "ready"].includes(o.status));
      setOrders(filtered);
    } catch (error) {
      console.error("Failed to fetch orders", error);
    }
  };

  const fetchPMs = async () => {
    try {
      const { data } = await api.get("/payment-methods");
      setPaymentMethods(data);
    } catch (error) {
      console.error("Failed to fetch payment methods", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchPMs();

    const socket = io(import.meta.env.VITE_API_URL?.replace('/api', '') || window.location.origin, {
      auth: { token: localStorage.getItem("token") }
    });

    socket.on("new_order", (order: any) => {
      fetchOrders();
      toast({ title: "New Order Received" });
    });

    socket.on("order_update", () => {
      fetchOrders();
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const approveOrder = async (orderId: string) => {
    try {
      await api.put(`/orders/${orderId}/status`, { status: "paid" });
      toast({ title: "Payment approved!" });
      fetchOrders();
    } catch (error: any) {
      toast({ title: "Error", description: error.response?.data?.error || "Failed", variant: "destructive" });
    }
  };

  const savePaymentMethod = async () => {
    if (!newPmName.trim()) return;
    try {
      const pmData = {
        name: newPmName.trim(),
        instructions: newPmInstructions.trim(),
        account_number: newPmAccount.trim() || undefined,
        phone_number: newPmPhone.trim() || undefined,
        type: newPmType,
      };

      if (editingPm) {
        await api.put(`/payment-methods/${editingPm._id}`, pmData);
        toast({ title: "Payment method updated" });
      } else {
        await api.post("/payment-methods", pmData);
        toast({ title: "Payment method added" });
      }

      setNewPmName("");
      setNewPmInstructions("");
      setNewPmAccount("");
      setNewPmPhone("");
      setNewPmType("cash");
      setEditingPm(null);
      fetchPMs();
    } catch (error: any) {
      toast({ title: "Error", description: error.response?.data?.error || "Failed", variant: "destructive" });
    }
  };

  const startEdit = (pm: PaymentMethod) => {
    setEditingPm(pm);
    setNewPmName(pm.name);
    setNewPmInstructions(pm.instructions || "");
    setNewPmAccount(pm.account_number || "");
    setNewPmPhone(pm.phone_number || "");
    setNewPmType(pm.type);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingPm(null);
    setNewPmName("");
    setNewPmInstructions("");
    setNewPmAccount("");
    setNewPmPhone("");
    setNewPmType("cash");
  };

  const togglePm = async (pm: PaymentMethod) => {
    try {
      await api.put(`/payment-methods/${pm._id}`, { is_active: !pm.is_active });
      fetchPMs();
    } catch (error) {
      toast({ title: "Error", description: "Failed", variant: "destructive" });
    }
  };

  const deletePm = async (id: string) => {
    try {
      await api.delete(`/payment-methods/${id}`);
      fetchPMs();
    } catch (error) {
      toast({ title: "Error", description: "Failed", variant: "destructive" });
    }
  };

  const awaitingOrders = orders.filter(o => o.status === "pending" || o.status === "awaiting_payment"); // MongoDB default is 'pending'
  const otherOrders = orders.filter(o => o.status !== "pending" && o.status !== "awaiting_payment");
  const [ordersQuery, setOrdersQuery] = useState("");

  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold mb-6">💰 Cashier Dashboard</h1>

      <Tabs defaultValue="pending">
        <TabsList className="overflow-x-auto px-2">
          <TabsTrigger value="pending">Awaiting Payment ({awaitingOrders.length})</TabsTrigger>
          <TabsTrigger value="all">All Active Orders</TabsTrigger>
          <TabsTrigger value="payments"><CreditCard className="h-4 w-4 mr-1" /> Payment Methods</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-6">
          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-48 w-full rounded-lg overflow-hidden bg-card/40 p-3 animate-pulse" />
              ))}
            </div>
          ) : awaitingOrders.length === 0 ? (
            <p className="text-muted-foreground text-center py-12">No orders awaiting payment.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {awaitingOrders.map(order => (
                <div key={order._id}>
                  <Card className="card-shadow border-l-4 border-l-warning">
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
                        {order.items?.map((oi: any) => (
                          <div key={oi._id || oi.menu_item_id?._id} className="text-sm">
                            {oi.quantity}x {oi.menu_item_id?.name || "Unknown"} — ${(oi.unit_price * oi.quantity).toFixed(2)}
                          </div>
                        ))}
                      </div>
                      <div className="font-bold mb-3">Total: ${Number(order.total_price).toFixed(2)}</div>
                      {order.payment_proof_url && (
                        <div className="mb-2 bg-muted/30 p-2 rounded border border-dashed">
                          <p className="text-xs text-muted-foreground flex items-center gap-1">📎 Receipt uploaded</p>
                          <a href={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}${order.payment_proof_url}`} target="_blank" rel="noopener noreferrer" className="text-sm text-primary font-medium hover:underline">View Receipt Image</a>
                        </div>
                      )}
                      {order.transaction_id && (
                        <div className="mb-3 bg-primary/5 p-2 rounded border border-primary/10">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Transaction ID / Ref</p>
                          <p className="font-mono text-sm break-all">{order.transaction_id}</p>
                        </div>
                      )}
                      <Button size="sm" className="w-full bg-success hover:bg-success/90" onClick={() => approveOrder(order._id)}>
                        <Check className="mr-1 h-4 w-4" /> Approve Payment
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="all" className="mt-6">
          <div className="mb-4">
            <Input placeholder="Search orders by number, transaction ID or status..." value={ordersQuery} onChange={e => setOrdersQuery(e.target.value)} />
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {otherOrders
              .filter(o => {
                const q = ordersQuery.trim().toLowerCase();
                if (!q) return true;
                const byNumber = String(o.order_number).toLowerCase().includes(q);
                const byTx = (o.transaction_id || '').toLowerCase().includes(q);
                const byStatus = (o.status || '').toLowerCase().includes(q);
                return byNumber || byTx || byStatus;
              })
              .map(order => (
                <Card key={order._id} className="card-shadow">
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
          <Card className="card-shadow mb-6 border-2 border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>{editingPm ? "Edit Payment Method" : "Add Payment Method"}</span>
                {editingPm && (
                  <Button variant="ghost" size="sm" onClick={cancelEdit}>Cancel Edit</Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2 col-span-2">
                  <Label>Name</Label>
                  <Input value={newPmName} onChange={e => setNewPmName(e.target.value)} placeholder="e.g. Telebirr, CBE, Cash" />
                </div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select value={newPmType} onValueChange={(v: any) => setNewPmType(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="bank">Bank Transfer</SelectItem>
                      <SelectItem value="mobile_pay">Mobile Pay</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Account / Phone (Optional)</Label>
                  <Input
                    value={newPmType === 'mobile_pay' ? newPmPhone : newPmAccount}
                    onChange={e => newPmType === 'mobile_pay' ? setNewPmPhone(e.target.value) : setNewPmAccount(e.target.value)}
                    placeholder={newPmType === 'mobile_pay' ? "09..." : "Account #..."}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Instructions (shown to customer)</Label>
                <Textarea value={newPmInstructions} onChange={e => setNewPmInstructions(e.target.value)} placeholder="e.g. Please transfer to..." />
              </div>
              <Button onClick={savePaymentMethod} disabled={!newPmName.trim()} className="w-full sm:w-auto">
                {editingPm ? <Check className="mr-1 h-4 w-4" /> : <Plus className="mr-1 h-4 w-4" />}
                {editingPm ? "Update Method" : "Add Method"}
              </Button>
            </CardContent>
          </Card>

            <div className="space-y-2">
            {paymentMethods.map(pm => (
              <div key={pm._id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 bg-card rounded-lg card-shadow">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{pm.name}</span>
                    <Badge variant="outline" className="text-[10px] px-1 uppercase">{pm.type}</Badge>
                  </div>
                  {(pm.account_number || pm.phone_number) && (
                    <p className="text-[10px] font-mono text-muted-foreground">
                      {pm.account_number || pm.phone_number}
                    </p>
                  )}
                  {pm.instructions && <p className="text-xs text-muted-foreground mt-1 italic">"{pm.instructions}"</p>}
                </div>
                <div className="flex items-center gap-2 mt-3 sm:mt-0 w-full sm:w-auto">
                  <div className="flex-1" />
                  <div className="flex items-center gap-2">
                    <Switch checked={pm.is_active} onCheckedChange={() => togglePm(pm)} />
                    <Button variant="ghost" size="icon" onClick={() => startEdit(pm)} className="w-full sm:w-auto">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deletePm(pm._id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="history" className="mt-6">
          <div>
            {allOrders.length === 0 ? (
              <p className="text-muted-foreground text-center py-12">No historical orders.</p>
            ) : (
              <div className="grid gap-4">
                {allOrders
                  .filter(o => ["completed", "cancelled"].includes(o.status))
                  .sort((a,b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                  .map(order => (
                    <Card key={order._id} className="card-shadow">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg">Order #{order.order_number}</CardTitle>
                          <Badge variant={order.status === "completed" ? "secondary" : "destructive"}>{order.status}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString()}</p>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-1 mb-2">
                          {order.items?.map((oi: any) => (
                            <div key={oi._id || oi.menu_item_id?._id} className="text-sm">
                              {oi.quantity}x {oi.menu_item_id?.name || "Unknown"} — ${(oi.unit_price * oi.quantity).toFixed(2)}
                            </div>
                          ))}
                        </div>
                        <div className="font-bold">Total: ${Number(order.total_price).toFixed(2)}</div>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
