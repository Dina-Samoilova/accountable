"""Pydantic request and response models. Names become the TypeScript type names."""

from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StrictInt

from backend.core.schemas import Stamps

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
Kind = Literal["note", "call", "email", "stage_change", "status_change", "deleted_link"]
LabelType = Literal["contact", "deal"]


# Ids are 64-bit integers; a larger id can't exist, so refuse it as a bad value.
RecordId = Annotated[int, Field(ge=1, le=2**63 - 1)]


# ---- Requests. Fields are lenient so the rules can give plain-word messages. ----


class OrganizationIn(BaseModel):
    name: str | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None


class ContactIn(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: RecordId | None = None
    status: str | None = None


class DealIn(BaseModel):
    name: str | None = None
    organization_id: RecordId | None = None
    contact_id: RecordId | None = None
    stage: str | None = None
    value: StrictInt | None = None
    probability: StrictInt | None = None
    close_date: str | None = None


class MoveIn(BaseModel):
    stage: str | None = None
    before_id: RecordId | None = None
    after_id: RecordId | None = None
    close_date: str | None = None


class ActivityIn(BaseModel):
    kind: str | None = None
    description: str | None = None
    date: str | None = None
    contact_id: RecordId | None = None
    deal_id: RecordId | None = None
    follow_up_date: str | None = None
    done: bool | None = None


class DoneIn(BaseModel):
    done: bool = True


# ---- Responses ----


class OrganizationOut(Stamps):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None


class OrganizationListItem(OrganizationOut):
    contact_count: int
    deal_count: int
    open_pipeline_value: int


class ContactOut(Stamps):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status


class DealOut(Stamps):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value: int
    probability: int
    close_date: date | None
    position: float
    late: bool


class OrganizationDetail(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]


class ContactDetail(ContactOut):
    deals: list[DealOut]


class DeletePreview(BaseModel):
    name: str
    contacts: int = 0
    deals: int = 0
    activities: int = 0


class ActivityOut(Stamps):
    id: int
    kind: Kind
    contact_id: int | None
    deal_id: int | None
    description: str
    date: date
    follow_up_date: date | None
    done: bool
    from_value: str | None
    to_value: str | None
    is_automatic: bool


class TimelineEntry(ActivityOut):
    label: str | None = None
    label_type: LabelType | None = None
    label_id: int | None = None


class TimelinePage(BaseModel):
    items: list[TimelineEntry]
    next_cursor: str | None


class PipelineColumn(BaseModel):
    stage: Stage
    count: int
    total: int
    expected: int
    hidden_count: int
    cards: list[DealOut]


class PipelineOut(BaseModel):
    columns: list[PipelineColumn]
    open_value: int
    expected_revenue: int
    open_count: int
    late_count: int


class Headline(BaseModel):
    expected_revenue: int
    open_value: int
    open_count: int
    won_this_month: int
    win_rate: float | None
    late_count: int


class StageBlock(BaseModel):
    stage: Stage
    count: int
    value: int
    expected: int


class MonthFigure(BaseModel):
    month: str
    revenue: int
    count: int


class FunnelStep(BaseModel):
    stage: Stage
    count: int
    value: int
    share: int | None


class DashboardOut(BaseModel):
    headline: Headline
    pipeline: list[StageBlock]
    months: list[MonthFigure]
    funnel: list[FunnelStep]
    follow_ups: list[TimelineEntry]
    recent_activity: list[TimelineEntry]


class SearchResult(BaseModel):
    id: int
    name: str
    detail: str | None


class SearchResults(BaseModel):
    organizations: list[SearchResult]
    contacts: list[SearchResult]
    deals: list[SearchResult]
