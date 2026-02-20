import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { User, Mail, Lock, Save, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Profile() {
    const { user, updateProfile, loading: authLoading } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();

    const [fullName, setFullName] = useState(user?.full_name || "");
    const [email, setEmail] = useState(user?.email || "");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (password && password !== confirmPassword) {
            return toast({
                title: "Error",
                description: "Passwords do not match",
                variant: "destructive",
            });
        }

        setSaving(true);
        const { error } = await updateProfile({
            full_name: fullName,
            email: email,
            ...(password ? { password } : {}),
        });
        setSaving(false);

        if (error) {
            toast({
                title: "Update Failed",
                description: error,
                variant: "destructive",
            });
        } else {
            toast({
                title: "Success",
                description: "Profile updated successfully",
            });
            setPassword("");
            setConfirmPassword("");
        }
    };

    useEffect(() => {
        // Redirect unauthenticated users to sign-in
        if (!authLoading && !user) {
            navigate('/auth');
        }
    }, [user, authLoading, navigate]);

    useEffect(() => {
        // Update local form state when user is loaded
        setFullName(user?.full_name || '');
        setEmail(user?.email || '');
    }, [user]);

    return (
        <div className="container max-w-2xl py-12 px-4 min-h-[calc(100vh-4rem)] bg-muted/30">
            <Button variant="ghost" className="mb-6 gap-2" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-4 w-4" /> Back
            </Button>

            <Card className="card-shadow border-none bg-card/50 backdrop-blur-sm">
                <CardHeader>
                    <div className="flex items-center gap-3">
                        <div className="h-12 w-12 rounded-full hero-gradient flex items-center justify-center text-primary-foreground">
                            <User className="h-6 w-6" />
                        </div>
                        <div>
                            <CardTitle className="text-2xl">My Profile</CardTitle>
                            <CardDescription>Manage your account settings and credentials</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="full_name" className="flex items-center gap-2">
                                    <User className="h-4 w-4 text-muted-foreground" /> Full Name
                                </Label>
                                <Input
                                    id="full_name"
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    placeholder="Enter your full name"
                                    className="bg-background/50 border-muted"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="email" className="flex items-center gap-2">
                                    <Mail className="h-4 w-4 text-muted-foreground" /> Email Address
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="your@email.com"
                                    className="bg-background/50 border-muted"
                                    required
                                />
                            </div>

                            <div className="pt-4 border-t border-muted">
                                <h3 className="text-sm font-medium text-muted-foreground mb-4">Change Password (Optional)</h3>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label htmlFor="pass" className="flex items-center gap-2">
                                            <Lock className="h-4 w-4 text-muted-foreground" /> New Password
                                        </Label>
                                        <Input
                                            id="pass"
                                            type="password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="••••••••"
                                            className="bg-background/50 border-muted"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="confirm" className="flex items-center gap-2">
                                            <Lock className="h-4 w-4 text-muted-foreground" /> Confirm New Password
                                        </Label>
                                        <Input
                                            id="confirm"
                                            type="password"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            placeholder="••••••••"
                                            className="bg-background/50 border-muted"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <Button type="submit" className="w-full gap-2 hero-gradient border-none" disabled={saving}>
                            <Save className="h-4 w-4" />
                            {saving ? "Saving Changes..." : "Save Profile"}
                        </Button>
                    </form>
                </CardContent>
                <CardFooter className="flex flex-col items-center border-t border-muted bg-muted/20 py-4 gap-2">
                    <p className="text-xs text-muted-foreground flex flex-col sm:flex-row sm:items-center sm:gap-4">
                            <span>Account Role: <span className="uppercase font-bold text-primary">{user?.role}</span></span>
                            <span>Loyalty Points: <span className="font-semibold">{user?.points ?? 0}</span></span>
                        </p>
                </CardFooter>
            </Card>
        </div>
    );
}
