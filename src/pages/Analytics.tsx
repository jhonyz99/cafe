import { useEffect, useMemo, useState } from "react";
import api from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, BarChart, Bar } from "recharts";

export default function Analytics() {
  const [orders, setOrders] = useState<any[]>([]);
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [range, setRange] = useState<"daily" | "weekly" | "monthly">("daily");
  const [specificDate, setSpecificDate] = useState<string>("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: ordersData } = await api.get("/orders");
        setOrders(ordersData);
      } catch (err) {
        console.error("Failed to fetch orders for analytics", err);
      }
      try {
        const { data: menuData } = await api.get("/menu");
        setMenuItems(menuData);
      } catch (err) {
        console.error("Failed to fetch menu for analytics", err);
      }
    };
    fetchData();
  }, []);

  const dailyData = useMemo(() => {
    const days = 14; // last 14 days
    const arr: any[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      arr.push({ date: d, label: d.toLocaleDateString(), count: 0, revenue: 0 });
    }
    orders.forEach(o => {
      const created = new Date(o.created_at);
      created.setHours(0,0,0,0);
      const idx = arr.findIndex(x => x.date.getTime() === created.getTime());
      if (idx >= 0) {
        arr[idx].count += 1;
        arr[idx].revenue += Number(o.total_price || 0);
      }
    });
    return arr.map(a => ({ label: a.label, orders: a.count, revenue: Math.round(a.revenue * 100) / 100 }));
  }, [orders]);

  const weeklyData = useMemo(() => {
    const weeks = 12;
    const now = new Date();
    const arr: any[] = [];
    for (let i = weeks - 1; i >= 0; i--) {
      const start = new Date();
      start.setDate(now.getDate() - i * 7);
      start.setHours(0,0,0,0);
      const label = `W-${start.toLocaleDateString()}`;
      arr.push({ start: start.getTime(), label, count: 0 });
    }
    orders.forEach(o => {
      const created = new Date(o.created_at).getTime();
      for (let i = 0; i < arr.length; i++) {
        const start = arr[i].start;
        const end = start + 7 * 24 * 60 * 60 * 1000;
        if (created >= start && created < end) {
          arr[i].count += 1;
          break;
        }
      }
    });
    return arr.map(a => ({ label: a.label, orders: a.count }));
  }, [orders]);

  const monthlyData = useMemo(() => {
    const months = 12;
    const arr: any[] = [];
    const now = new Date();
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = `${d.getFullYear()}-${d.getMonth() + 1}`;
      arr.push({ year: d.getFullYear(), month: d.getMonth(), label, count: 0 });
    }
    orders.forEach(o => {
      const d = new Date(o.created_at);
      const idx = arr.findIndex(x => x.year === d.getFullYear() && x.month === d.getMonth());
      if (idx >= 0) arr[idx].count += 1;
    });
    return arr.map(a => ({ label: a.label, orders: a.count }));
  }, [orders]);

  const popularMenu = useMemo(() => {
    const map: Record<string, number> = {};
    orders.forEach(o => {
      (o.items || []).forEach((it: any) => {
        const id = it.menu_item_id?._id || it.menu_item_id;
        const qty = it.quantity || 1;
        map[id] = (map[id] || 0) + qty;
      });
    });
    const arr = Object.keys(map).map(id => ({ id, count: map[id], name: menuItems.find(m => m._id === id)?.name || String(id) }));
    arr.sort((a,b) => b.count - a.count);
    return arr.slice(0,10);
  }, [orders, menuItems]);

  const dataToShow = range === 'daily' ? dailyData : range === 'weekly' ? weeklyData : monthlyData;

  const totals = useMemo(() => {
    // compute totals based on selected range or specific date
    let start: Date | null = null;
    let end: Date | null = null;
    const now = new Date();
    if (range === 'daily') {
      start = new Date(); start.setHours(0,0,0,0);
      end = new Date(start); end.setDate(start.getDate()+1);
    } else if (range === 'weekly') {
      end = new Date(); end.setHours(23,59,59,999);
      start = new Date(); start.setDate(end.getDate()-6); start.setHours(0,0,0,0);
    } else if (range === 'monthly') {
      end = new Date(); end.setHours(23,59,59,999);
      start = new Date(); start.setDate(end.getDate()-29); start.setHours(0,0,0,0);
    }
    if (range === 'specific' && specificDate) {
      start = new Date(specificDate); start.setHours(0,0,0,0);
      end = new Date(start); end.setDate(start.getDate()+1);
    }

    if (!start || !end) return { orders: 0, revenue: 0 };

    const filtered = orders.filter(o => {
      const t = new Date(o.created_at).getTime();
      return t >= start!.getTime() && t < end!.getTime();
    });
    const totalOrders = filtered.length;
    const totalRevenue = filtered.reduce((s: number, o: any) => s + Number(o.total_price || 0), 0);
    return { orders: totalOrders, revenue: Math.round(totalRevenue * 100) / 100 };
  }, [orders, range, specificDate]);

  const COLORS = ["#4f46e5", "#06b6d4", "#f59e0b", "#ef4444", "#10b981", "#8b5cf6", "#ec4899"];

  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold mb-6">📊 Analytics</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Totals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4 w-48">
              <div className="grid grid-cols-2 gap-2 items-end">
                <div>
                  <label className="text-xs text-muted-foreground">Range</label>
                  <Select value={range} onValueChange={(v: any) => setRange(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily (today)</SelectItem>
                      <SelectItem value="weekly">Weekly (last 7 days)</SelectItem>
                      <SelectItem value="monthly">Monthly (last 30 days)</SelectItem>
                      <SelectItem value="specific">Specific day</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {range === 'specific' && (
                  <div>
                    <label className="text-xs text-muted-foreground">Day</label>
                    <input type="date" value={specificDate} onChange={e => setSpecificDate(e.target.value)} className="w-full p-2 rounded border" />
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-card rounded-lg">
                <div className="text-sm text-muted-foreground">Total Orders</div>
                <div className="text-2xl font-bold mt-2">{totals.orders}</div>
              </div>
              <div className="p-4 bg-card rounded-lg">
                <div className="text-sm text-muted-foreground">Total Revenue</div>
                <div className="text-2xl font-bold mt-2">${totals.revenue}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Popular Menu Items</CardTitle>
          </CardHeader>
          <CardContent>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={popularMenu.map((p:any) => ({ name: p.name, value: p.count }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#06b6d4" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue (daily)</CardTitle>
          </CardHeader>
          <CardContent>
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <LineChart data={(dailyData as any[])}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Orders over time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4 w-48">
              <Select value={range} onValueChange={(v: any) => setRange(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily (last 14 days)</SelectItem>
                  <SelectItem value="weekly">Weekly (last 12 weeks)</SelectItem>
                  <SelectItem value="monthly">Monthly (last 12 months)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer>
                <LineChart data={dataToShow as any[]}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="orders" stroke="#4f46e5" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
