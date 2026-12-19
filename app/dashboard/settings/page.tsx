// app/dashboard/settings/page.tsx
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProfileForm } from "@/components/settings/profile-form";
import { getCurrentDbUser } from "@/lib/current-user";
import { formatPhone } from "@/lib/phone";

export const instant = false;

export default async function SettingsPage() {
  const user = await getCurrentDbUser();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Your details, as they appear on your reports.
        </p>
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Your details</CardTitle>
          <CardDescription>
            These are saved in Wage Tracker only, so they are separate from
            your sign-in account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            initialName={user.name ?? ""}
            initialPhone={user.phone ? formatPhone(user.phone) : ""}
            email={user.email}
          />
        </CardContent>
      </Card>
    </div>
  );
}