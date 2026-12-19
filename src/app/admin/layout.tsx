"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, logout, user, checkAuthStatus } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const verifyAuth = async () => {
      try {
        const isAuth = await checkAuthStatus();
        if (!isAuth) {
          router.push("/adminlogin");
        }
      } catch {
        router.push("/adminlogin");
      } finally {
        setIsLoading(false);
      }
    };

    verifyAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  if (isLoading || !isAuthenticated) {
    return null;
  }

  const handleLogout = () => {
    logout();
    router.push("/adminlogin");
  };

  return (
    <div className="min-h-dvh bg-gray-50">
      <header className="sticky top-0 z-30 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-gray-900">Q&amp;A admin</p>
            <p className="truncate text-xs text-gray-500">{user?.email}</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/topQuestion" target="_blank">
              <ExternalLink className="h-4 w-4" />
              <span className="hidden sm:inline">Top questions screen</span>
              <span className="sm:hidden">Screen</span>
            </Link>
          </Button>
          <Button onClick={handleLogout} variant="ghost" size="sm">
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Log out</span>
          </Button>
        </div>
      </header>
      {children}
    </div>
  );
}
