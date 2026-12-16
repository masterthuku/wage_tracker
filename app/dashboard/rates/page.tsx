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
import { DeleteRateDialog } from "@/components/rates/delete-rate-dialog";
import { getCurrentDbUser } from "@/lib/current-user";
import { getRateCards } from "@/lib/rates";
import { DEFAULT_RATES, pickRates } from "@/lib/rate-utils";
import { formatDate, parseDateInput, todayInNairobi } from "@/lib/dates";
import { formatKES } from "@/lib/earnings";

export const instant = false;

const money = (n: number) => (n > 0 ? formatKES(n) : "Not set");

export default async function RatesPage() {
  const user = await getCurrentDbUser();
  const cards = await getRateCards(user.id);

  const today = todayInNairobi();
  const current = pickRates(cards, today);
  const currentCard = cards.find((c) => c.effectiveFrom <= today);

  const currentStats = [
    {
      label: "Setup, Facilitation & Setdown",
      value: current.setupRate,
      note: "per site, per day",
    },
    { label: "Loading", value: current.loadingRate, note: "per task" },
    {
      label: "Picking & dropping",
      value: current.pickingDroppingRate,
      note: "per combined task",
    },
    { label: "Truck driver", value: current.truckDriverRate, note: "per day" },
    { label: "Van driver", value: current.vanDriverRate, note: "per day" },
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {currentStats.map((s) => (
          <Card key={s.label}>
            <CardHeader>
              <CardDescription>{s.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {money(s.value)}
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
                  <TableHead className="text-right">
                    Picking & dropping
                  </TableHead>
                  <TableHead className="text-right">Truck driver</TableHead>
                  <TableHead className="text-right">Van driver</TableHead>
                  <TableHead className="sticky right-0 bg-card text-right">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cards.map((card) => {
                  // Cards are sorted newest first, so this finds the previous rate
                  const previous = cards.find(
                    (c) => c.effectiveFrom < card.effectiveFrom
                  );
                  const fallback = previous ?? DEFAULT_RATES;
                  const dateLabel = formatDate(
                    parseDateInput(card.effectiveFrom)
                  );

                  return (
                    <TableRow key={card.id}>
                      <TableCell>
                        {dateLabel}{" "}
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
                      <TableCell className="text-right tabular-nums">
                        {card.truckDriverRate > 0
                          ? formatKES(card.truckDriverRate)
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {card.vanDriverRate > 0
                          ? formatKES(card.vanDriverRate)
                          : "—"}
                      </TableCell>
                      <TableCell className="sticky right-0 bg-card text-right">
                        <DeleteRateDialog
                          id={card.id}
                          dateLabel={dateLabel}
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
                  <TableCell className="text-right">—</TableCell>
                  <TableCell className="text-right">—</TableCell>
                  <TableCell className="sticky right-0 bg-card text-right text-xs text-muted-foreground">
                    Built in
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground">
          Adding a rate with the same start date as an existing one replaces it,
          which is how you correct a mistake. A dash means no driver rate was
          set on that card.
        </p>
      </section>
    </div>
  );
}