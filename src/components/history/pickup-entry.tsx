"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import {
  NoteFields,
  StickyNote,
  useDialogForm,
} from "@/components/rewards/pickup-dialog";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { useSuccessToast } from "@/components/settings/use-success-toast";
import { ConfirmCancel, ConfirmDialog } from "@/components/dialogs";
import { MoreMenu } from "@/components/more-menu";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { msg, type MessageId } from "@/lib/messages";

type Action = (
  prev: ActionResult | null,
  formData: FormData,
) => Promise<ActionResult>;

// One S-107 entry's actions (FR-20): "Edit" (note and place, C-109's fields) and "Delete"
// (C-108, "Cancel" focused first). Delete is a link to ?confirm=<id> first, so it works without
// JS; with JS the dialog opens in place.
export function PickupActions({
  pickupId,
  retailer,
  note,
  locationLabel,
  updatePickup,
  deletePickup,
}: {
  pickupId: string;
  retailer: string;
  note: string | null;
  locationLabel: string | null;
  updatePickup: Action;
  deletePickup: Action;
}) {
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  return (
    // Decision 0016: a ⋯ menu with "Edit note and place" and "Delete" (asks first).
    <MoreMenu label={`More for ${retailer} pickup`}>
      {/* Issue #129: the same sticky note as marking it picked up (decision 0023). */}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogTrigger asChild>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Edit note and place for ${retailer}`}
          >
            Edit note and place
          </Button>
        </DialogTrigger>
        <StickyNote retailer={retailer} description="Edit the note and place.">
          {editing ? (
            <EditForm
              pickupId={pickupId}
              note={note}
              locationLabel={locationLabel}
              updatePickup={updatePickup}
              onDone={() => setEditing(false)}
            />
          ) : null}
        </StickyNote>
      </Dialog>
      <Button asChild size="sm" variant="ghost">
        <Link
          href={`/history?confirm=${pickupId}`}
          scroll={false}
          onClick={(e) => {
            e.preventDefault();
            setConfirming(true);
          }}
          aria-label={`Delete ${retailer} pickup`}
        >
          Delete
        </Link>
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={msg("M-185")}
        text={msg("M-186")}
      >
        <DeleteForm
          pickupId={pickupId}
          deletePickup={deletePickup}
          onDone={() => setConfirming(false)}
        >
          <ConfirmCancel>
            <Button type="submit" variant="destructive">
              Delete
            </Button>
          </ConfirmCancel>
        </DeleteForm>
      </ConfirmDialog>
    </MoreMenu>
  );
}

/** The delete form: used in the dialog and on the no-JS confirm block. */
export function DeleteForm({
  pickupId,
  deletePickup,
  onDone,
  children,
}: {
  pickupId: string;
  deletePickup: Action;
  onDone?: () => void;
  children: React.ReactNode;
}) {
  // The toast fires as soon as the action returns, not in an effect: the re-render that follows
  // removes this entry (and its dialog) from the page.
  const [state, action] = useActionState(
    async (prev: ActionResult | null, fd: FormData) => {
      const result = await deletePickup(prev, fd);
      if (result.ok && result.message)
        toast.success(msg(result.message as MessageId));
      return result;
    },
    null,
  );
  useEffect(() => {
    if (state?.ok) onDone?.();
  }, [state, onDone]);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="pickupId" value={pickupId} />
      <input type="hidden" name="intent" value="delete" />
      {state && !state.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {msg(state.error as MessageId)}
        </p>
      ) : null}
      {children}
    </form>
  );
}

function EditForm({
  pickupId,
  note,
  locationLabel,
  updatePickup,
  onDone,
}: {
  pickupId: string;
  note: string | null;
  locationLabel: string | null;
  updatePickup: Action;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState(updatePickup, null);
  useSuccessToast(state);
  const { form, errors, id } = useDialogForm(state, onDone);
  return (
    <form ref={form} action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="pickupId" value={pickupId} />
      <NoteFields
        id={id}
        errors={errors}
        state={state}
        pending={pending}
        submitLabel="Save"
        note={note ?? ""}
        where={locationLabel ?? ""}
      />
    </form>
  );
}
