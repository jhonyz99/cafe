import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Coffee, ChefHat, CreditCard, Monitor } from "lucide-react";
import { ImageSlider } from "@/components/ImageSlider";
import { io } from "socket.io-client";
import api from "@/lib/api";
import heroImage from "@/assets/hero-food.jpg";

export default function Index() {
  const [sliderImages, setSliderImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSliderImages = async () => {
    try {
      const { data } = await api.get("/settings/home-slider-images");
      if (data && data.value && Array.isArray(data.value) && data.value.length > 0) {
        setSliderImages(data.value);
      } else {
        setSliderImages([heroImage]);
      }
    } catch (error) {
      console.error("Failed to fetch slider images", error);
      setSliderImages([heroImage]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSliderImages();

    const socket = io(import.meta.env.VITE_API_URL?.replace('/api', '') || window.location.origin);

    socket.on("setting_update", (data: { key: string; value: any }) => {
      if (data.key === "home-slider-images") {
        if (data.value && Array.isArray(data.value) && data.value.length > 0) {
          setSliderImages(data.value);
        } else {
          setSliderImages([heroImage]);
        }
      }
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative overflow-hidden h-[70vh] md:h-[80vh]">
        <div className="absolute inset-0">
          {!loading && <ImageSlider images={sliderImages} />}
          <div className="absolute inset-0 bg-gradient-to-r from-foreground/80 to-foreground/40 pointer-events-none" />
        </div>
        <div className="relative container h-full flex items-center">
          <div className="max-w-xl">
            <h1 className="font-display text-5xl md:text-6xl font-bold text-background mb-4 animate-slide-up">
              It's not just food,<br />
              It's an <span className="text-primary">experience.</span>
            </h1>
            <p className="text-background/80 text-lg mb-8 animate-fade-in">
              Order your favorite drinks and meals, track your order in real-time, and enjoy fresh food from our kitchen.
            </p>
            <div className="flex gap-4 animate-fade-in">
              <Button size="lg" asChild>
                <Link to="/menu">View Menu</Link>
              </Button>
              <Button size="lg" className="bg-gradient-to-r from-primary to-transparent border-0 text-white hover:opacity-90" asChild>
                <Link to="/auth">Sign In</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container py-20">
        <h2 className="text-3xl font-bold text-center mb-12">How it works</h2>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            { icon: Coffee, title: "Browse & Order", desc: "Pick your favorites from our daily menu — single items or full plates." },
            { icon: CreditCard, title: "Pay Your Way", desc: "Use any available payment method or pay cash at the counter." },
            { icon: Monitor, title: "Track & Pickup", desc: "Watch the status screen and hear your order number when it's ready!" },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="text-center p-8 rounded-2xl bg-card card-shadow hover:card-hover-shadow transition-shadow">
              <div className="mx-auto mb-4 h-14 w-14 rounded-xl hero-gradient flex items-center justify-center">
                <Icon className="h-7 w-7 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-semibold mb-2">{title}</h3>
              <p className="text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Staff CTA */}
      <section className="bg-muted py-16">
        <div className="container text-center">
          <h2 className="text-2xl font-bold mb-4">Staff Access</h2>
          <p className="text-muted-foreground mb-6">Chef or Cashier? Sign in to manage your dashboard.</p>
          <div className="flex justify-center gap-4">
            <Button variant="secondary" asChild>
              <Link to="/auth"><ChefHat className="mr-2 h-4 w-4" /> Chef Login</Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/auth"><CreditCard className="mr-2 h-4 w-4" /> Cashier Login</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
