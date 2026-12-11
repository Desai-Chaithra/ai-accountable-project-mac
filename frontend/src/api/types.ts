/** View models and route state that the API does not define. */

import type { components } from "./generated";

type Schemas = components["schemas"];

export type Organization = Schemas["OrganizationOut"];
export type OrganizationDetail = Schemas["OrganizationDetail"];
export type OrganizationIn = Schemas["OrganizationIn"];
export type OrganizationPatch = Schemas["OrganizationPatch"];

export type Contact = Schemas["ContactOut"];
export type ContactDetail = Schemas["ContactDetail"];
export type ContactIn = Schemas["ContactIn"];
export type ContactPatch = Schemas["ContactPatch"];

export type Deal = Schemas["DealOut"];
export type DealDetail = Schemas["DealDetail"];
export type DealIn = Schemas["DealIn"];
export type DealPatch = Schemas["DealPatch"];

export type Activity = Schemas["ActivityOut"];
export type ActivityIn = Schemas["ActivityIn"];
export type ActivityPatch = Schemas["ActivityPatch"];
export type TimelineEvent = Schemas["TimelineEvent"];

export type Dashboard = Schemas["Dashboard"];
export type Pipeline = Schemas["Pipeline"];
export type StageColumn = Schemas["StageColumn"];

export type OrganizationOption = Schemas["Option"];
export type ContactOption = Schemas["ContactOption"];

export type Stage = Deal["stage"];
export type Status = Contact["status"];
export type ActivityKind = Activity["type"];

export type SortDirection = "asc" | "desc";

export type TableState = {
  q: string;
  sort: string | null;
  dir: SortDirection;
  status?: string;
  stage?: string;
};

export type FollowUpItem = Dashboard["follow_ups"]["overdue"][number];
