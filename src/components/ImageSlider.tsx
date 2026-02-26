import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ImageSliderProps {
    images: string[];
    autoSlide?: boolean;
    autoSlideInterval?: number;
}

export function ImageSlider({
    images,
    autoSlide = true,
    autoSlideInterval = 5000,
}: ImageSliderProps) {
    const [curr, setCurr] = useState(0);

    const prev = () =>
        setCurr((curr) => (curr === 0 ? images.length - 1 : curr - 1));
    const next = () =>
        setCurr((curr) => (curr === images.length - 1 ? 0 : curr + 1));

    useEffect(() => {
        if (!autoSlide) return;
        const slideInterval = setInterval(next, autoSlideInterval);
        return () => clearInterval(slideInterval);
    }, [autoSlide, autoSlideInterval, images.length]);

    if (images.length === 0) return null;

    const backendUrl = import.meta.env.VITE_API_URL?.replace('/api', '') || window.location.origin;

    return (
        <div className="overflow-hidden relative group w-full h-full">
            <div
                className="flex transition-transform ease-out duration-500 w-full h-full"
                style={{ transform: `translateX(-${curr * 100}%)` }}
            >
                {images.map((img, index) => {
                    const isBackendAsset = img.startsWith('/uploads');
                    const isFullUrl = img.startsWith('http') || img.startsWith('data:') || img.startsWith('blob:');
                    const src = isFullUrl ? img : (isBackendAsset ? `${backendUrl}${img}` : img);

                    return (
                        <img
                            key={index}
                            src={src}
                            alt={`Slide ${index}`}
                            className="w-full h-full object-cover shrink-0"
                        />
                    );
                })}
            </div>

            {images.length > 1 && (
                <>
                    <div className="absolute inset-0 flex items-center justify-between p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                            onClick={prev}
                            variant="secondary"
                            size="icon"
                            className="rounded-full bg-white/80 hover:bg-white"
                        >
                            <ChevronLeft className="h-6 w-6" />
                        </Button>
                        <Button
                            onClick={next}
                            variant="secondary"
                            size="icon"
                            className="rounded-full bg-white/80 hover:bg-white"
                        >
                            <ChevronRight className="h-6 w-6" />
                        </Button>
                    </div>

                    <div className="absolute bottom-4 right-0 left-0">
                        <div className="flex items-center justify-center gap-2">
                            {images.map((_, i) => (
                                <div
                                    key={i}
                                    className={`
                    transition-all w-3 h-3 bg-white rounded-full
                    ${curr === i ? "p-1" : "bg-opacity-50"}
                  `}
                                />
                            ))}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
