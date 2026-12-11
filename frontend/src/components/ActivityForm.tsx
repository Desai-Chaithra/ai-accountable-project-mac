import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ApiError } from "../api/client";
import { useCreateActivity, useUpdateActivity } from "../api/queries";
import type { Activity } from "../api/types";
import { todayIso } from "../lib/format";
import { activitySchema, type ActivityForm as Values } from "../lib/schema";
import { useToast } from "../ui/Toast";
import { Drawer } from "./Drawer";
import { Field } from "./Field";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contactId?: number;
  dealId?: number;
  activity?: Activity | null;
};

export function ActivityForm({ open, onOpenChange, contactId, dealId, activity }: Props) {
  const editing = Boolean(activity);
  const create = useCreateActivity();
  const update = useUpdateActivity(activity?.id ?? 0);
  const { notify } = useToast();

  const blank: Values = {
    type: "note",
    description: "",
    occurred_on: todayIso(),
    follow_up_on: "",
    follow_up_done: false,
  };

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(activitySchema),
    defaultValues: blank,
  });

  useEffect(() => {
    if (!open) return;
    reset(
      activity
        ? {
            type: activity.type,
            description: activity.description,
            occurred_on: activity.occurred_on,
            follow_up_on: activity.follow_up_on ?? "",
            follow_up_done: activity.follow_up_done,
          }
        : blank,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activity, reset]);

  const followUpDate = watch("follow_up_on");

  const submit = handleSubmit(async (values) => {
    const body = {
      type: values.type,
      description: values.description,
      occurred_on: values.occurred_on,
      follow_up_on: values.follow_up_on || null,
      follow_up_done: values.follow_up_on ? values.follow_up_done : false,
    };
    try {
      if (editing) {
        await update.mutateAsync(body);
        notify("Activity saved");
      } else {
        await create.mutateAsync({
          ...body,
          contact_id: contactId ?? null,
          deal_id: dealId ?? null,
        });
        notify("Activity logged");
      }
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fields)) {
          setError(field as keyof Values, { message });
        }
        if (Object.keys(error.fields).length === 0) notify(error.message, "error");
      } else {
        notify("Could not save the activity.", "error");
      }
    }
  });

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit activity" : "Log activity"}
      subtitle={editing ? "Change what happened." : "A note, call or email about this record."}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
          <button
            type="submit"
            form="activity-form"
            className="btn primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Saving…" : editing ? "Save changes" : "Log activity"}
          </button>
        </>
      }
    >
      <form id="activity-form" onSubmit={submit} className="form-grid" noValidate>
        <Field label="Type" htmlFor="activity-type" error={errors.type?.message}>
          <select id="activity-type" {...register("type")}>
            <option value="note">Note</option>
            <option value="call">Call</option>
            <option value="email">Email</option>
          </select>
        </Field>
        <Field label="Date" htmlFor="activity-date" error={errors.occurred_on?.message}>
          <input id="activity-date" type="date" {...register("occurred_on")} />
        </Field>
        <Field
          label="What happened"
          htmlFor="activity-text"
          error={errors.description?.message}
          className="span2"
        >
          <textarea id="activity-text" rows={4} autoFocus {...register("description")} />
        </Field>
        <Field label="Follow up on" htmlFor="activity-follow" error={errors.follow_up_on?.message}>
          <input id="activity-follow" type="date" {...register("follow_up_on")} />
        </Field>
        <div className="field">
          <label htmlFor="activity-done">Follow-up done</label>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
            <input
              id="activity-done"
              type="checkbox"
              disabled={!followUpDate}
              style={{ width: 16, height: 16 }}
              {...register("follow_up_done")}
            />
            <span className={followUpDate ? undefined : "muted"}>
              {followUpDate ? "Mark this follow-up as done" : "Add a date first"}
            </span>
          </label>
        </div>
      </form>
    </Drawer>
  );
}
