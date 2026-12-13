import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ApiError } from "../api/client";
import {
  useContactOptions,
  useCreateDeal,
  useOrganizationOptions,
  useUpdateDeal,
} from "../api/queries";
import type { Deal } from "../api/types";
import { centsToInput, inputToCents, todayIso } from "../lib/format";
import { dealSchema, type DealForm as Values } from "../lib/schema";
import { useToast } from "../ui/Toast";
import { Drawer } from "./Drawer";
import { Field } from "./Field";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal | null;
  stage?: string;
};

export function DealForm({ open, onOpenChange, deal, stage }: Props) {
  const editing = Boolean(deal);
  const create = useCreateDeal();
  const update = useUpdateDeal(deal?.id ?? 0);
  const organizations = useOrganizationOptions();
  const contacts = useContactOptions();
  const { notify } = useToast();

  const blank: Values = {
    name: "",
    organization_id: "",
    main_contact_id: "",
    stage: (stage as Values["stage"]) ?? "new",
    value: "",
    probability: "",
    close_date: todayIso(),
  };

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(dealSchema),
    defaultValues: blank,
  });

  useEffect(() => {
    if (!open) return;
    reset(
      deal
        ? {
            name: deal.name,
            organization_id: deal.organization_id ? String(deal.organization_id) : "",
            main_contact_id: String(deal.main_contact_id),
            stage: deal.stage,
            value: centsToInput(deal.value_cents),
            probability: String(deal.probability),
            close_date: deal.close_date,
          }
        : blank,
    );
    previousContact.current = deal ? String(deal.main_contact_id) : "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, deal, stage, reset]);

  const contactId = watch("main_contact_id");
  const previousContact = useRef(contactId);
  const people = contacts.data?.items ?? [];

  /**
   * R5.2: picking a contact fills their organization only when the deal's
   * organization is empty or still points at the previous contact's company.
   * A manually chosen or cleared organization is left alone.
   */
  useEffect(() => {
    if (contactId === previousContact.current || !contacts.data) return;
    const previousId = previousContact.current;
    previousContact.current = contactId;
    const person = people.find((item) => String(item.id) === contactId);
    const previousPerson = people.find((item) => String(item.id) === previousId);
    const currentOrganization = getValues("organization_id");
    const previousOrganization = previousPerson?.organization_id
      ? String(previousPerson.organization_id)
      : "";
    if (!currentOrganization || currentOrganization === previousOrganization) {
      setValue("organization_id", person?.organization_id ? String(person.organization_id) : "");
    }
  }, [contactId, people, getValues, setValue]);

  const submit = handleSubmit(async (values) => {
    const body = {
      name: values.name,
      organization_id: values.organization_id ? Number(values.organization_id) : null,
      main_contact_id: Number(values.main_contact_id),
      stage: values.stage,
      value_cents: inputToCents(values.value),
      close_date: values.close_date,
      ...(values.probability ? { probability: Number(values.probability) } : {}),
    };
    try {
      if (editing) {
        await update.mutateAsync(body);
        notify("Deal saved");
      } else {
        await create.mutateAsync(body);
        notify("Deal created");
      }
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fields)) {
          setError(field as keyof Values, { message });
        }
        if (Object.keys(error.fields).length === 0) notify(error.message, "error");
      } else {
        notify("Could not save the deal.", "error");
      }
    }
  });

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit deal" : "New deal"}
      subtitle={editing ? deal?.name : "Something you are trying to win."}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
          <button type="submit" form="deal-form" className="btn primary" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : editing ? "Save changes" : "Create deal"}
          </button>
        </>
      }
    >
      <form id="deal-form" onSubmit={submit} className="form-grid" noValidate>
        <Field label="Name" htmlFor="deal-name" error={errors.name?.message} className="span2">
          <input id="deal-name" autoFocus {...register("name")} />
        </Field>
        <Field
          label="Main contact"
          htmlFor="deal-contact"
          error={errors.main_contact_id?.message}
        >
          <select id="deal-contact" {...register("main_contact_id")}>
            <option value="">Choose a contact</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
                {person.organization_name ? ` — ${person.organization_name}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Organization"
          htmlFor="deal-org"
          error={errors.organization_id?.message}
          hint="Filled from the contact; clear it for a deal with no organization."
        >
          <select id="deal-org" {...register("organization_id")}>
            <option value="">No organization</option>
            {(organizations.data?.items ?? []).map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Stage" htmlFor="deal-stage" error={errors.stage?.message}>
          <select id="deal-stage" {...register("stage")}>
            <option value="new">New</option>
            <option value="qualified">Qualified</option>
            <option value="proposal">Proposal</option>
            <option value="negotiation">Negotiation</option>
            <option value="won">Won</option>
            <option value="lost">Lost</option>
          </select>
        </Field>
        <Field label="Close date" htmlFor="deal-close" error={errors.close_date?.message}>
          <input id="deal-close" type="date" {...register("close_date")} />
        </Field>
        <Field label="Value" htmlFor="deal-value" error={errors.value?.message}>
          <input id="deal-value" inputMode="decimal" placeholder="12000" {...register("value")} />
        </Field>
        <Field
          label="Probability"
          htmlFor="deal-probability"
          error={errors.probability?.message}
          hint={
            editing
              ? "Leave blank to keep the current probability."
              : "Set from the stage when the deal is created; edit it afterwards."
          }
        >
          <input
            id="deal-probability"
            inputMode="numeric"
            placeholder="25"
            {...register("probability")}
          />
        </Field>
      </form>
    </Drawer>
  );
}
