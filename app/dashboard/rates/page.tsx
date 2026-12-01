// app/dashboard/rates/page.tsx
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AddRateDialog } from "@/components/rates/add-rate-dialog";
import { getCurrentDbUser } from "@/lib/current-user";
import { getRateCards } from "@/lib/rates";
import { DEFAULT_RATES, pickRates } from "@/lib/rate-utils";
import { formatDate, parseDateInput, todayInNairobi } from "@/lib/dates";
import { formatKES } from "@/lib/earnings";
import { DeleteRateDialog } from "@/components/rates/delete-rate-dialog";

export const instant = false;

export default async function RatesPage() {
  const user = await getCurrentDbUser();
  const cards = await getRateCards(user.id);

  const today = todayInNairobi();
  const current = pickRates(cards, today);
  const currentCard = cards.find((c) => c.effectiveFrom <= today);

  const currentStats = [
    { label: "Setup, Facilitation & Setdown", value: current.setupRate, note: "per site, per day" },
    { label: "Loading", value: current.loadingRate, note: "per task" },
    { label: "Picking & dropping", value: current.pickingDroppingRate, note: "per combined task" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Rates</h1>
          <p className="text-sm text-muted-foreground">
            What you earn per task. Add a new rate when it changes.
          </p>
        </div>
        <AddRateDialog current={current} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {currentStats.map((s) => (
          <Card key={s.label}>
            <CardHeader>
              <CardDescription>{s.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {formatKES(s.value)}
              </CardTitle>
              <p className="text-xs text-muted-foreground">{s.note}</p>
            </CardHeader>
          </Card>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Rate history</h2>
        <Card>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Effective from</TableHead>
                  <TableHead className="text-right">Setup</TableHead>
                  <TableHead className="text-right">Loading</TableHead>
                  <TableHead className="text-right">Picking & dropping</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                                {cards.map((card) => {
                  // Cards are sorted newest first, so the next match is the previous rate
                  const previous = cards.find(
                    (c) => c.effectiveFrom < card.effectiveFrom
                  );
                  const fallback = previous ?? DEFAULT_RATES;

                  return (
                    <TableRow key={card.id}>
                      <TableCell>
                        {formatDate(parseDateInput(card.effectiveFrom))}{" "}
                        {card.id === currentCard?.id && <Badge>Current</Badge>}
                        {card.effectiveFrom > today && (
                          <Badge variant="outline">Upcoming</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatKES(card.setupRate)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatKES(card.loadingRate)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatKES(card.pickingDroppingRate)}
                      </TableCell>
                      <TableCell>
                        <DeleteRateDialog
                          id={card.id}
                          dateLabel={formatDate(parseDateInput(card.effectiveFrom))}
                          fallbackSetupRate={fallback.setupRate}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
                <TableRow>
                  <TableCell className="text-muted-foreground">
                    Original rates{" "}
                    {cards.length === 0 && <Badge>Current</Badge>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatKES(DEFAULT_RATES.setupRate)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatKES(DEFAULT_RATES.loadingRate)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatKES(DEFAULT_RATES.pickingDroppingRate)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground">
          Adding a rate with the same start date as an existing one replaces it,
          which is how you correct a mistake.
        </p>
      </section>
    </div>
  );
}