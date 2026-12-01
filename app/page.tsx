import Link from "next/link";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Button, buttonVariants } from "@/components/ui/button";
import { Suspense } from "react";

export const instant = false;

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6">
      <h1 className="text-2xl font-semibold">Wage Tracker</h1>

      <Suspense>
        <Show when="signed-out">
          <div className="flex gap-3">
            <SignInButton>
              <Button variant="outline">Sign in</Button>
            </SignInButton>
            <SignUpButton>
              <Button>Sign up</Button>
            </SignUpButton>
          </div>
        </Show>
      </Suspense>

      <Show when="signed-in">
        <div className="flex items-center gap-4">
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "default" })}
          >
            Go to Dashboard
          </Link>
          <UserButton />
        </div>
      </Show>
    </main>
  );
}
