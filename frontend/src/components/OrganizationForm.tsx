import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ApiError } from "../api/client";
import { useCreateOrganization, useUpdateOrganization } from "../api/queries";
import type { Organization } from "../api/types";
import { organizationSchema, type OrganizationForm as Values } from "../lib/schema";
import { useToast } from "../ui/Toast";
import { Drawer } from "./Drawer";
import { Field } from "./Field";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization | null;
};

const BLANK: Values = { name: "", website: "", industry: "", notes: "" };

export function OrganizationForm({ open, onOpenChange, organization }: Props) {
  const editing = Boolean(organization);
  const create = useCreateOrganization();
  const update = useUpdateOrganization(organization?.id ?? 0);
  const { notify } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(organizationSchema),
    defaultValues: BLANK,
  });

  useEffect(() => {
    if (!open) return;
    reset(
      organization
        ? {
            name: organization.name,
            website: organization.website ?? "",
            industry: organization.industry ?? "",
            notes: organization.notes ?? "",
          }
        : BLANK,
    );
  }, [open, organization, reset]);

  const submit = handleSubmit(async (values) => {
    const body = {
      name: values.name,
      website: values.website?.trim() || null,
      industry: values.industry?.trim() || null,
      notes: values.notes?.trim() || null,
    };
    try {
      if (editing) {
        await update.mutateAsync(body);
        notify("Organization saved");
      } else {
        await create.mutateAsync(body);
        notify("Organization created");
      }
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fields)) {
          setError(field as keyof Values, { message });
        }
        if (Object.keys(error.fields).length === 0) notify(error.message, "error");
      } else {
        notify("Could not save the organization.", "error");
      }
    }
  });

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit organization" : "New organization"}
      subtitle={editing ? organization?.name : "A company or account you work with."}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
          <button
            type="submit"
            form="organization-form"
            className="btn primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Saving…" : editing ? "Save changes" : "Create organization"}
          </button>
        </>
      }
    >
      <form id="organization-form" onSubmit={submit} className="form-grid" noValidate>
        <Field label="Name" htmlFor="org-name" error={errors.name?.message} className="span2">
          <input id="org-name" autoFocus {...register("name")} />
        </Field>
        <Field label="Industry" htmlFor="org-industry">
          <input id="org-industry" {...register("industry")} />
        </Field>
        <Field label="Website" htmlFor="org-website">
          <input id="org-website" placeholder="example.com" {...register("website")} />
        </Field>
        <Field label="Notes" htmlFor="org-notes" className="span2">
          <textarea id="org-notes" rows={4} {...register("notes")} />
        </Field>
      </form>
    </Drawer>
  );
}
