import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

interface RoleProtectedRouteProps {
    children: ReactNode;
    allowedRoles: Array<"customer" | "chef" | "cashier" | "admin">;
}

export const RoleProtectedRoute = ({ children, allowedRoles }: RoleProtectedRouteProps) => {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/auth" replace />;
    }

    // If user has no role at all, something is wrong with the account data
    if (!user.role) {
        console.warn("User has no role defined:", user.id);
        return <Navigate to="/" replace />;
    }

    // Check if role is explicitly allowed for this route
    const isAllowed = allowedRoles.includes(user.role);

    if (!isAllowed) {
        console.warn(`Access denied for role: ${user.role}. Allowed: ${allowedRoles}`);
        return <Navigate to="/" replace />;
    }

    return <>{children}</>;
};

export default RoleProtectedRoute;
