import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Check, Clock, PlusCircle, Pencil, Trash2, Upload } from "lucide-react";
import type { MenuItem } from "@/types";
import { io } from "socket.io-client";
import AddMenuItem from "@/components/AddMenuItem";

export default function ChefDashboard() {
  const [orders, setOrders] = useState<any[]>([]);
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuQuery, setMenuQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editIngredients, setEditIngredients] = useState("");
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const { toast } = useToast();

  const fetchOrders = async () => {
    try {
      const { data } = await api.get("/orders");
      setAllOrders(data);
      // Filter for paid, preparing, and ready orders
      const filtered = data.filter((o: any) => ["paid", "preparing", "ready"].includes(o.status));
      setOrders(filtered);
    } catch (error) {
      console.error("Failed to fetch orders", error);
    }
  };

  const fetchMenu = async () => {
    try {
      const { data } = await api.get("/menu");
      setMenuItems(data);
    } catch (error) {
      console.error("Failed to fetch menu", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchMenu();

    const socket = io(import.meta.env.VITE_API_URL?.replace('/api', '') || window.location.origin, {
      auth: { token: localStorage.getItem("token") }
    });

    socket.on("new_order", (order: any) => {
      // Refresh orders or add to list if status matches
      if (["paid", "preparing", "ready"].includes(order.status)) {
        // Simple refresh for now to get populated data
        fetchOrders();
        toast({ title: "New Order Received!" });
      }
    });

    socket.on("order_update", (order: any) => {
      fetchOrders();
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const updateOrderStatus = async (orderId: string, status: string) => {
    try {
      await api.put(`/orders/${orderId}/status`, { status });
      toast({ title: `Order marked as ${status}` });
      // Socket will handle update, or we can optimistically update
      fetchOrders();
    } catch (error: any) {
      toast({ title: "Error", description: error.response?.data?.error || "Failed", variant: "destructive" });
    }
  };

  const toggleAvailability = async (item: MenuItem) => {
    try {
      await api.put(`/menu/${item._id}`, { is_available: !item.is_available });
      fetchMenu();
    } catch (error) {
      toast({ title: "Error", description: "Failed to update item", variant: "destructive" });
    }
  };

  const openEditDialog = (item: MenuItem) => {
    setEditingItem(item);
    setEditName(item.name);
    setEditDescription(item.description || "");
    setEditPrice(item.price.toString());
    setEditCategory(item.category);
    setEditIngredients(item.ingredients?.join(", ") || "");
    setEditImageFile(null);
  };

  const handleEditSave = async () => {
    if (!editingItem) return;
    try {
      let imageUrl = editingItem.image_url;

      // Upload new image if selected
      if (editImageFile) {
        const formData = new FormData();
        formData.append("file", editImageFile);
        const { data } = await api.post("/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const backendUrl = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000';
        imageUrl = `${backendUrl}${data.filePath}`;
      }

      await api.put(`/menu/${editingItem._id}`, {
        name: editName,
        description: editDescription,
        price: parseFloat(editPrice),
        category: editCategory,
        ingredients: editIngredients.split(",").map(i => i.trim()).filter(Boolean),
        image_url: imageUrl,
      });
      toast({ title: "Menu item updated!" });
      setEditingItem(null);
      fetchMenu();
    } catch (error: any) {
      toast({ title: "Error", description: error.response?.data?.error || "Failed", variant: "destructive" });
    }
  };

  const handleDelete = async (itemId: string) => {
    if (!confirm("Are you sure you want to delete this item?")) return;
    try {
      await api.delete(`/menu/${itemId}`);
      toast({ title: "Menu item deleted!" });
      fetchMenu();
    } catch (error: any) {
      toast({ title: "Error", description: error.response?.data?.error || "Failed", variant: "destructive" });
    }
  };

  return (
  <div className="min-h-screen relative overflow-hidden">
      {/* Background handled globally by DotGrid */}

      <div className="container py-8 relative z-10">
        <h1 className="text-3xl font-bold mb-6">🍳 Kitchen Dashboard</h1>

        <Tabs defaultValue="orders">
          <TabsList>
            <TabsTrigger value="orders">
              <Clock className="h-4 w-4 mr-1" /> Orders ({orders.length})
            </TabsTrigger>
            <TabsTrigger value="menu">Menu Availability</TabsTrigger>
            <TabsTrigger value="add-item"><PlusCircle className="h-4 w-4 mr-1" /> Add Item</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          <TabsContent value="orders" className="mt-6">
            {loading ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-40 w-full rounded-lg overflow-hidden bg-card/40 p-3 animate-pulse" />
                ))}
              </div>
            ) : orders.length === 0 ? (
              <p className="text-muted-foreground text-center py-12">No pending orders. 🎉</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {orders.map(order => (
                  <div key={order._id}>
                    <Card className="card-shadow border-l-4 border-l-primary">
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
                          {order.items?.map((oi: any) => (
                            <div key={oi._id || oi.menu_item_id?._id} className="text-sm flex justify-between">
                              <span className="font-medium">{oi.quantity}x {oi.menu_item_id?.name || "Unknown Item"}</span>
                            </div>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          {order.status === "paid" && (
                            <Button size="sm" className="w-full" onClick={() => updateOrderStatus(order._id, "preparing")}>
                              Start Preparing
                            </Button>
                          )}
                          {order.status === "preparing" && (
                            <Button size="sm" className="w-full bg-success hover:bg-success/90" onClick={() => updateOrderStatus(order._id, "ready")}>
                              <Check className="mr-1 h-4 w-4" /> Mark Ready
                            </Button>
                          )}
                          {order.status === "ready" && (
                            <Button size="sm" className="w-full bg-secondary hover:bg-secondary/90" onClick={() => updateOrderStatus(order._id, "completed")}>
                              <Check className="mr-1 h-4 w-4" /> Mark Received
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="menu" className="mt-6">
            <div className="space-y-2">
              <div className="mb-4">
                <Input
                  placeholder="Search menu items by name, category, or ingredient..."
                  value={menuQuery}
                  onChange={e => setMenuQuery(e.target.value)}
                />
              </div>
              {menuItems
                .filter(item => {
                  const q = menuQuery.trim().toLowerCase();
                  if (!q) return true;
                  const inName = item.name?.toLowerCase().includes(q);
                  const inCategory = item.category?.toLowerCase().includes(q);
                  const inDesc = item.description?.toLowerCase().includes(q);
                  const inIngredients = (item.ingredients || []).join(",").toLowerCase().includes(q);
                  return inName || inCategory || inDesc || inIngredients;
                })
                .map(item => (
                  <div key={item._id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 bg-card rounded-lg card-shadow">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{item.name}</span>
                      <span className="text-sm text-muted-foreground">({item.category})</span>
                      <span className="text-sm font-semibold text-primary">${item.price}</span>
                    </div>
                    {item.description && (
                      <p className="text-xs text-muted-foreground mt-1">{item.description}</p>
                    )}
                    {item.ingredients && item.ingredients.length > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Ingredients: {item.ingredients.join(", ")}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-3 sm:mt-0 w-full sm:w-auto">
                    <div className="flex-1">
                      <span className="text-sm text-muted-foreground">{item.is_available ? "Available" : "Unavailable"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={item.is_available} onCheckedChange={() => toggleAvailability(item)} />
                      <Button size="sm" variant="outline" onClick={() => openEditDialog(item)} className="w-full sm:w-auto">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleDelete(item._id!)} className="w-full sm:w-auto">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="add-item" className="mt-6">
            <div className="max-w-2xl mx-auto">
              <AddMenuItem onItemAdded={fetchMenu} />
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

        {/* Edit Dialog */}
        <Dialog open={!!editingItem} onOpenChange={() => setEditingItem(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Menu Item</DialogTitle>
              <DialogDescription>Update the details of this menu item.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">Name</Label>
                <Input id="edit-name" value={editName} onChange={e => setEditName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-category">Category</Label>
                <Input id="edit-category" value={editCategory} onChange={e => setEditCategory(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-price">Price ($)</Label>
                <Input id="edit-price" type="number" step="0.01" value={editPrice} onChange={e => setEditPrice(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea id="edit-description" value={editDescription} onChange={e => setEditDescription(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-ingredients">Ingredients (comma separated)</Label>
                <Input id="edit-ingredients" value={editIngredients} onChange={e => setEditIngredients(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-image">Change Image (Optional)</Label>
                <Input id="edit-image" type="file" accept="image/*" onChange={e => setEditImageFile(e.target.files?.[0] ?? null)} />
                {editingItem?.image_url && !editImageFile && (
                  <p className="text-xs text-muted-foreground">Current image: {editingItem.image_url.split('/').pop()}</p>
                )}
                {editImageFile && (
                  <p className="text-xs text-success">New image selected: {editImageFile.name}</p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingItem(null)}>Cancel</Button>
              <Button onClick={handleEditSave}>Save Changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
