// components/work-periods/delete-payment-button.tsx
"use client";

import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { deletePayment } from "@/app/dashboard/work-periods/[periodId]/payment-actions";

export function DeletePaymentButton({ paymentId }: { paymentId: string }) {
  return (
    <ConfirmDialog
      triggerContent={<Trash2 />}
      triggerAriaLabel="Delete payment"
      title="Delete this payment?"
      description="The payment record will be removed and the outstanding balance will go back up."
      successMessage="Payment deleted"
      onConfirm={() => deletePayment(paymentId)}
    />
  );
}