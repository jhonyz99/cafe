import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/hooks/useCart";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, ShoppingCart } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";
import type { Tables } from "@/integrations/supabase/types";

type MenuItem = Tables<"menu_items">;

export default function CustomerMenu() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { addItem, itemCount } = useCart();
  const { toast } = useToast();

  useEffect(() => {
    supabase
      .from("menu_items")
      .select("*")
      .eq("is_available", true)
      .order("category")
      .then(({ data }) => {
        setItems(data ?? []);
        setLoading(false);
      });
  }, []);

  const categories = [...new Set(items.map(i => i.category))];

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

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <div className="h-48 bg-muted rounded-t-lg" />
              <CardContent className="p-4 space-y-2">
                <div className="h-5 bg-muted rounded w-2/3" />
                <div className="h-4 bg-muted rounded w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        categories.map(cat => (
          <div key={cat} className="mb-10">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <span className="h-1 w-8 rounded-full hero-gradient inline-block" />
              {cat}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {items.filter(i => i.category === cat).map(item => (
                <Card key={item.id} className="overflow-hidden card-shadow hover:card-hover-shadow transition-shadow group">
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
                        addItem(item);
                        toast({ title: `${item.name} added to cart` });
                      }}
                    >
                      <Plus className="mr-1 h-4 w-4" /> Add to Cart
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ))
      )}

      {!loading && items.length === 0 && (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-lg">No menu items available right now.</p>
        </div>
      )}
    </div>
  );
}
