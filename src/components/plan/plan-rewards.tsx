"use client";

import { MapPin } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { FormAlert, formError } from "@/components/auth/form-alert";
import { DaysLeftBadge } from "@/components/rewards/days-left-badge";
import { RetailerLogo } from "@/components/retailers/retailer-logo";
import { Button } from "@/components/ui/button";
import { useSelection } from "@/components/use-selection";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ActionResult } from "@/lib/action-result";
import {
  formatDate,
  formatTime,
  pickupDayChoices,
  type LocalDate,
} from "@/lib/birthday/timing";
import { msg, type MessageId } from "@/lib/messages";
import { fold } from "@/lib/retailers/filter";
import { useResultToast } from "./result-toast";

type Action<T = void> = (
  prev: ActionResult<T> | null,
  formData: FormData,
) => Promise<ActionResult<T>>;

export type PlanListRow = {
  id: string;
  name: string;
  logo_file: string | null;
  pickedUp: boolean;
  daysLeft: number | null;
  groups: string[]; // names of the groups it's in (M-224)
};

/** An existing group as "Where should they go?" shows it (decision 0028). */
export type AddGroup = {
  id: string;
  name: string;
  pickupDate: string;
  pickupTime: string; // "17:00"
  stops: number;
};

/** What "Add to group" needs: the groups to pick from, the new-group defaults, the actions. */
type AddProps = {
  groups: AddGroup[];
  defaultDate: string;
  defaultTime: string;
  range: { min: string; max: string };
  createGroup: Action<{ groupId: string }>;
  addToGroup: Action;
};

