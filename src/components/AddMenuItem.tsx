import { useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Upload, Plus } from "lucide-react";

export default function AddMenuItem({ onItemAdded }: { onItemAdded: () => void }) {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [price, setPrice] = useState("");
    const [category, setCategory] = useState("");
    const [ingredients, setIngredients] = useState("");
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const { toast } = useToast();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name || !price || !category) {
            toast({ title: "Please fill in required fields", variant: "destructive" });
            return;
        }

        setUploading(true);
        try {
            let imageUrl = "";
            if (imageFile) {
                const formData = new FormData();
                formData.append("file", imageFile);
                const { data } = await api.post("/upload", formData, {
                    headers: { "Content-Type": "multipart/form-data" },
                });
                const backendUrl = import.meta.env.VITE_API_URL?.replace('/api', '') || window.location.origin;
                imageUrl = `${backendUrl}${data.filePath}`;
            }

            await api.post("/menu", {
                name,
                description,
                price: parseFloat(price),
                category,
                ingredients: ingredients.split(",").map(i => i.trim()).filter(Boolean),
                image_url: imageUrl,
            });

            toast({ title: "Menu item added successfully!" });
            onItemAdded();

            // Reset form
            setName("");
            setDescription("");
            setPrice("");
            setCategory("");
            setIngredients("");
            setImageFile(null);
        } catch (error: any) {
            toast({ title: "Error adding item", description: error.response?.data?.error || "Failed", variant: "destructive" });
        }
        setUploading(false);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4 border p-4 rounded-lg bg-card card-shadow">
            <h3 className="text-lg font-semibold">Add New Item</h3>

            <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="name">Name *</Label>
                    <Input id="name" value={name} onChange={e => setName(e.target.value)} required />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="category">Category *</Label>
                    <Input id="category" value={category} onChange={e => setCategory(e.target.value)} placeholder="e.g. Mains, Drinks" required />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="price">Price ($) *</Label>
                    <Input id="price" type="number" step="0.01" value={price} onChange={e => setPrice(e.target.value)} required />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="image">Image (Optional)</Label>
                    <div className="flex items-center gap-2">
                        <Input id="image" type="file" accept="image/*" onChange={e => setImageFile(e.target.files?.[0] ?? null)} />
                        {imageFile && <Upload className="h-4 w-4 text-success" />}
                    </div>
                </div>
            </div>

            <div className="space-y-2">
                <Label htmlFor="description">Description (Optional)</Label>
                <Textarea id="description" value={description} onChange={e => setDescription(e.target.value)} />
            </div>

            <div className="space-y-2">
                <Label htmlFor="ingredients">Ingredients (comma separated, Optional)</Label>
                <Input id="ingredients" value={ingredients} onChange={e => setIngredients(e.target.value)} placeholder="e.g. Chicken, Rice, Spices" />
            </div>

            <Button type="submit" disabled={uploading} className="w-full">
                {uploading ? "Adding..." : <><Plus className="mr-2 h-4 w-4" /> Add Item</>}
            </Button>
        </form>
    );
}
