import { describe, expect, it } from "vitest";

import { activitySchema, contactSchema, dealSchema, organizationSchema } from "./schema";

const organization = { name: "Northwind Retail", website: "northwind.example" };

const contact = {
  name: "Priya Nair",
  email: "priya@northwind.example",
  organization_id: "1",
  status: "customer" as const,
};

const deal = {
  name: "CRM rollout",
  organization_id: "1",
  main_contact_id: "1",
  stage: "won" as const,
  value: "120000",
  probability: "100",
  close_date: "2026-12-10",
};

const activity = {
  type: "note" as const,
  description: "Kickoff call",
  occurred_on: "2026-12-10",
  follow_up_done: false,
};

describe("organizationSchema", () => {
  it("accepts the seeded shape", () => {
    expect(organizationSchema.safeParse(organization).success).toBe(true);
  });

  it("rejects a blank name with the backend's wording", () => {
    const result = organizationSchema.safeParse({ name: "   " });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("A name is required.");
  });
});

describe("contactSchema", () => {
  it("accepts the seeded shape", () => {
    expect(contactSchema.safeParse(contact).success).toBe(true);
  });

  it("rejects a malformed email with the backend's wording", () => {
    const result = contactSchema.safeParse({ ...contact, email: "not-an-email" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Use an address like name@company.com.");
  });

  it("allows an empty email", () => {
    expect(contactSchema.safeParse({ ...contact, email: "" }).success).toBe(true);
  });

  it("requires an organization", () => {
    const result = contactSchema.safeParse({ ...contact, organization_id: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Choose an organization.");
  });

  it("rejects an unknown status", () => {
    expect(contactSchema.safeParse({ ...contact, status: "customer!" }).success).toBe(false);
  });
});

describe("dealSchema", () => {
  it("accepts the seeded shape", () => {
    expect(dealSchema.safeParse(deal).success).toBe(true);
  });

  it("rejects a blank name", () => {
    const result = dealSchema.safeParse({ ...deal, name: "" });
    expect(result.error?.issues[0].message).toBe("A name is required.");
  });

  it("requires a main contact", () => {
    const result = dealSchema.safeParse({ ...deal, main_contact_id: "" });
    expect(result.error?.issues[0].message).toBe("Choose a main contact.");
  });

  it("rejects a negative or fractional value", () => {
    expect(dealSchema.safeParse({ ...deal, value: "-1" }).success).toBe(false);
    expect(dealSchema.safeParse({ ...deal, value: "1200.50" }).success).toBe(false);
    expect(dealSchema.safeParse({ ...deal, value: "1200" }).success).toBe(true);
  });

  it("rejects a probability above 100 and accepts blank", () => {
    expect(dealSchema.safeParse({ ...deal, probability: "101" }).success).toBe(false);
    expect(dealSchema.safeParse({ ...deal, probability: "" }).success).toBe(true);
  });

  it("rejects an unknown stage", () => {
    expect(dealSchema.safeParse({ ...deal, stage: "archived" }).success).toBe(false);
  });

  it("requires a close date", () => {
    const result = dealSchema.safeParse({ ...deal, close_date: "" });
    expect(result.error?.issues[0].message).toBe("Choose a close date.");
  });
});

describe("activitySchema", () => {
  it("accepts a note without a follow-up", () => {
    expect(activitySchema.safeParse(activity).success).toBe(true);
  });

  it("rejects a blank description with the backend's wording", () => {
    const result = activitySchema.safeParse({ ...activity, description: "  " });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("A description is required.");
  });

  it("rejects an unknown type", () => {
    expect(activitySchema.safeParse({ ...activity, type: "meeting" }).success).toBe(false);
  });
});
