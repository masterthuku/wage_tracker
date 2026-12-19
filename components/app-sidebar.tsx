// components/app-sidebar.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarRange,
  FileText,
  LayoutDashboard,
  Wallet,
  Zap,
  Coins,
  Receipt,
  Settings,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

const NAV_ITEMS = [
  { title: "Overview", href: "/dashboard", icon: LayoutDashboard },
  {
    title: "Work Periods",
    href: "/dashboard/work-periods",
    icon: CalendarRange,
  },
  { title: "Payments", href: "/dashboard/payments", icon: Wallet },
  { title: "Deductions", href: "/dashboard/deductions", icon: Receipt },
  { title: "Rates", href: "/dashboard/rates", icon: Coins },
  { title: "Reports", href: "/dashboard/reports", icon: FileText },
    { title: "Settings", href: "/dashboard/settings", icon: Settings },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  function isActive(href: string) {
    return href === "/dashboard"
      ? pathname === href
      : pathname.startsWith(href);
  }

  return (
    <Sidebar>
      <SidebarHeader>
        <Link
          href="/"
          aria-label="Wage Tracker home"
          onClick={() => setOpenMobile(false)}
          className="flex items-center gap-2 rounded-lg px-2 py-1.5 outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <div className="flex size-8 items-center justify-center rounded-lg bg-brand text-brand-foreground">
            <Zap className="size-4" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold">Wage Tracker</p>
            <p className="text-xs text-sidebar-foreground/70">
              Events production
            </p>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => (
                <SidebarMenuItem key={item.href}>
                  {/* Base UI: `render`, not `asChild` */}
                  <SidebarMenuButton
                    isActive={isActive(item.href)}
                    render={
                      <Link
                        href={item.href}
                        onClick={() => setOpenMobile(false)}
                      />
                    }
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  );
}
