"""Request and response models.

Request models carry the validation messages the browser shows, so the same
wording comes from the API and from the client-side Zod schema.
"""

from __future__ import annotations

import re
from datetime import date as Date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from . import dates

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityKind = Literal["note", "call", "email"]

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _strip(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


class _Base(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=False)


# ---------------------------------------------------------------- organizations


class OrganizationIn(_Base):
    name: str = Field(min_length=1, max_length=200)
    website: str | None = Field(default=None, max_length=300)
    industry: str | None = Field(default=None, max_length=100)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("name")
    @classmethod
    def name_required(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("A name is required.")
        return value.strip()

    @field_validator("website", "industry", "notes")
    @classmethod
    def optional_text(cls, value: str | None) -> str | None:
        return _strip(value)


class OrganizationPatch(_Base):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    website: str | None = Field(default=None, max_length=300)
    industry: str | None = Field(default=None, max_length=100)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("name")
    @classmethod
    def name_required(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not value.strip():
            raise ValueError("A name is required.")
        return value.strip()

    @field_validator("website", "industry", "notes")
    @classmethod
    def optional_text(cls, value: str | None) -> str | None:
        return _strip(value)


class OrganizationOut(_Base):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    deal_count: int


class OrganizationList(_Base):
    items: list[OrganizationOut]
    total: int


class OrganizationDelete(_Base):
    deleted: bool
    contacts: int
    deals: int


class SummaryRow(_Base):
    id: int
    name: str
    extra: str | None = None


class OrganizationDetail(_Base):
    organization: OrganizationOut
    contacts: list[ContactOut]
    deals: list[DealOut]


# --------------------------------------------------------------------- contacts


class ContactIn(_Base):
    name: str = Field(min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=300)
    phone: str | None = Field(default=None, max_length=50)
    job_title: str | None = Field(default=None, max_length=100)
    organization_id: int
    status: Status = "lead"

    @field_validator("name")
    @classmethod
    def name_required(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("A name is required.")
        return value.strip()

    @field_validator("email")
    @classmethod
    def email_shape(cls, value: str | None) -> str | None:
        cleaned = _strip(value)
        if cleaned is not None and not EMAIL.match(cleaned):
            raise ValueError("Use an address like name@company.com.")
        return cleaned

    @field_validator("phone", "job_title")
    @classmethod
    def optional_text(cls, value: str | None) -> str | None:
        return _strip(value)


class ContactPatch(_Base):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=300)
    phone: str | None = Field(default=None, max_length=50)
    job_title: str | None = Field(default=None, max_length=100)
    organization_id: int | None = None
    status: Status | None = None

    @field_validator("name")
    @classmethod
    def name_required(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not value.strip():
            raise ValueError("A name is required.")
        return value.strip()

    @field_validator("email")
    @classmethod
    def email_shape(cls, value: str | None) -> str | None:
        cleaned = _strip(value)
        if cleaned is not None and not EMAIL.match(cleaned):
            raise ValueError("Use an address like name@company.com.")
        return cleaned

    @field_validator("phone", "job_title")
    @classmethod
    def optional_text(cls, value: str | None) -> str | None:
        return _strip(value)


class ContactOut(_Base):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status


class ContactList(_Base):
    items: list[ContactOut]
    total: int


class ContactDelete(_Base):
    deleted: bool


class TimelineEvent(_Base):
    kind: Literal["activity", "stage"]
    id: int
    type: str
    text: str
    record_type: Literal["contact", "deal"]
    record_id: int
    record_name: str
    context: str | None
    occurred_on: str
    follow_up_on: str | None = None
    follow_up_done: bool = False
    editable: bool = True


class ContactDetail(_Base):
    contact: ContactOut
    organization: OrganizationOut | None
    timeline: list[TimelineEvent]


# ------------------------------------------------------------------------ deals


class DealIn(_Base):
    name: str = Field(min_length=1, max_length=200)
    organization_id: int | None = None
    main_contact_id: int
    stage: Stage
    value_cents: int = Field(ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: Date

    @field_validator("name")
    @classmethod
    def name_required(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("A name is required.")
        return value.strip()


class DealPatch(_Base):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    organization_id: int | None = None
    main_contact_id: int | None = None
    stage: Stage | None = None
    value_cents: int | None = Field(default=None, ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: Date | None = None

    @field_validator("name")
    @classmethod
    def name_required(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not value.strip():
            raise ValueError("A name is required.")
        return value.strip()


class DealMove(_Base):
    stage: Stage
    index: int = Field(ge=0)


class DealOut(_Base):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    main_contact_id: int
    main_contact_name: str
    stage: Stage
    value_cents: int
    probability: int
    close_date: str
    position: int
    late: bool


class DealList(_Base):
    items: list[DealOut]
    total: int


class DealDelete(_Base):
    deleted: bool


class DealDetail(_Base):
    deal: DealOut
    organization: OrganizationOut | None
    main_contact: ContactOut
    timeline: list[TimelineEvent]


class DealMoveResult(_Base):
    deal: DealOut
    totals: dict[str, dict[str, int]]


class StageColumn(_Base):
    stage: Stage
    count: int
    value_cents: int
    expected_cents: int
    cards: list[DealOut]


class Pipeline(_Base):
    columns: list[StageColumn]
    totals: dict[str, int]


# -------------------------------------------------------------------- activities


class ActivityBase(_Base):
    type: ActivityKind
    description: str = Field(min_length=1, max_length=2000)
    occurred_on: Date = Field(default_factory=dates.today)
    follow_up_on: Date | None = None
    follow_up_done: bool = False

    @field_validator("description")
    @classmethod
    def text_required(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("A description is required.")
        return value.strip()

    @model_validator(mode="after")
    def follow_up_without_date_is_not_done(self):
        if self.follow_up_on is None and self.follow_up_done:
            self.follow_up_done = False
        return self


class ActivityIn(ActivityBase):
    contact_id: int | None = None
    deal_id: int | None = None

    @model_validator(mode="after")
    def exactly_one_owner(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("An activity belongs to exactly one contact or deal.")
        return self


class ActivityPatch(_Base):
    type: ActivityKind | None = None
    description: str | None = Field(default=None, min_length=1, max_length=2000)
    occurred_on: Date | None = None
    follow_up_on: Date | None = None
    follow_up_done: bool | None = None

    @field_validator("description")
    @classmethod
    def text_required(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not value.strip():
            raise ValueError("A description is required.")
        return value.strip()


class ActivityOut(_Base):
    id: int
    type: ActivityKind
    contact_id: int | None
    deal_id: int | None
    description: str
    occurred_on: str
    follow_up_on: str | None
    follow_up_done: bool


class ActivityDelete(_Base):
    deleted: bool


# --------------------------------------------------------------------- dashboard


class MonthPoint(_Base):
    month: str
    label: str
    revenue_cents: int
    deals_won: int


class FunnelRow(_Base):
    stage: Stage
    count: int
    value_cents: int
    expected_cents: int


class FollowUp(_Base):
    id: int
    description: str
    record_type: Literal["contact", "deal"]
    record_id: int
    record_name: str
    due_on: str
    overdue: bool


class FollowUpGroups(_Base):
    overdue: list[FollowUp]
    upcoming: list[FollowUp]


class Dashboard(_Base):
    revenue_won_cents: int
    deals_won: int
    open_pipeline_cents: int
    open_expected_cents: int
    open_count: int
    months: list[MonthPoint]
    funnel: list[FunnelRow]
    recent: list[TimelineEvent]
    follow_ups: FollowUpGroups


# ----------------------------------------------------------------------- options


class Option(_Base):
    id: int
    name: str


class ContactOption(Option):
    organization_id: int | None
    organization_name: str | None


class Options(_Base):
    items: list[Option]


class ContactOptions(_Base):
    items: list[ContactOption]


OrganizationDetail.model_rebuild()
ContactDetail.model_rebuild()
DealDetail.model_rebuild()
