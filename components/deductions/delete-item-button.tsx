// components/deductions/delete-item-button.tsx
"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteDeductionItem } from "@/app/dashboard/deductions/actions";

export function DeleteItemButton({
  id,
  title,
  inUse,
}: {
  id: string;
  title: string;
  inUse: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    if (!window.confirm(`Delete “${title}”?`)) return;

    startTransition(async () => {
      const result = await deleteDeductionItem(id);
      if (result.success) toast.success("Item deleted");
      else toast.error(result.error);
    });
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="text-destructive hover:text-destructive"
      disabled={isPending || inUse}
      title={inUse ? "Deductions have been taken for this item" : undefined}
      onClick={handleClick}
    >
      <Trash2 />
      Delete
    </Button>
  );
}