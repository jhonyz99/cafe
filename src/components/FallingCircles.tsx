import React, { useMemo } from 'react';

interface FallingCirclesProps {
    count?: number;
    color?: string;
    minSize?: number;
    maxSize?: number;
}

export const FallingCircles: React.FC<FallingCirclesProps> = ({
    count = 20,
    color = 'bg-primary/20',
    minSize = 4,
    maxSize = 12,
}) => {
    const circles = useMemo(() => {
        return Array.from({ length: count }).map((_, i) => ({
            id: i,
            left: `${Math.random() * 100}%`,
            size: `${Math.random() * (maxSize - minSize) + minSize}px`,
            duration: `${Math.random() * 10 + 10}s`,
            delay: `-${Math.random() * 20}s`,
            opacity: Math.random() * 0.5 + 0.1,
        }));
    }, [count, minSize, maxSize]);

    return (
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
            {circles.map((circle) => (
                <div
                    key={circle.id}
                    className={`absolute rounded-full ${color} animate-fall`}
                    style={{
                        left: circle.left,
                        width: circle.size,
                        height: circle.size,
                        animationDuration: circle.duration,
                        animationDelay: circle.delay,
                        opacity: circle.opacity,
                        top: '-20px',
                    }}
                />
            ))}
        </div>
    );
};
