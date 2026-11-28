"use client";

import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/**
 * An "Edit" button that opens a form dialog. The form renders only while open (a fresh state
 * each time) and gets `close` for its success.
 */
export function EditDialog({
  label,
  title,
  description,
  text = "Edit",
  variant = "outline",
  children,
}: {
  label: string;
  title: string;
  description: string;
  /** The trigger's visible text (a ⋯ menu item says more than "Edit"). */
  text?: string;
  variant?: "outline" | "ghost";
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={variant} aria-label={label}>
          {text}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">
            {description}
          </DialogDescription>
        </DialogHeader>
        {open ? children(() => setOpen(false)) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * C-108 Confirm dialog (SPEC §3.3): title and text, "Cancel" focused first; `children` is the
 * form whose submit confirms. The form decides when to close (on success), so errors stay
 * visible in the dialog.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  text,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * C-108's buttons: "Cancel" (focused first) and the confirm button passed as `children`, side by
 * side in the dialog's footer (stacked on phones). Both must sit in the footer: a button after it
 * lands on the footer's band and overlaps Cancel (issue #129).
 */
export function ConfirmCancel({ children }: { children: React.ReactNode }) {
  return (
    <AlertDialogFooter>
      <AlertDialogCancel autoFocus>Cancel</AlertDialogCancel>
      {children}
    </AlertDialogFooter>
  );
}
