// app/dashboard/page.tsx
import {
  CalendarDays,
  CircleDollarSign,
  Clock,
  TrendingDown,
  Wallet,
} from "lucide-react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentDbUser } from "@/lib/current-user";
import { getDashboardSummary } from "@/lib/queries";
import { formatKES } from "@/lib/earnings";

export const instant = false;

export default async function DashboardPage() {
  const user = await getCurrentDbUser();
  const summary = await getDashboardSummary(user.id);

  const cards = [
    {
      label: "Gross earnings",
      value: formatKES(summary.gross),
      icon: CircleDollarSign,
    },
    {
      label: "Deductions",
      value: formatKES(summary.deductions),
      icon: TrendingDown,
    },
    {
      label: "Received payments",
      value: formatKES(summary.paid),
      icon: Wallet,
    },
    {
      label: "Outstanding balance",
      value: formatKES(summary.outstanding),
      icon: Clock,
    },
    {
      label: "Total workdays",
      value: String(summary.workdays),
      icon: CalendarDays,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          Welcome back{user.name ? `, ${user.name.split(" ")[0]}` : ""}
        </h1>
        <p className="text-sm text-muted-foreground">
          Here is where your work and payments stand.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardDescription>{card.label}</CardDescription>
                <card.icon className="size-4 text-muted-foreground" />
              </div>
              <CardTitle className="text-2xl tabular-nums">
                {card.value}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
}