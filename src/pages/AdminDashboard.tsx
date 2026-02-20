import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Volume2, Upload, Music, Play, CheckCircle2, Users, UserPlus, Trash2, Mail, Shield } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const VOICE_KEYS = [
    { key: "prefix", label: "Prefix (e.g. 'Ticket Number')" },
    { key: "suffix", label: "Suffix (e.g. 'is ready')" }
];

export default function AdminDashboard() {
    const { user, role, loading: authLoading } = useAuth();
    const navigate = useNavigate();
    const [voiceSettings, setVoiceSettings] = useState<Record<string, string>>({});
    const [staff, setStaff] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploadingKey, setUploadingKey] = useState<string | null>(null);

    // Staff Creation State
    const [staffEmail, setStaffEmail] = useState("");
    const [staffPassword, setStaffPassword] = useState("");
    const [staffName, setStaffName] = useState("");
    const [staffRole, setStaffRole] = useState("chef");
    const [creatingStaff, setCreatingStaff] = useState(false);
    const [togglingId, setTogglingId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const { toast } = useToast();

    useEffect(() => {
        if (!authLoading && (!user || role !== "admin")) {
            navigate("/");
            return;
        }
    }, [user, role, authLoading, navigate]);

    useEffect(() => {
        const fetchStaff = async () => {
            try {
                const { data } = await api.get("/auth/staff");
                setStaff(data);
            } catch (error) {
                console.error("Failed to fetch staff", error);
            }
        };

        const fetchSettings = async () => {
            try {
                const { data } = await api.get("/settings/voice-settings");
                setVoiceSettings(data.value || {});
            } catch (error) {
                console.error("Failed to fetch settings", error);
            } finally {
                setLoading(false);
            }
        };

        fetchSettings();
        fetchStaff();
    }, [user, role]);

    const handleCreateStaff = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreatingStaff(true);
        try {
            await api.post("/auth/create-staff", {
                email: staffEmail,
                password: staffPassword,
                full_name: staffName,
                role: staffRole
            });
            toast({ title: "Staff account created!" });
            setStaffEmail("");
            setStaffPassword("");
            setStaffName("");
            // Refresh staff list
            const { data } = await api.get("/auth/staff");
            setStaff(data);
        } catch (error: any) {
            toast({
                title: "Failed to create staff",
                description: error.response?.data?.error || "Error",
                variant: "destructive"
            });
        } finally {
            setCreatingStaff(false);
        }
    };

    const handleToggleActive = async (member: any) => {
        setTogglingId(member.id);
        try {
            await api.patch(`/auth/staff/${member.id}/toggle-active`);
            toast({ title: `${member.full_name} ${member.is_active ? 'disabled' : 'enabled'} successfully` });
            const { data } = await api.get("/auth/staff");
            setStaff(data);
        } catch (error: any) {
            toast({ title: "Failed to update status", description: error.response?.data?.error || "Error", variant: "destructive" });
        } finally {
            setTogglingId(null);
        }
    };

    const handleDeleteStaff = async (member: any) => {
        if (!confirm(`Are you sure you want to permanently delete ${member.full_name}? This cannot be undone.`)) return;
        setDeletingId(member.id);
        try {
            await api.delete(`/auth/staff/${member.id}`);
            toast({ title: `${member.full_name} deleted` });
            setStaff(prev => prev.filter(s => s.id !== member.id));
        } catch (error: any) {
            toast({ title: "Failed to delete", description: error.response?.data?.error || "Error", variant: "destructive" });
        } finally {
            setDeletingId(null);
        }
    };

    const handleFileUpload = async (key: string, file: File) => {
        if (!file) return;
        setUploadingKey(key);

        const formData = new FormData();
        formData.append("file", file);

        try {
            const uploadRes = await api.post("/upload", formData, {
                headers: { "Content-Type": "multipart/form-data" }
            });

            const newSettings = { ...voiceSettings, [key]: uploadRes.data.filePath };
            await api.put("/settings/voice-settings", { value: newSettings });

            setVoiceSettings(newSettings);
            toast({ title: `Audio for '${key}' uploaded successfully!` });
        } catch (error: any) {
            toast({
                title: "Upload failed",
                description: error.response?.data?.error || "Failed to upload audio",
                variant: "destructive"
            });
        } finally {
            setUploadingKey(null);
        }
    };

    const playAudio = (path: string) => {
        const fullPath = `http://localhost:5000${path}`;
        const audio = new Audio(fullPath);
        audio.play();
    };

    if (loading) return (
        <div className="container py-12 text-center text-muted-foreground italic">
            <div className="max-w-4xl mx-auto space-y-4">
                <div className="h-8 w-1/3 mx-auto bg-card/40 rounded animate-pulse" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {[...Array(2)].map((_, i) => (
                        <div key={i} className="p-4 bg-card/50 rounded-md">
                            <div className="h-40 w-full bg-card/40 rounded animate-pulse" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );

    return (
        <div className="container py-8 max-w-4xl">
            <div className="flex flex-col gap-2 mb-8">
                <h1 className="text-4xl font-bold tracking-tight">🛠️ Admin Dashboard</h1>
                <p className="text-muted-foreground">System-wide control and staff management.</p>
            </div>

            <Tabs defaultValue="voice">
                <TabsList className="mb-6">
                    <TabsTrigger value="voice" className="flex items-center gap-2">
                        <Volume2 className="h-4 w-4" /> Voice Settings
                    </TabsTrigger>
                    <TabsTrigger value="staff" className="flex items-center gap-2">
                        <Users className="h-4 w-4" /> Staff Management
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="voice">
                    <Card className="card-shadow border-none bg-card/50 backdrop-blur-sm">
                        <CardHeader>
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-primary/10 rounded-lg">
                                    <Volume2 className="h-6 w-6 text-primary" />
                                </div>
                                <div>
                                    <CardTitle className="text-2xl">Custom Voice Data</CardTitle>
                                    <CardDescription>Upload audio files (MP3/WAV) for each component of the announcement.</CardDescription>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-8">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {VOICE_KEYS.map(({ key, label }) => (
                                    <div key={key} className="space-y-2 p-4 rounded-xl border bg-background/50 relative group">
                                        <div className="flex items-center justify-between mb-2">
                                            <Label htmlFor={key} className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">{label}</Label>
                                            {voiceSettings[key] && (
                                                <CheckCircle2 className="h-4 w-4 text-success" />
                                            )}
                                        </div>

                                        <div className="flex gap-2">
                                            <div className="relative flex-1">
                                                <Input
                                                    id={key}
                                                    type="file"
                                                    accept="audio/*"
                                                    className="hidden"
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (file) handleFileUpload(key, file);
                                                    }}
                                                />
                                                <Button
                                                    variant="outline"
                                                    className="w-full flex items-center gap-2 border-dashed h-20 hover:border-primary hover:bg-primary/5 transition-all"
                                                    onClick={() => document.getElementById(key)?.click()}
                                                    disabled={uploadingKey === key}
                                                >
                                                    {uploadingKey === key ? (
                                                        <span className="animate-pulse">Uploading...</span>
                                                    ) : (
                                                        <>
                                                            <Upload className="h-4 w-4 text-muted-foreground" />
                                                            <span className="text-xs">{voiceSettings[key] ? "Change Audio" : "Upload Voice"}</span>
                                                        </>
                                                    )}
                                                </Button>
                                            </div>

                                            {voiceSettings[key] && (
                                                <Button
                                                    variant="secondary"
                                                    size="icon"
                                                    className="h-20 w-12 rounded-xl"
                                                    onClick={() => playAudio(voiceSettings[key])}
                                                >
                                                    <Play className="h-5 w-5 fill-current" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="mt-8 bg-muted/30 border-none">
                        <CardHeader className="pb-2">
                            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                                <Music className="h-4 w-4" />
                                <span>Announcement Logic</span>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <p className="text-xs text-muted-foreground">
                                The system combines your custom recordings with automated Amharic voice for numbers: <br />
                                <code className="bg-background px-2 py-1 rounded inline-block mt-2 text-primary">
                                    [Custom Prefix] + [Automated Amharic Number] + [Custom Suffix]
                                </code>
                            </p>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="staff">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* Creation Form */}
                        <Card className="card-shadow h-fit border-none bg-card/50 backdrop-blur-sm">
                            <CardHeader>
                                <div className="flex items-center gap-2">
                                    <UserPlus className="h-5 w-5 text-primary" />
                                    <CardTitle>Create Staff Account</CardTitle>
                                </div>
                                <CardDescription>Add a new Chef or Cashier to the system.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handleCreateStaff} className="space-y-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="staff-name">Full Name</Label>
                                        <Input id="staff-name" value={staffName} onChange={e => setStaffName(e.target.value)} required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="staff-email">Email</Label>
                                        <Input id="staff-email" type="email" value={staffEmail} onChange={e => setStaffEmail(e.target.value)} required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="staff-password">Password</Label>
                                        <Input id="staff-password" type="password" value={staffPassword} onChange={e => setStaffPassword(e.target.value)} required minLength={6} />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="staff-role">Role</Label>
                                        <Select value={staffRole} onValueChange={setStaffRole}>
                                            <SelectTrigger id="staff-role">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="chef">Chef</SelectItem>
                                                <SelectItem value="cashier">Cashier</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <Button type="submit" className="w-full" disabled={creatingStaff}>
                                        {creatingStaff ? "Creating..." : "Create Account"}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>

                        {/* Staff List */}
                        <div className="lg:col-span-2 space-y-4">
                            <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
                                <Shield className="h-5 w-5 text-primary" /> Active Staff members ({staff.length})
                            </h2>
                            {staff.length === 0 && (
                                <p className="text-muted-foreground text-sm italic py-8 border rounded-lg border-dashed text-center">No staff accounts found.</p>
                            )}
                            <div className="grid gap-4">
                                {staff.map(member => (
                                    <Card key={member.id} className={`card-shadow border-none transition-opacity ${member.is_active === false ? 'opacity-60' : 'bg-card/30'}`}>
                                        <CardContent className="p-4 flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-4 flex-1 min-w-0">
                                                <div className={`h-10 w-10 rounded-full flex items-center justify-center text-primary-foreground font-bold shrink-0 ${member.is_active === false ? 'bg-muted' : 'hero-gradient'}`}>
                                                    {member.full_name?.charAt(0)}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-bold truncate">{member.full_name}</p>
                                                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
                                                        <span className="flex items-center gap-1 truncate"><Mail className="h-3 w-3 shrink-0" /> {member.email}</span>
                                                        <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-tighter h-4">
                                                            {member.role}
                                                        </Badge>
                                                        <Badge variant={member.is_active === false ? 'destructive' : 'secondary'} className="text-[10px] h-4">
                                                            {member.is_active === false ? 'Disabled' : 'Active'}
                                                        </Badge>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <Switch
                                                    checked={member.is_active !== false}
                                                    onCheckedChange={() => handleToggleActive(member)}
                                                    disabled={togglingId === member.id}
                                                    title={member.is_active !== false ? 'Disable account' : 'Enable account'}
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="text-destructive hover:bg-destructive/10"
                                                    onClick={() => handleDeleteStaff(member)}
                                                    disabled={deletingId === member.id}
                                                    title="Delete account"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}

// Old simpler version of the dashboard removed below:
/*
    return (
        <div className="container py-8 max-w-4xl">
            <div className="flex flex-col gap-2 mb-8">
                <h1 className="text-4xl font-bold tracking-tight">🛠️ Admin Dashboard</h1>
                <p className="text-muted-foreground">Manage custom voice data for the order announcement system.</p>
            </div>
...
*/

