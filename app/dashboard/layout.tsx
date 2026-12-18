// app/dashboard/layout.tsx
import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { AppSidebar } from "@/components/app-sidebar";
import Link from "next/link";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      {/* The sidebar reads the current URL, so it streams in */}
      <Suspense fallback={null}>
        <AppSidebar />
      </Suspense>

      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <Link href="/" className="text-sm font-medium hover:underline">
            Wage Tracker
          </Link>
          <div className="ml-auto">
            <UserButton />
          </div>
        </header>

        <div className="flex-1 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
