import React, { useEffect, useRef } from 'react';

interface DotGridProps {
    dotSize?: number;
    gap?: number;
    dotColor?: string;
    showGradient?: boolean;
    showMask?: boolean;
    // Highlight (reveal) settings
    highlightEnabled?: boolean;
    highlightDotSize?: number;
    highlightColor?: string;
    highlightRadius?: number;
}

export const DotGrid: React.FC<DotGridProps> = ({
    dotSize = 2,
    gap = 20,
    dotColor = 'hsl(var(--primary) / 0.12)',
    showGradient = true,
    showMask = false,
    highlightEnabled = true,
    highlightDotSize,
    highlightColor = 'hsl(var(--primary) / 0.28)',
    highlightRadius = 180,
}) => {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleMouseMove = (e: MouseEvent) => {
            const rect = container.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            container.style.setProperty('--mouse-x', `${x}px`);
            container.style.setProperty('--mouse-y', `${y}px`);
        };

        // Listen on window so pointer-events:none on the element doesn't block events
        window.addEventListener('mousemove', handleMouseMove);
        return () => window.removeEventListener('mousemove', handleMouseMove);
    }, []);

    const style: React.CSSProperties = {
        backgroundColor: `hsl(var(--background))`,
        backgroundImage: `radial-gradient(circle, ${dotColor} ${dotSize}px, transparent ${dotSize}px)`,
        backgroundSize: `${gap}px ${gap}px`,
    };

    if (showMask) {
        const mask = `radial-gradient(circle at var(--mouse-x, 50%) var(--mouse-y, 50%), black 0%, transparent 400px)`;
        (style as any).maskImage = mask;
        (style as any).WebkitMaskImage = mask;
    }

    return (
        <div
            ref={containerRef}
            className="fixed inset-0 overflow-hidden pointer-events-none"
            style={{ ...style, zIndex: 0 } as React.CSSProperties}
        >
            {showGradient && (
                <div className="absolute inset-0 bg-gradient-to-tr from-background/10 via-transparent to-background/10" />
            )}

            {/* Highlight overlay: reveals brighter/larger dots around cursor */}
            {highlightEnabled && (
                <div
                    aria-hidden
                    className="absolute inset-0 pointer-events-none"
                    style={{
                        backgroundImage: `radial-gradient(circle, ${highlightColor} ${
                            (highlightDotSize ?? (dotSize * 2))
                        }px, transparent ${(highlightDotSize ?? (dotSize * 2))}px)`,
                        backgroundSize: `${gap}px ${gap}px`,
                        maskImage: `radial-gradient(circle at var(--mouse-x, 50%) var(--mouse-y, 50%), black 0%, transparent ${highlightRadius}px)`,
                        WebkitMaskImage: `radial-gradient(circle at var(--mouse-x, 50%) var(--mouse-y, 50%), black 0%, transparent ${highlightRadius}px)`,
                        transition: 'opacity 120ms linear',
                    } as React.CSSProperties}
                />
            )}
        </div>
    );
};
