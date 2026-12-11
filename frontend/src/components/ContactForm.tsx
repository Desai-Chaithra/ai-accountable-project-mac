import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ApiError } from "../api/client";
import {
  useCreateContact,
  useOrganizationOptions,
  useUpdateContact,
} from "../api/queries";
import type { Contact } from "../api/types";
import { useToast } from "../ui/Toast";
import { contactSchema, type ContactForm as Values } from "../lib/schema";
import { Drawer } from "./Drawer";
import { Field } from "./Field";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact | null;
  organizationId?: number | null;
};

const BLANK: Values = {
  name: "",
  email: "",
  phone: "",
  job_title: "",
  organization_id: "",
  status: "lead",
};

export function ContactForm({ open, onOpenChange, contact, organizationId }: Props) {
  const editing = Boolean(contact);
  const create = useCreateContact();
  const update = useUpdateContact(contact?.id ?? 0);
  const organizations = useOrganizationOptions();
  const { notify } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(contactSchema),
    defaultValues: BLANK,
  });

  useEffect(() => {
    if (!open) return;
    reset(
      contact
        ? {
            name: contact.name,
            email: contact.email ?? "",
            phone: contact.phone ?? "",
            job_title: contact.job_title ?? "",
            organization_id: contact.organization_id ? String(contact.organization_id) : "",
            status: contact.status,
          }
        : { ...BLANK, organization_id: organizationId ? String(organizationId) : "" },
    );
  }, [open, contact, organizationId, reset]);

  const submit = handleSubmit(async (values) => {
    const body = {
      name: values.name,
      email: values.email?.trim() || null,
      phone: values.phone?.trim() || null,
      job_title: values.job_title?.trim() || null,
      organization_id: Number(values.organization_id),
      status: values.status,
    };
    try {
      if (editing) {
        await update.mutateAsync(body);
        notify("Contact saved");
      } else {
        await create.mutateAsync(body);
        notify("Contact created");
      }
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fields)) {
          setError(field as keyof Values, { message });
        }
        if (Object.keys(error.fields).length === 0) notify(error.message, "error");
      } else {
        notify("Could not save the contact.", "error");
      }
    }
  });

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit contact" : "New contact"}
      subtitle={editing ? contact?.name : "A person at one of your organizations."}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
          <button
            type="submit"
            form="contact-form"
            className="btn primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Saving…" : editing ? "Save changes" : "Create contact"}
          </button>
        </>
      }
    >
      <form id="contact-form" onSubmit={submit} className="form-grid" noValidate>
        <Field label="Name" htmlFor="contact-name" error={errors.name?.message} className="span2">
          <input id="contact-name" autoFocus {...register("name")} />
        </Field>
        <Field label="Email" htmlFor="contact-email" error={errors.email?.message}>
          <input id="contact-email" type="email" {...register("email")} />
        </Field>
        <Field label="Phone" htmlFor="contact-phone" error={errors.phone?.message}>
          <input id="contact-phone" {...register("phone")} />
        </Field>
        <Field label="Job title" htmlFor="contact-title" error={errors.job_title?.message}>
          <input id="contact-title" {...register("job_title")} />
        </Field>
        <Field label="Status" htmlFor="contact-status" error={errors.status?.message}>
          <select id="contact-status" {...register("status")}>
            <option value="lead">Lead</option>
            <option value="qualified">Qualified</option>
            <option value="customer">Customer</option>
          </select>
        </Field>
        <Field
          label="Organization"
          htmlFor="contact-org"
          error={errors.organization_id?.message}
          className="span2"
        >
          <select id="contact-org" {...register("organization_id")}>
            <option value="">Choose an organization</option>
            {(organizations.data?.items ?? []).map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </Field>
      </form>
    </Drawer>
  );
}
