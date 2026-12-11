/**
 * Zod schemas mirroring the backend's rules, with the same wording.
 *
 * Forms keep numbers and ids as strings (that is what inputs give us) and
 * convert once, at submit. No transforms, so the inferred form types stay
 * plain and React Hook Form's types line up.
 */

import { z } from "zod";

const required = (message: string) => z.string().trim().min(1, message);

const optionalText = z.string().trim().optional();

const optionalEmail = z
  .string()
  .trim()
  .refine((value) => value === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value), {
    message: "Use an address like name@company.com.",
  })
  .optional();

const probabilityText = z
  .string()
  .trim()
  .refine((value) => value === "" || (/^\d+$/.test(value) && Number(value) <= 100), {
    message: "Use a whole number from 0 to 100.",
  })
  .optional();

export const organizationSchema = z.object({
  name: required("A name is required."),
  website: optionalText,
  industry: optionalText,
  notes: optionalText,
});

export type OrganizationForm = z.infer<typeof organizationSchema>;

export const contactSchema = z.object({
  name: required("A name is required."),
  email: optionalEmail,
  phone: optionalText,
  job_title: optionalText,
  organization_id: required("Choose an organization."),
  status: z.enum(["lead", "qualified", "customer"]),
});

export type ContactForm = z.infer<typeof contactSchema>;

export const dealSchema = z.object({
  name: required("A name is required."),
  organization_id: z.string().optional(),
  main_contact_id: required("Choose a main contact."),
  stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"]),
  value: required("Enter a value.")
    .refine((value) => /^\d*\.?\d*$/.test(value.replace(/,/g, "")), {
      message: "Use a number, like 12000.",
    })
    .refine((value) => parseFloat(value.replace(/,/g, "")) >= 0, {
      message: "Enter a value of zero or more.",
    }),
  probability: probabilityText,
  close_date: required("Choose a close date."),
});

export type DealForm = z.infer<typeof dealSchema>;

export const activitySchema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: required("A description is required."),
  occurred_on: required("Choose a date."),
  follow_up_on: z.string().optional(),
  follow_up_done: z.boolean(),
});

export type ActivityForm = z.infer<typeof activitySchema>;

/** Field errors from the API, ready to feed into a form. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (error && typeof error === "object" && "fields" in error) {
    return (error as { fields: Record<string, string> }).fields ?? {};
  }
  return {};
}
