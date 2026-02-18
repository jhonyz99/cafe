import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/api";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Minus, Plus, Trash2, Upload, Utensils, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import type { PaymentMethod } from "@/types";

export default function Cart() {
  const { items, updateQuantity, removeItem, clearCart, total } = useCart();
  const { user } = useAuth();
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [selectedPayment, setSelectedPayment] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [transactionId, setTransactionId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    api.get("/payment-methods")
      .then(({ data }) => setPaymentMethods(data?.filter((pm: PaymentMethod) => pm.is_active) ?? []))
      .catch(console.error);
  }, [user, navigate]);

  const isCash = paymentMethods.find(p => p._id === selectedPayment)?.name.toLowerCase().includes("cash");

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
    if (!isCash && !transactionId.trim()) {
      toast({ title: "Please enter the transaction ID / Reference Number", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      let proofUrl = "";
      if (receiptFile) {
        const formData = new FormData();
        formData.append("file", receiptFile);
        const { data } = await api.post("/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        proofUrl = data.filePath;
      }

      const pmName = paymentMethods.find(p => p._id === selectedPayment)?.name ?? "";

      const orderItems = items.map(i => ({
        menu_item_id: i.menuItem._id,
        quantity: i.quantity,
        unit_price: i.menuItem.price,
        plate_name: i.plateName ?? null,
      }));

      const { data: order } = await api.post("/orders", {
        items: orderItems,
        total_price: total,
        payment_method: pmName,
        payment_proof_url: proofUrl,
        transaction_id: transactionId.trim(),
      });

      clearCart();
      toast({ title: "Order placed!", description: `Order #${order.order_number}. ${isCash ? "Please pay at the cashier." : "Awaiting payment verification."}` });
      navigate("/my-orders");
    } catch (err: any) {
      toast({ title: "Error placing order", description: err.response?.data?.error || err.message, variant: "destructive" });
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

      <div className="space-y-8 mb-8">
        {Object.entries(
          items.reduce((acc, item) => {
            const key = item.plateName || "Individual Items";
            if (!acc[key]) acc[key] = [];
            acc[key].push(item);
            return acc;
          }, {} as Record<string, typeof items>)
        ).map(([plateName, plateItems]) => (
          <div key={plateName} className="space-y-3">
            <h2 className="text-xl font-bold flex items-center gap-2 text-primary/80">
              <Utensils className="h-5 w-5" />
              {plateName}
            </h2>
            <div className="space-y-4">
              {plateItems.map(item => (
                <Card key={`${item.menuItem._id}-${item.plateName}`} className="card-shadow border-l-2 border-l-primary/30">
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="flex-1">
                      <h3 className="font-semibold">{item.menuItem.name}</h3>
                      <p className="text-sm font-medium text-primary">${item.menuItem.price.toFixed(2)} each</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="icon" className="h-8 w-8"
                        onClick={() => updateQuantity(item.menuItem._id, item.quantity - 1, item.plateName)}>
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-8 text-center font-medium">{item.quantity}</span>
                      <Button variant="outline" size="icon" className="h-8 w-8"
                        onClick={() => updateQuantity(item.menuItem._id, item.quantity + 1, item.plateName)}>
                        <Plus className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive"
                        onClick={() => removeItem(item.menuItem._id, item.plateName)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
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
                  <SelectItem key={pm._id} value={pm._id}>{pm.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {paymentMethods.find(p => p._id === selectedPayment)?.instructions && (
              <p className="text-sm text-muted-foreground bg-muted p-3 rounded-md">
                {paymentMethods.find(p => p._id === selectedPayment)?.instructions}
              </p>
            )}

            {/* Display Account/Phone details if available */}
            {selectedPayment && (
              <div className="grid grid-cols-2 gap-4 text-sm bg-primary/5 p-3 rounded-md border border-primary/10">
                {paymentMethods.find(p => p._id === selectedPayment)?.account_number && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Account Number</Label>
                    <p className="font-mono font-medium">{paymentMethods.find(p => p._id === selectedPayment)?.account_number}</p>
                  </div>
                )}
                {paymentMethods.find(p => p._id === selectedPayment)?.phone_number && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Phone Number</Label>
                    <p className="font-mono font-medium">{paymentMethods.find(p => p._id === selectedPayment)?.phone_number}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {selectedPayment && !isCash && (
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label htmlFor="transaction-id" className="flex items-center justify-between">
                  <span>Transaction ID / Reference Number</span>
                  <Badge variant="outline" className="text-[10px] text-destructive border-destructive/20">Required</Badge>
                </Label>
                <Input
                  id="transaction-id"
                  placeholder="Enter the reference number from your app"
                  value={transactionId}
                  onChange={e => setTransactionId(e.target.value)}
                  className="bg-background"
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center justify-between">
                  <span>Upload Receipt Screenshot</span>
                  <Badge variant="outline" className="text-[10px] text-destructive border-destructive/20">Required</Badge>
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={e => setReceiptFile(e.target.files?.[0] ?? null)}
                    className="cursor-pointer"
                  />
                  {receiptFile && <Upload className="h-4 w-4 text-success" />}
                </div>
              </div>
            </div>
          )}

          {isCash && (
            <div className="flex gap-3 p-4 rounded-lg bg-blue-50 border border-blue-100 text-blue-900 shadow-sm animate-pulse-slow">
              <span className="text-xl">ℹ️</span>
              <p className="text-sm font-medium leading-relaxed">
                Pay at the cashier counter with your order number after placing the order.
              </p>
            </div>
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
