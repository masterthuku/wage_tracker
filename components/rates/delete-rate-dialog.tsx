// components/rates/delete-rate-dialog.tsx
"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { deleteRateCard } from "@/app/dashboard/rates/actions";

export function DeleteRateDialog({
  id,
  dateLabel,
  fallbackSetupRate,
}: {
  id: string;
  dateLabel: string;
  /** The setup rate that applies if this card is removed */
  fallbackSetupRate: number;
}) {
  const [open, setOpen] = useState(false);
  const [revertExisting, setRevertExisting] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteRateCard({ id, revertExisting });

      if (result.success) {
        toast.success(
          result.updatedSites > 0
            ? `Rate deleted. Repriced ${result.updatedSites} site${result.updatedSites === 1 ? "" : "s"}.`
            : "Rate deleted"
        );
        setOpen(false);
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setRevertExisting(false);
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button variant="ghost" size="icon" aria-label="Delete rate" />
        }
      >
        <Trash2 />
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete the rate from {dateLabel}?</DialogTitle>
          <DialogDescription>
            Workdays from that date will use the previous rate (setup: KSh{" "}
            {fallbackSetupRate.toLocaleString("en-US")}) when you add new ones.
          </DialogDescription>
        </DialogHeader>

        <label className="flex items-start gap-2 rounded-md border p-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-primary"
            checked={revertExisting}
            onChange={(e) => setRevertExisting(e.target.checked)}
          />
          <span>
            Also change workdays already recorded under this rate back to the
            previous rate
            <span className="block text-muted-foreground">
              Leave unticked to keep them as they are. Earned totals change if
              ticked. Recorded payments never do.
            </span>
          </span>
        </label>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={isPending}
          >
            {isPending ? "Deleting…" : "Delete rate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}