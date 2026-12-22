"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { IconAlert, IconBed, IconLogout, IconMail, IconSettings } from "@/components/icons";
import { Button, ErrorState, SkeletonBlock, cn } from "@/components/ui";
import { api } from "@/lib/client";
import { useResource } from "@/lib/hooks";

type Me = { user: { id: number; email: string; name: string }; newRequests: number };

const AdminContext = createContext<{ newRequests: number; refresh: () => void }>({ newRequests: 0, refresh: () => undefined });
export const useAdmin = () => useContext(AdminContext);

const NAV = [
  { href: "/admin/demandes", label: "Demandes", icon: IconMail },
  { href: "/admin/chambres", label: "Chambres", icon: IconBed },
  { href: "/admin/annonces", label: "Annonces", icon: IconAlert },
  { href: "/admin/reglages", label: "Réglages", icon: IconSettings },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const me = useResource<Me>("/api/admin/me");
  const { reload } = me;
  const [leaving, setLeaving] = useState(false);

  // Le compteur de nouvelles demandes se met à jour tout seul
  useEffect(() => {
    const timer = window.setInterval(() => void reload(true), 60_000);
    return () => window.clearInterval(timer);
  }, [reload]);

  const refresh = useCallback(() => void reload(true), [reload]);
  const value = useMemo(() => ({ newRequests: me.data?.newRequests ?? 0, refresh }), [me.data, refresh]);

  async function logout() {
    setLeaving(true);
    await api("/api/admin/logout", { method: "POST" }).catch(() => null);
    router.replace("/admin/connexion");
  }

  if (me.error && !me.data) {
    return (
      <main className="admin-shell grid min-h-screen place-items-center p-6">
        <ErrorState message={me.error} onRetry={() => void reload()} />
      </main>
    );
  }
  if (!me.data) {
    return (
      <main className="admin-shell min-h-screen p-6">
        <div className="mx-auto max-w-5xl space-y-4">
          <SkeletonBlock className="h-16 rounded-2xl" />
          <SkeletonBlock className="h-64 rounded-2xl" />
        </div>
      </main>
    );
  }

  return (
    <AdminContext.Provider value={value}>
      <div className="admin-shell min-h-screen">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
            <Link href="/admin/demandes" className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-hotel-femi.png" alt="" className="h-10 w-10 object-contain" />
              <span>
                <span className="block font-display text-lg font-semibold leading-tight text-ink">Hotel Fêmi</span>
                <span className="block text-[0.68rem] font-bold uppercase tracking-[0.16em] text-muted">Administration</span>
              </span>
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <a href="/" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">Voir le site</a>
              <Button size="sm" loading={leaving} icon={<IconLogout width={14} height={14} />} onClick={logout}>
                Se déconnecter
              </Button>
            </div>
            <nav className="order-last -mb-3 flex w-full gap-1 overflow-x-auto pb-0" aria-label="Administration">
              {NAV.map((item) => {
                const active = pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex shrink-0 items-center gap-2 border-b-[3px] px-4 py-3 text-[0.9rem] font-semibold transition",
                      active ? "border-terre text-ink" : "border-transparent text-muted hover:text-ink",
                    )}
                  >
                    <Icon width={16} height={16} />
                    {item.label}
                    {item.href === "/admin/demandes" && me.data && me.data.newRequests > 0 && (
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-terre px-1.5 text-[0.7rem] font-bold text-white">
                        {me.data.newRequests}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
      </div>
    </AdminContext.Provider>
  );
}
