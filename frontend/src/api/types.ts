import type { components } from "./schema";

type S = components["schemas"];

export type Organization = S["OrganizationOut"];
export type OrganizationListItem = S["OrganizationListItem"];
export type OrganizationDetail = S["OrganizationDetail"];
export type OrganizationInput = S["OrganizationIn"];
export type Contact = S["ContactOut"];
export type ContactDetail = S["ContactDetail"];
export type ContactInput = S["ContactIn"];
export type Deal = S["DealOut"];
export type DealInput = S["DealIn"];
export type MoveInput = S["MoveIn"];
export type Activity = S["ActivityOut"];
export type ActivityInput = S["ActivityIn"];
export type TimelineEntry = S["TimelineEntry"];
export type TimelinePage = S["TimelinePage"];
export type DeletePreview = S["DeletePreview"];
export type PipelineColumn = S["PipelineColumn"];
export type Pipeline = S["PipelineOut"];
export type Dashboard = S["DashboardOut"];
export type Stage = S["DealOut"]["stage"];
export type Status = S["ContactOut"]["status"];
export type TimelineKind = "contacts" | "deals" | "organizations";
