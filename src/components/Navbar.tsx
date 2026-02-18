import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { Button } from "@/components/ui/button";
import { Coffee, ShoppingCart, LogOut, ChefHat, CreditCard, Monitor, Settings, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Navbar() {
  const { user, role, signOut } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-card/80 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg hero-gradient">
            <Coffee className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-display text-xl font-bold">Cafe</span>
        </Link>

        <nav className="flex items-center gap-2">

          {user ? (
            <>
              {(role === "customer" || !role) && (
                <>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/menu">Menu</Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/my-orders">My Orders</Link>
                  </Button>
                  <Button variant="ghost" size="sm" className="relative" asChild>
                    <Link to="/cart">
                      <ShoppingCart className="h-4 w-4" />
                      {itemCount > 0 && (
                        <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                          {itemCount}
                        </Badge>
                      )}
                    </Link>
                  </Button>
                </>
              )}
              {role === "chef" && (
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/chef"><ChefHat className="h-4 w-4 mr-1" /> Kitchen</Link>
                </Button>
              )}
              {role === "cashier" && (
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/cashier"><CreditCard className="h-4 w-4 mr-1" /> Cashier</Link>
                </Button>
              )}
              {role === "admin" && (
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/admin"><Settings className="h-4 w-4 mr-1" /> Admin</Link>
                </Button>
              )}
              <Button variant="ghost" size="sm" asChild>
                <Link to="/profile"><User className="h-4 w-4 mr-1" /> Profile</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/order-status"><Monitor className="h-4 w-4 mr-1" /> Status</Link>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { signOut(); navigate("/"); }}>
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <Button size="sm" asChild>
              <Link to="/auth">Sign In</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
