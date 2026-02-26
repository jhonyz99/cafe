import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UtensilsCrossed, Volume2 } from "lucide-react";
import { io } from "socket.io-client";

export default function OrderStatus() {
  const [readyOrders, setReadyOrders] = useState<any[]>([]);
  const [preparingOrders, setPreparingOrders] = useState<any[]>([]);
  const [voiceSettings, setVoiceSettings] = useState<Record<string, string>>({});
  const [announcedIds, setAnnouncedIds] = useState<Set<string>>(new Set());
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [audioQueue, setAudioQueue] = useState<any[]>([]);
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);

  const fetchVoiceSettings = async () => {
    try {
      const { data } = await api.get("/settings/voice-settings");
      setVoiceSettings(data.value || {});
    } catch (error) {
      console.error("Failed to fetch voice settings", error);
    }
  };

  const fetchOrders = async () => {
    try {
      const { data } = await api.get("/orders/public/status");
      setReadyOrders(data.filter((o: any) => o.status === "ready"));
      setPreparingOrders(data.filter((o: any) => o.status === "preparing"));
    } catch (error) {
      console.error("Failed to fetch order status", error);
    }
  };

  useEffect(() => {
    fetchVoiceSettings();
    fetchOrders();
    const socket = io(import.meta.env.VITE_API_URL?.replace('/api', '') || window.location.origin);

    socket.on("order_update_public", (data) => {
      console.log("Public order update received:", data);
      fetchOrders();
    });

    socket.on("new_order_public", () => fetchOrders()); // Added sanity listener if needed

    return () => {
      socket.disconnect();
    };
  }, []);

  const playSequence = async (paths: string[]) => {
    console.log("Playing sequence:", paths);
    const getFullUrl = (path: string) => {
      if (!path) return '';
      // If the path is already a full URL, return as-is
      if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) return path;
      const backendUrl = import.meta.env.VITE_API_URL?.replace('/api', '') || window.location.origin || 'http://localhost:5000';
      return `${backendUrl}${path}`;
    };

    for (const path of paths) {
      if (!path) continue;
      await new Promise((resolve) => {
        const audio = new Audio(getFullUrl(path));
        audio.onended = () => {
          console.log("Audio finished:", path);
          resolve(true);
        };
        audio.onerror = (e) => {
          console.error("Audio error:", path, e);
          resolve(false);
        };
        audio.play().catch(err => {
          console.warn("Autoplay blocked or play failed:", err);
          resolve(false);
        });
      });
    }
  };

  // Queue processing
  useEffect(() => {
    const processQueue = async () => {
      if (audioQueue.length === 0 || isProcessingQueue || !isSoundEnabled) return;

      setIsProcessingQueue(true);
      const nextOrder = audioQueue[0];

      console.log("Processing next order in queue:", nextOrder.order_number);

      const sequence: string[] = [];
      if (voiceSettings.prefix) sequence.push(voiceSettings.prefix);
      sequence.push(`/api/voice/tts?text=${encodeURIComponent(nextOrder.order_number)}`);
      if (voiceSettings.suffix) sequence.push(voiceSettings.suffix);

      if (sequence.length > 0) {
        // Repeat 3 times as requested
        for (let i = 0; i < 3; i++) {
          console.log(`Announcing order ${nextOrder.order_number} (Repeat ${i + 1}/3)`);
          await playSequence(sequence);
        }
      } else {
        // Fallback
        if ("speechSynthesis" in window) {
          for (let i = 0; i < 3; i++) {
            const utterance = new SpeechSynthesisUtterance(`Order number ${nextOrder.order_number} is ready!`);
            window.speechSynthesis.speak(utterance);
            // Add a delay for fallback synthesis
            await new Promise(r => setTimeout(r, 2000));
          }
        }
      }

      setAudioQueue(prev => prev.slice(1));
      setIsProcessingQueue(false);
    };

    processQueue();
  }, [audioQueue, isProcessingQueue, isSoundEnabled, voiceSettings]);

  // Add new ready orders to queue
  useEffect(() => {
    if (readyOrders.length > 0) {
      const newReadyOrders = readyOrders.filter(o => !announcedIds.has(o._id));

      if (newReadyOrders.length > 0) {
        console.log("New ready orders detected:", newReadyOrders.map(o => o.order_number));

        setAnnouncedIds(prev => {
          const next = new Set(prev);
          newReadyOrders.forEach(o => next.add(o._id));
          return next;
        });

        setAudioQueue(prev => [...prev, ...newReadyOrders]);
      }
    }
  }, [readyOrders]);

  return (
    <div className="min-h-screen bg-foreground text-background p-8">
      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-3 mb-4">
          <div className="h-12 w-12 rounded-full hero-gradient flex items-center justify-center">
            <UtensilsCrossed className="h-6 w-6 text-primary-foreground" />
          </div>
          <h1 className="font-display text-4xl font-bold">Order Status</h1>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-12 max-w-5xl mx-auto">
        {/* Ready orders */}
        <div>
          <h2 className="text-2xl font-bold mb-6 text-center flex items-center justify-center gap-2">
            <span className="h-3 w-3 rounded-full bg-success" />
            Ready for Pickup
          </h2>
          <div className="grid grid-cols-2 gap-4">
            {readyOrders.map(order => (
              <div
                key={order.order_number}
                className="hero-gradient rounded-xl p-6 text-center"
              >
                <p className="text-sm font-medium opacity-80">Order</p>
                <p className="text-5xl font-display font-bold">#{order.order_number}</p>
                <Badge className="mt-2 bg-background/20 text-background border-0">READY</Badge>
              </div>
            ))}
            {readyOrders.length === 0 && (
              <p className="col-span-2 text-center opacity-50 py-12">No orders ready yet</p>
            )}
          </div>
        </div>

        {/* Preparing orders */}
        <div>
          <h2 className="text-2xl font-bold mb-6 text-center flex items-center justify-center gap-2">
            <span className="h-3 w-3 rounded-full bg-primary" />
            Now Preparing
          </h2>
          <div className="grid grid-cols-2 gap-4">
            {preparingOrders.map(order => (
              <div
                key={order.order_number}
                className="border border-background/20 rounded-xl p-6 text-center"
              >
                <p className="text-sm font-medium opacity-60">Order</p>
                <p className="text-4xl font-display font-bold opacity-80">#{order.order_number}</p>
                <Badge variant="outline" className="mt-2 border-background/30 text-background/70">PREPARING</Badge>
              </div>
            ))}
            {preparingOrders.length === 0 && (
              <p className="col-span-2 text-center opacity-50 py-12">No orders being prepared</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
