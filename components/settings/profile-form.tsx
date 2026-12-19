// components/settings/profile-form.tsx
"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProfile } from "@/app/dashboard/settings/actions";
import { slugify } from "@/lib/filename";
import { formatPhone } from "@/lib/phone";

export function ProfileForm({
  initialName,
  initialPhone,
  email,
}: {
  initialName: string;
  initialPhone: string;
  email: string | null;
}) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    startTransition(async () => {
      const result = await updateProfile({ name, phone });

      if (result.success) {
        setErrors({});
        setName(name.trim());
        setPhone(result.phone ? formatPhone(result.phone) : "");
        toast.success("Details saved");
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {email && (
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Email</p>
          <p className="text-sm">{email}</p>
          <p className="text-xs text-muted-foreground">
            Managed through your account menu at the top right.
          </p>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="profile-name">Name on reports</Label>
        <Input
          id="profile-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!!errors.name}
          autoComplete="name"
        />
        {errors.name ? (
          <p className="text-sm text-destructive">{errors.name}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Used as “Prepared for” and in the file name, for example{" "}
            <span className="font-medium">
              {slugify(name, "user")}_december-2026.pdf
            </span>
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="profile-phone">Payment phone number</Label>
        <Input
          id="profile-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0712 345 678"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          aria-invalid={!!errors.phone}
        />
        {errors.phone ? (
          <p className="text-sm text-destructive">{errors.phone}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            The number your payments are sent to. It is printed on every PDF
            report. Leave it empty to remove it.
          </p>
        )}
      </div>

      <Button type="submit" disabled={isPending}>
        {isPending ? "Saving…" : "Save details"}
      </Button>
    </form>
  );
}