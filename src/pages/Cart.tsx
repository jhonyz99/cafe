import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Minus, Plus, Trash2, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";

type PaymentMethod = Tables<"payment_methods">;

export default function Cart() {
  const { items, updateQuantity, removeItem, clearCart, total } = useCart();
  const { user } = useAuth();
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [selectedPayment, setSelectedPayment] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    supabase.from("payment_methods").select("*").eq("is_active", true)
      .then(({ data }) => setPaymentMethods(data ?? []));
  }, []);

  const isCash = paymentMethods.find(p => p.id === selectedPayment)?.name.toLowerCase().includes("cash");

  const handleOrder = async () => {
    if (!user) return;
    if (!selectedPayment) {
      toast({ title: "Select a payment method", variant: "destructive" });
      return;
    }
    if (!isCash && !receiptFile) {
      toast({ title: "Please upload your payment receipt", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      let proofUrl = "";
      if (receiptFile) {
        const path = `${user.id}/${Date.now()}-${receiptFile.name}`;
        const { error: uploadError } = await supabase.storage.from("receipts").upload(path, receiptFile);
        if (uploadError) throw uploadError;
        proofUrl = path;
      }

      const pmName = paymentMethods.find(p => p.id === selectedPayment)?.name ?? "";
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .insert({
          user_id: user.id,
          total_price: total,
          payment_method: pmName,
          payment_proof_url: proofUrl,
          status: isCash ? "awaiting_payment" : "awaiting_payment",
        })
        .select()
        .single();
      if (orderError) throw orderError;

      const orderItems = items.map(i => ({
        order_id: order.id,
        menu_item_id: i.menuItem.id,
        quantity: i.quantity,
        unit_price: i.menuItem.price,
        plate_name: i.plateName ?? null,
      }));
      const { error: itemsError } = await supabase.from("order_items").insert(orderItems);
      if (itemsError) throw itemsError;

      clearCart();
      toast({ title: "Order placed!", description: `Order #${order.order_number}. ${isCash ? "Please pay at the cashier." : "Awaiting payment verification."}` });
      navigate("/my-orders");
    } catch (err: any) {
      toast({ title: "Error placing order", description: err.message, variant: "destructive" });
    }
    setSubmitting(false);
  };

  if (items.length === 0) {
    return (
      <div className="container py-20 text-center">
        <h1 className="text-2xl font-bold mb-2">Your cart is empty</h1>
        <p className="text-muted-foreground mb-6">Add items from the menu to get started</p>
        <Button onClick={() => navigate("/menu")}>Browse Menu</Button>
      </div>
    );
  }

  return (
    <div className="container py-8 max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">Your Cart</h1>

      <div className="space-y-4 mb-8">
        {items.map(item => (
          <Card key={`${item.menuItem.id}-${item.plateName}`} className="card-shadow">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="flex-1">
                <h3 className="font-semibold">{item.menuItem.name}</h3>
                {item.plateName && <p className="text-sm text-muted-foreground">Plate: {item.plateName}</p>}
                <p className="text-sm font-medium text-primary">${item.menuItem.price.toFixed(2)} each</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" className="h-8 w-8"
                  onClick={() => updateQuantity(item.menuItem.id, item.quantity - 1, item.plateName)}>
                  <Minus className="h-3 w-3" />
                </Button>
                <span className="w-8 text-center font-medium">{item.quantity}</span>
                <Button variant="outline" size="icon" className="h-8 w-8"
                  onClick={() => updateQuantity(item.menuItem.id, item.quantity + 1, item.plateName)}>
                  <Plus className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive"
                  onClick={() => removeItem(item.menuItem.id, item.plateName)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="card-shadow mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Payment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Payment Method</Label>
            <Select value={selectedPayment} onValueChange={setSelectedPayment}>
              <SelectTrigger><SelectValue placeholder="Select payment method" /></SelectTrigger>
              <SelectContent>
                {paymentMethods.map(pm => (
                  <SelectItem key={pm.id} value={pm.id}>{pm.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {paymentMethods.find(p => p.id === selectedPayment)?.instructions && (
              <p className="text-sm text-muted-foreground bg-muted p-3 rounded-md">
                {paymentMethods.find(p => p.id === selectedPayment)?.instructions}
              </p>
            )}
          </div>

          {selectedPayment && !isCash && (
            <div className="space-y-2">
              <Label>Upload Receipt</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={e => setReceiptFile(e.target.files?.[0] ?? null)}
                />
                {receiptFile && <Upload className="h-4 w-4 text-success" />}
              </div>
            </div>
          )}

          {isCash && (
            <p className="text-sm bg-warning/10 text-warning-foreground p-3 rounded-md border border-warning/20">
              💵 Pay at the cashier counter with your order number after placing the order.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between p-4 bg-card rounded-lg card-shadow">
        <div>
          <p className="text-sm text-muted-foreground">Total</p>
          <p className="text-2xl font-bold">${total.toFixed(2)}</p>
        </div>
        <Button size="lg" onClick={handleOrder} disabled={submitting}>
          {submitting ? "Placing Order..." : "Place Order"}
        </Button>
      </div>
    </div>
  );
}
