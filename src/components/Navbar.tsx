import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { Button } from "@/components/ui/button";
import { Coffee, ShoppingCart, LogOut, ChefHat, CreditCard, Monitor, Settings, User, Sun, Moon } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";

export default function Navbar() {
  const { user, role, signOut } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const stored = localStorage.getItem('theme');
      if (stored === 'dark' || stored === 'light') return stored;
      return 'light'; // Always default to light mode on first load
    } catch (e) {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      const root = document.documentElement;
      if (theme === 'dark') root.classList.add('dark'); else root.classList.remove('dark');
      localStorage.setItem('theme', theme);
    } catch (e) {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-card/80 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg hero-gradient">
            <Coffee className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-display text-xl font-bold">Cafe</span>
        </Link>

        <nav className="hidden md:flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          <Button variant="ghost" size="sm" asChild>
            <Link to="/menu">Menu</Link>
          </Button>

          {user ? (
            <>
              {(role === "customer" || !role) && (
                <>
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
              {(role === "chef" || role === "cashier" || role === "admin") && (
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/analytics">📊 Analytics</Link>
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

        <div className="md:hidden flex items-center">
          <button
            aria-label="Toggle menu"
            onClick={() => setMobileOpen(v => !v)}
            className="p-2 rounded-md hover:bg-card/20"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={mobileOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
            </svg>
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden absolute top-full right-4 mt-2 w-56 bg-card/95 rounded-lg shadow-lg z-50 p-3">
            <div className="flex flex-col gap-2">
              <button onClick={toggleTheme} className="text-left p-2 rounded hover:bg-card/10">{theme === 'dark' ? 'Light' : 'Dark'} Mode</button>
              <a href="/menu" className="p-2 rounded hover:bg-card/10">Menu</a>
              {user ? (
                <>
                  {(role === 'customer' || !role) && <a href="/my-orders" className="p-2 rounded hover:bg-card/10">My Orders</a>}
                  <a href="/cart" className="p-2 rounded hover:bg-card/10">Cart {itemCount > 0 && <span className="ml-2 inline-block bg-primary text-primary-foreground rounded-full px-2 text-xs">{itemCount}</span>}</a>
                  {role === 'chef' && <a href="/chef" className="p-2 rounded hover:bg-card/10">Kitchen</a>}
                  {role === 'cashier' && <a href="/cashier" className="p-2 rounded hover:bg-card/10">Cashier</a>}
                  {(role === 'chef' || role === 'cashier' || role === 'admin') && <a href="/analytics" className="p-2 rounded hover:bg-card/10">Analytics</a>}
                  {role === 'admin' && <a href="/admin" className="p-2 rounded hover:bg-card/10">Admin</a>}
                  <a href="/profile" className="p-2 rounded hover:bg-card/10">Profile</a>
                  <a href="/order-status" className="p-2 rounded hover:bg-card/10">Status</a>
                  <button onClick={() => { signOut(); navigate('/'); }} className="text-left p-2 rounded hover:bg-card/10">Sign Out</button>
                </>
              ) : (
                <a href="/auth" className="p-2 rounded hover:bg-card/10">Sign In</a>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
