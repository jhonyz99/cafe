import { useEffect, useState } from "react";
import api from "@/lib/api";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, ShoppingCart, Utensils, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link, useNavigate } from "react-router-dom";
import type { MenuItem } from "@/types";
import { io } from "socket.io-client";

export default function CustomerMenu() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { addItem, itemCount, getPlates } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [addMode, setAddMode] = useState<"individual" | "plate">("individual");
  const [plateName, setPlateName] = useState("");
  const [existingPlate, setExistingPlate] = useState("new");

  const fetchMenu = () => {
    api.get("/menu")
      .then(({ data }) => {
        setItems(data.filter((i: MenuItem) => i.is_available));
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchMenu();
    const socket = io(import.meta.env.VITE_API_URL?.replace('/api', '') || window.location.origin, {
      auth: { token: localStorage.getItem("token") }
    });

    socket.on("menu_update", () => {
      fetchMenu();
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const handleAddToCart = () => {
    if (!selectedItem) return;

    if (addMode === "individual") {
      addItem(selectedItem);
      toast({ title: `${selectedItem.name} added to cart` });
    } else {
      const finalPlateName = existingPlate === "new" ? plateName : existingPlate;
      if (!finalPlateName.trim()) {
        toast({ title: "Please enter a plate name", variant: "destructive" });
        return;
      }
      addItem(selectedItem, finalPlateName);
      toast({ title: `${selectedItem.name} added to plate: ${finalPlateName}` });
    }

    setSelectedItem(null);
    setPlateName("");
    setExistingPlate("new");
    setAddMode("individual");
  };

  const filteredItems = items.filter(item =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const categories = [...new Set(filteredItems.map(i => i.category))];
  const plates = getPlates();

  return (
    <div className="container py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Our Menu</h1>
          <p className="text-muted-foreground mt-1">Pick your favorites and build your order</p>
        </div>
        {itemCount > 0 && (
          <Button asChild>
            <Link to="/cart">
              <ShoppingCart className="mr-2 h-4 w-4" /> Cart ({itemCount})
            </Link>
          </Button>
        )}
      </div>

      <div className="mb-8 flex flex-col sm:flex-row gap-4 items-center justify-between bg-card/30 p-4 rounded-xl backdrop-blur-sm border border-border/50">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search for your favorite dishes..."
            className="pl-10 pr-10 h-11 bg-background/50 border-none card-shadow"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground whitespace-nowrap">
          <Utensils className="h-4 w-4" />
          <span>Showing {filteredItems.length} items</span>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-64 rounded-lg overflow-hidden bg-card/40 p-4 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-10">
          {categories.map((cat, idx) => (
            <div key={cat} className="mb-10">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <span className="h-1 w-8 rounded-full hero-gradient inline-block" />
                {cat}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredItems.filter(i => i.category === cat).map(item => (
                  <div key={item._id} className="overflow-hidden card-shadow hover:card-hover-shadow transition-shadow group">
                    <Card>
                      {item.image_url && (
                        <div className="h-48 overflow-hidden">
                          <img
                            src={item.image_url}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      )}
                      {!item.image_url && (
                        <div className="h-48 hero-gradient flex items-center justify-center">
                          <span className="text-4xl">🍽️</span>
                        </div>
                      )}
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-semibold">{item.name}</h3>
                            {item.description && (
                              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                            )}
                          </div>
                          <Badge variant="secondary" className="font-bold text-base ml-2">
                            ${item.price.toFixed(2)}
                          </Badge>
                        </div>
                        <Button
                          size="sm"
                          className="w-full mt-3"
                          onClick={() => {
                            if (!user) {
                              toast({ title: "Please sign in", description: "You need an account to place orders.", variant: "destructive" });
                              navigate("/auth");
                              return;
                            }
                            setSelectedItem(item);
                          }}
                        >
                          <Plus className="mr-1 h-4 w-4" /> {user ? "Add to Cart" : "Sign in to Order"}
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Item Dialog */}
      <Dialog open={!!selectedItem} onOpenChange={() => setSelectedItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add {selectedItem?.name}</DialogTitle>
            <DialogDescription>
              Choose how you want to add this item to your order.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 my-4">
            <div className="flex gap-4">
              <Button
                variant={addMode === "individual" ? "default" : "outline"}
                className="flex-1 h-auto py-4 flex-col gap-2"
                onClick={() => setAddMode("individual")}
              >
                <Plus className="h-6 w-6" />
                <span>Individual Item</span>
              </Button>
              <Button
                variant={addMode === "plate" ? "default" : "outline"}
                className="flex-1 h-auto py-4 flex-col gap-2"
                onClick={() => setAddMode("plate")}
              >
                <Utensils className="h-6 w-6" />
                <span>Add to Plate</span>
              </Button>
            </div>

            {addMode === "plate" && (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                <div className="space-y-2">
                  <Label>Choose Plate</Label>
                  <Select value={existingPlate} onValueChange={setExistingPlate}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select existing plate" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">+ Create New Plate</SelectItem>
                      {plates.map(p => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {existingPlate === "new" && (
                  <div className="space-y-2">
                    <Label htmlFor="plate-name">New Plate Name</Label>
                    <Input
                      id="plate-name"
                      placeholder="e.g. My Lunch, John's Plate"
                      value={plateName}
                      onChange={e => setPlateName(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedItem(null)}>Cancel</Button>
            <Button onClick={handleAddToCart}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {!loading && filteredItems.length === 0 && (
        <div className="text-center py-20 bg-card/20 rounded-2xl border border-dashed border-border mt-8">
          <div className="bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <Search className="h-8 w-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold">No items found</h3>
          <p className="text-muted-foreground">Try adjusting your search to find what you're looking for.</p>
          <Button variant="link" onClick={() => setSearchQuery("")} className="mt-2">Clear search</Button>
        </div>
      )}
    </div>
  );
}
