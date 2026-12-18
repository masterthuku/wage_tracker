// app/page.tsx
import Link from "next/link";
import { Suspense } from "react";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Zap } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatKES } from "@/lib/earnings";
import { cn } from "@/lib/utils";

export const instant = false;

const primaryCta = "bg-brand text-brand-foreground hover:bg-brand/90";
const onDarkOutline =
  "border-white/30 bg-transparent text-sidebar-foreground hover:bg-white/10 hover:text-sidebar-foreground dark:bg-transparent dark:hover:bg-white/10";

// A worked example, so the page shows what the app produces
const SAMPLE = { gross: 38400, deductions: 1500, paid: 20000 };
const sampleNet = SAMPLE.gross - SAMPLE.deductions;
const sampleOwed = sampleNet - SAMPLE.paid;
const samplePercent = Math.round((SAMPLE.paid / sampleNet) * 100);

const FEATURES = [
  {
    title: "Every day, every venue",
    body: "Log several sites on the same date. Setup, loading, picking and dropping, and driving are each paid by your own rules.",
  },
  {
    title: "Rates that change on a date",
    body: "When a rate goes up, enter the new one with its start date. Days you already worked keep the rate they were worked at.",
  },
  {
    title: "Deductions, a bit at a time",
    body: "Spread PPE or a lost item across several periods, and see exactly how much is left to deduct on each one.",
  },
  {
    title: "Statements you can send",
    body: "Download a PDF for any period: earnings by day and venue, deductions, payments received, and the balance.",
  },
];

function HeroActions() {
  return (
    <Suspense fallback={<div className="h-11" />}>
      <Show when="signed-out">
        <div className="flex flex-wrap gap-3">
          <SignUpButton>
            <Button size="lg" className={primaryCta}>
              Get started
            </Button>
          </SignUpButton>
          <SignInButton>
            <Button size="lg" variant="outline" className={onDarkOutline}>
              Sign in
            </Button>
          </SignInButton>
        </div>
      </Show>
      <Show when="signed-in">
        <Link
          href="/dashboard"
          className={cn(buttonVariants({ size: "lg" }), primaryCta)}
        >
          Open dashboard
        </Link>
      </Show>
    </Suspense>
  );
}

function HeaderActions() {
  return (
    <Suspense fallback={null}>
      <Show when="signed-out">
        <SignInButton>
          <Button
            variant="ghost"
            className="text-sidebar-foreground hover:bg-white/10 hover:text-sidebar-foreground"
          >
            Sign in
          </Button>
        </SignInButton>
      </Show>
      <Show when="signed-in">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="text-sm text-sidebar-foreground/80 hover:text-sidebar-foreground"
          >
            Dashboard
          </Link>
          <UserButton />
        </div>
      </Show>
    </Suspense>
  );
}

function StatementRow({
  label,
  value,
  tone,
  strong,
}: {
  label: string;
  value: string;
  tone?: "danger" | "success";
  strong?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4 py-2.5",
        strong && "border-t font-semibold",
      )}
    >
      <dt className="text-sm">{label}</dt>
      <dd
        className={cn(
          "tabular-nums",
          tone === "danger" && "text-danger",
          tone === "success" && "text-success",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="bg-sidebar text-sidebar-foreground">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link
            href="/"
            className="flex items-center gap-2"
            aria-label="Wage Tracker home"
          >
            <div className="flex size-8 items-center justify-center rounded-lg bg-brand text-brand-foreground">
              <Zap className="size-4" />
            </div>
            <span className="font-semibold">Wage Tracker</span>
          </Link>
          <HeaderActions />
        </header>

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-16 pt-10 lg:grid-cols-2 lg:pb-24 lg:pt-16">
          <div className="space-y-6">
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl">
              Know what you’re owed before payday.
            </h1>
            <p className="max-w-md text-lg text-sidebar-foreground/75">
              Log each day’s work. Wage Tracker applies your rates, takes off
              deductions, and keeps count of what has been paid.
            </p>
            <HeroActions />
          </div>

          <div className="rounded-2xl bg-card p-6 text-card-foreground shadow-xl md:p-7">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-semibold">Pay statement</h2>
              <p className="text-xs text-muted-foreground">Example, December</p>
            </div>

            <dl className="mt-3 divide-y">
              <StatementRow
                label="Gross earnings"
                value={formatKES(SAMPLE.gross)}
              />
              <StatementRow
                label="Less: deductions"
                value={`− ${formatKES(SAMPLE.deductions)}`}
                tone="danger"
              />
              <StatementRow
                label="Net payable"
                value={formatKES(sampleNet)}
                strong
              />
              <StatementRow
                label="Less: payments received"
                value={`− ${formatKES(SAMPLE.paid)}`}
                tone="success"
              />
              <StatementRow
                label="Balance outstanding"
                value={formatKES(sampleOwed)}
                strong
              />
            </dl>

            <div className="mt-4 space-y-1.5">
              <div
                className="h-2 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label="Share of net pay received in the example"
                aria-valuenow={samplePercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-success"
                  style={{ width: `${samplePercent}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {samplePercent}% of net pay received
              </p>
            </div>
          </div>
        </section>
      </div>

      <main className="flex-1 bg-background">
        <section className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-[1fr_2fr] lg:py-20">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Made for event crews paid by the task
            </h2>
            <p className="mt-3 max-w-sm text-muted-foreground">
              Your work does not fit a timesheet, so this does not use one.
            </p>
          </div>

          <dl className="divide-y border-y">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="grid gap-1 py-5 sm:grid-cols-[14rem_1fr] sm:gap-6"
              >
                <dt className="font-medium">{f.title}</dt>
                <dd className="text-muted-foreground">{f.body}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t bg-background">
        <div className="mx-auto max-w-6xl px-6 py-6 text-sm text-muted-foreground">
          Your records stay private to your account.
        </div>
      </footer>
    </div>
  );
}