// S-106 "Rewards to plan" (SPEC §3.3: FR-22, FR-23, FR-26): search, "Hide grouped", checkboxes
// (picked-up rows can't be selected), a bar with the count, and the "Add to group" dialog.
export function PlanRewards({
  rows,
  groups,
  defaultDate,
  defaultTime,
  range,
  createGroup,
  addToGroup,
}: AddProps & { rows: PlanListRow[] }) {
  const [q, setQ] = useState("");
  const [hideGrouped, setHideGrouped] = useState(false);
  const { selected, toggle, clear } = useSelection();
  const [open, setOpen] = useState(false);
  const shown = rows.filter(
    (r) =>
      (!q || fold(r.name).includes(fold(q))) &&
      (!hideGrouped || r.groups.length === 0),
  );

  return (
    <section aria-labelledby="plan-rewards" className="mt-8">
      <h2 id="plan-rewards" className="sr-only">
        Rewards to plan
      </h2>
      <div className="flex flex-wrap items-center gap-4">
        <Label htmlFor="plan-q" className="sr-only">
          Search rewards
        </Label>
        <Input
          id="plan-q"
          type="search"
          placeholder="Search rewards"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-11 max-w-xs"
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={hideGrouped}
            onChange={(e) => setHideGrouped(e.target.checked)}
            className="size-4"
          />
          {msg("M-223")}
        </label>
      </div>
      <ul className={`mt-4 grid gap-2 ${selected.size > 0 ? "pb-24" : ""}`}>
        {shown.map((r) => (
          <li key={r.id}>
            <label
              className={`flex items-center gap-3 rounded-lg border border-border/70 p-3 ${r.pickedUp ? "opacity-70" : "cursor-pointer hover:bg-muted"}`}
            >
              <input
                type="checkbox"
                className="size-5 shrink-0"
                disabled={r.pickedUp}
                checked={selected.has(r.id)}
                onChange={(e) => toggle(r.id, e.target.checked)}
              />
              <RetailerLogo
                name={r.name}
                logoFile={r.logo_file}
                tile={{ width: 64, height: 36 }}
              />
              <span className="grid min-w-0 gap-1">
                <span className="font-medium">{r.name}</span>
                {r.pickedUp ? (
                  <span className="text-sm text-muted-foreground">
                    {msg("M-225")}
                  </span>
                ) : r.daysLeft !== null ? (
                  <DaysLeftBadge daysLeft={r.daysLeft} />
                ) : null}
                {r.groups.length ? (
                  <span className="text-sm text-muted-foreground">
                    {msg("M-224").replace("{groups}", r.groups.join(", "))}
                  </span>
                ) : null}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {selected.size > 0 ? (
        // Decision 0016: a navy bar "N selected · Clear · Add to group", floating at the bottom of
        // the screen so it's always in view; on phones just above the tab bar (C-101).
        <div className="fixed inset-x-3 bottom-[calc(80px+env(safe-area-inset-bottom))] z-40 flex items-center gap-3 rounded-2xl bg-[var(--navy)] py-2.5 pr-2.5 pl-4 text-white shadow-[0_8px_24px_rgb(0_0_0/20%)] sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:w-[min(36rem,calc(100%-3rem))] sm:-translate-x-1/2 dark:bg-[#4a3438] dark:shadow-[0_0_0_1.5px_var(--border),0_8px_24px_rgb(0_0_0/40%)]">
          <span role="status" className="font-extrabold">
            {msg("M-226").replace("{count}", String(selected.size))}
          </span>
          <button
            type="button"
            onClick={clear}
            className="rounded-lg px-2 py-1 text-sm font-bold text-white/85 underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-white/60"
          >
            {msg("M-309")}
          </button>
          <Button size="lg" className="ml-auto" onClick={() => setOpen(true)}>
            {msg("M-228")}
          </Button>
        </div>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[88dvh] gap-0 overflow-y-auto rounded-[24px] bg-background p-0 text-base [scrollbar-width:none] sm:max-w-md max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none [&::-webkit-scrollbar]:hidden">
          {open ? (
            <AddDialog
              picked={rows.filter((r) => selected.has(r.id))}
              groups={groups}
              defaultDate={defaultDate}
              defaultTime={defaultTime}
              range={range}
              createGroup={createGroup}
              addToGroup={addToGroup}
              onDone={() => {
                setOpen(false);
                clear();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

const count = (n: number, many: MessageId, one: MessageId) =>
  n === 1 ? msg(one) : msg(many).replace("{count}", String(n));

// Decision 0028: a pink header with the picked rewards as logo chips; "New group" (name, day chips
// with "Other date", one time field) or "Existing group" ("Where should they go?" as cards).
function AddDialog({
  picked,
  groups,
  defaultDate,
  defaultTime,
  range,
  createGroup,
  addToGroup,
  onDone,
}: AddProps & { picked: PlanListRow[]; onDone: () => void }) {
  const retailerIds = picked.map((r) => r.id);
  const n = picked.length;
  return (
    <>
      <DialogHeader className="gap-3 bg-[var(--glow-pink)] px-6 pt-6 pb-5 pr-14 text-[var(--navy)]">
        <div>
          <DialogTitle className="text-[22px] font-extrabold tracking-[-0.02em]">
            {count(n, "M-324", "M-324b")}
          </DialogTitle>
          <DialogDescription className="text-sm font-semibold text-[#4c557d]">
            {msg("M-325")}
          </DialogDescription>
        </div>
        <ul className="flex flex-wrap gap-2">
          {picked.map((r) => (
            <li
              key={r.id}
              className="flex items-center gap-2 rounded-full bg-white py-1 pr-3 pl-1 text-[13px] font-extrabold shadow-[0_0_0_1.5px_var(--border)]"
            >
              <RetailerLogo
                name={r.name}
                logoFile={r.logo_file}
                tile={{ width: 34, height: 24 }}
              />
              {r.name}
            </li>
          ))}
        </ul>
      </DialogHeader>
      <Tabs defaultValue="new" className="gap-4 px-6 pt-5 pb-6">
        <TabsList className="grid w-full grid-cols-2 rounded-2xl group-data-horizontal/tabs:h-12 bg-white p-1 shadow-[0_0_0_1.5px_var(--border)]">
          {(
            [
              ["new", "New group", false],
              ["existing", "Existing group", groups.length === 0],
            ] as const
          ).map(([value, label, disabled]) => (
            <TabsTrigger
              key={value}
              value={value}
              disabled={disabled}
              className="h-10 rounded-xl text-sm font-extrabold text-[#4c557d] data-active:bg-[var(--bubblegum)] data-active:text-[var(--navy)] data-active:shadow-[0_0_0_1.5px_var(--navy)]"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="new">
          <PlanForm
            action={createGroup}
            onDone={onDone}
            retailerIds={retailerIds}
            submitLabel={count(n, "M-328", "M-328b")}
            wide
          >
            {(errors) => (
              <NewGroupFields
                errors={errors}
                defaultDate={defaultDate}
                range={range}
                time={defaultTime}
              />
            )}
          </PlanForm>
        </TabsContent>
        <TabsContent value="existing">
          <ExistingGroupForm
            groups={groups}
            n={n}
            retailerIds={retailerIds}
            addToGroup={addToGroup}
            onDone={onDone}
          />
        </TabsContent>
      </Tabs>
    </>
  );
}

const GROUP_COLOURS = [
  "var(--cat-retail)",
  "var(--cat-food_drink)",
  "var(--cat-entertainment)",
  "var(--cat-beauty)",
];

function ExistingGroupForm({
  groups,
  n,
  retailerIds,
  addToGroup,
  onDone,
}: {
  groups: AddGroup[];
  n: number;
  retailerIds: string[];
  addToGroup: Action;
  onDone: () => void;
}) {
  const [groupId, setGroupId] = useState(groups[0]?.id ?? "");
  const chosen = groups.find((g) => g.id === groupId);
  return (
    <PlanForm
      action={addToGroup}
      onDone={onDone}
      retailerIds={retailerIds}
      submitLabel={
        chosen
          ? count(n, "M-329", "M-329b").replace("{group}", chosen.name)
          : msg("M-228")
      }
      wide
    >
      {() => (
        <fieldset className="grid gap-2.5">
          <legend className="mb-2.5 text-[19px] font-extrabold tracking-[-0.02em]">
            {msg("M-327")}
          </legend>
          {groups.map((g, i) => (
            <label
              key={g.id}
              className="grid cursor-pointer grid-cols-[38px_1fr_auto] items-center gap-3 rounded-[18px] bg-white px-4 py-3.5 shadow-[0_0_0_1.5px_var(--border)] has-checked:bg-[var(--cat-entertainment)] has-checked:shadow-[0_0_0_2px_var(--navy),0_4px_0_var(--navy)] has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <span
                aria-hidden="true"
                className="grid size-[38px] place-items-center rounded-xl"
                style={{ background: GROUP_COLOURS[i % GROUP_COLOURS.length] }}
              >
                <MapPin className="size-5" strokeWidth={2.2} />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-extrabold">{g.name}</span>
                <span className="block text-xs font-semibold text-[#4c557d]">
                  {count(g.stops, "M-330", "M-330b")
                    .replace(
                      "{date}",
                      formatDate(g.pickupDate as LocalDate, "day"),
                    )
                    .replace("{time}", formatTime(g.pickupTime))}
                </span>
              </span>
              <input
                type="radio"
                name="groupId"
                value={g.id}
                checked={g.id === groupId}
                onChange={() => setGroupId(g.id)}
                className="size-5 accent-[var(--navy)]"
              />
            </label>
          ))}
        </fieldset>
      )}
    </PlanForm>
  );
}

/** One Plan form: hidden retailer IDs, the fields, the form alert, and the M-228 button. */
export function PlanForm<T>({
  action: run,
  onDone,
  retailerIds = [],
  submitLabel = msg("M-228"),
  hidden = {},
  wide = false,
  submit,
  children,
}: {
  action: Action<T>;
  onDone: () => void;
  retailerIds?: string[];
  submitLabel?: string;
  hidden?: Record<string, string>;
  /** Decision 0028: a full-width button (the Add to group dialog). */
  wide?: boolean;
  /** Its own buttons in place of the submit button (C-108's Cancel and Delete). */
  submit?: (pending: boolean) => React.ReactNode;
  children: (errors: Record<string, string[]> | undefined) => React.ReactNode;
}) {
  const [state, action, pending] = useActionState(
    async (prev: ActionResult<T> | null, fd: FormData) => {
      const result = await run(prev, fd);
      if (result.ok) onDone();
      return result;
    },
    null,
  );
  useResultToast(state);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="mt-4 grid gap-4" noValidate>
      {retailerIds.map((id) => (
        <input key={id} type="hidden" name="retailerIds" value={id} />
      ))}
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children(errors)}
      {errors?.form ? (
        <p role="alert" className="text-sm text-destructive">
          {errors.form[0]}
        </p>
      ) : null}
      <FormAlert id={formError(state)} />
      {submit ? (
        submit(pending)
      ) : (
        <div>
          <Button
            type="submit"
            size="lg"
            disabled={pending}
            className={
              wide ? "h-12 w-full text-base font-extrabold" : undefined
            }
          >
            {pending ? "Saving…" : submitLabel}
          </Button>
        </div>
      )}
    </form>
  );
}

/** Name, date and time (FR-23), shared by "New group" and "Edit". */
export function GroupFields({
  errors,
  defaultDate,
  range,
  name = "",
  time = "12:00",
}: {
  errors: Record<string, string[]> | undefined;
  defaultDate: string;
  range: { min: string; max: string };
  name?: string;
  time?: string;
}) {
  const field = (
    id: string,
    label: string,
    input: React.ReactNode,
    error?: string[],
  ) => (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {input}
      {error?.length ? (
        <p className="text-sm text-destructive">{error[0]}</p>
      ) : null}
    </div>
  );
  return (
    <>
      {field(
        "group-name",
        "Name",
        <Input
          id="group-name"
          name="name"
          defaultValue={name}
          maxLength={80}
          className="h-11"
          aria-invalid={errors?.name ? true : undefined}
        />,
        errors?.name,
      )}
      <div className="grid grid-cols-2 gap-3">
        {field(
          "group-date",
          "Pickup date",
          <Input
            id="group-date"
            name="pickupDate"
            type="date"
            defaultValue={defaultDate}
            min={range.min}
            max={range.max}
            className="h-11"
            aria-invalid={errors?.pickupDate ? true : undefined}
          />,
          errors?.pickupDate,
        )}
        {field(
          "group-time",
          "Time",
          <Input
            id="group-time"
            name="pickupTime"
            type="time"
            defaultValue={time}
            className="h-11"
          />,
          errors?.pickupTime,
        )}
      </div>
    </>
  );
}

// The day chips are UI only: tied to no form, so they're never sent (the actions' schemas are
// strict) but still one radio group. The chosen day goes in the hidden pickupDate input.
const UI_ONLY = "plan-ui-only";

/** "New group" in the Add to group dialog (decision 0028): name, day chips, one time field. */
function NewGroupFields({
  errors,
  defaultDate,
  range,
  time,
}: {
  errors: Record<string, string[]> | undefined;
  defaultDate: string;
  range: { min: string; max: string };
  time: string;
}) {
  const days = pickupDayChoices(defaultDate as LocalDate, range);
  const [day, setDay] = useState<string>(days[0] ?? "other");
  const [otherDate, setOtherDate] = useState("");
  const dateRef = useRef<HTMLInputElement>(null);
  const [canPick] = useState(
    () =>
      typeof HTMLInputElement !== "undefined" &&
      "showPicker" in HTMLInputElement.prototype,
  );
  const openPicker = () => {
    setDay("other");
    try {
      dateRef.current?.showPicker();
    } catch {
      // No picker here (or it refused): the field is visible instead (`canPick` false).
    }
  };
  // The calendar's own field. Where the browser can open it from the chip (showPicker), it sits
  // visually hidden beside the "Other date" chip (not in its label, so the chip's name stays the
  // day), and the calendar opens at the chip; elsewhere
  // it shows as a normal date field below the chips.
  const dateField = (
    <Input
      ref={dateRef}
      name={day === "other" ? "pickupDate" : undefined}
      type="date"
      aria-label="Pickup date"
      value={otherDate}
      onChange={(e) => {
        setOtherDate(e.target.value);
        setDay("other");
      }}
      min={range.min}
      max={range.max}
      className={
        canPick
          ? "sr-only bottom-0 left-0"
          : `h-12 max-w-[220px] rounded-[14px] bg-white font-extrabold ${day === "other" ? "" : "hidden"}`
      }
      aria-invalid={errors?.pickupDate ? true : undefined}
    />
  );
  const chip =
    "flex h-10 cursor-pointer items-center rounded-full bg-white px-4 text-sm font-extrabold shadow-[0_0_0_1.5px_var(--border)] has-checked:bg-[var(--spring)] has-checked:shadow-[0_0_0_1.5px_var(--navy)] has-focus-visible:ring-3 has-focus-visible:ring-ring/50";
  const label =
    "text-xs font-extrabold tracking-[0.06em] text-[#4c557d] uppercase";
  const error = (e?: string[]) =>
    e?.length ? <p className="text-sm text-destructive">{e[0]}</p> : null;
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor="group-name" className={label}>
          Name
        </Label>
        <Input
          id="group-name"
          name="name"
          maxLength={80}
          placeholder="e.g. Saturday mall run"
          className="h-12 rounded-[14px] bg-white text-[15px] font-semibold"
          aria-invalid={errors?.name ? true : undefined}
        />
        {error(errors?.name)}
      </div>
      <fieldset className="grid gap-2">
        <legend className={`${label} mb-2`}>Day</legend>
        <div className="flex flex-wrap gap-2">
          {days.map((d) => (
            <label key={d} className={chip}>
              <input
                type="radio"
                name="day"
                form={UI_ONLY}
                value={d}
                checked={day === d}
                onChange={() => setDay(d)}
                className="sr-only"
              />
              {formatDate(d as LocalDate, "day")}
            </label>
          ))}
          <span className="relative">
            <label className={chip}>
              <input
                type="radio"
                name="day"
                form={UI_ONLY}
                value="other"
                checked={day === "other"}
                onChange={() => setDay("other")}
                // Decision 0028: "Other date" opens the calendar at once (a click, Space or the arrow
                // keys all fire click on a radio, so the picker opens with the user's gesture).
                onClick={openPicker}
                className="sr-only"
              />
              {day === "other" && otherDate
                ? formatDate(otherDate as LocalDate, "day")
                : msg("M-326")}
            </label>
            {canPick ? dateField : null}
          </span>
        </div>
        {canPick ? null : dateField}
        {day === "other" ? null : (
          <input type="hidden" name="pickupDate" value={day} />
        )}
        {error(errors?.pickupDate)}
      </fieldset>
      <div className="grid gap-1.5">
        <Label htmlFor="group-time" className={label}>
          Time
        </Label>
        <Input
          id="group-time"
          name="pickupTime"
          type="time"
          defaultValue={time}
          className="h-12 max-w-[200px] rounded-[14px] bg-white text-[15px] font-extrabold"
        />
        {error(errors?.pickupTime)}
      </div>
    </>
  );
}
