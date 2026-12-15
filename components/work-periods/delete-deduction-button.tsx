// components/work-periods/delete-deduction-button.tsx
"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteDeduction } from "@/app/dashboard/work-periods/[periodId]/deduction-actions";

export function DeleteDeductionButton({
  deductionId,
}: {
  deductionId: string;
}) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    if (
      !window.confirm(
        "Delete this deduction? The net payable goes up and the item’s balance is restored."
      )
    )
      return;

    startTransition(async () => {
      const result = await deleteDeduction(deductionId);
      if (result.success) toast.success("Deduction deleted");
      else toast.error(result.error);
    });
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Delete deduction"
      disabled={isPending}
      onClick={handleClick}
    >
      <Trash2 />
    </Button>
  );
}