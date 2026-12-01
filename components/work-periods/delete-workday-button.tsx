// components/work-periods/delete-workday-button.tsx
"use client";

import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { deleteWorkday } from "@/app/dashboard/work-periods/[periodId]/actions";

export function DeleteWorkdayButton({ workdayId }: { workdayId: string }) {
  return (
    <ConfirmDialog
      triggerContent={<Trash2 />}
      triggerAriaLabel="Delete workday"
      title="Delete this workday?"
      description="The workday and all of its sites and activities will be removed. Your earned total for this period will go down. Recorded payments are not affected."
      successMessage="Workday deleted"
      onConfirm={() => deleteWorkday(workdayId)}
    />
  );
}