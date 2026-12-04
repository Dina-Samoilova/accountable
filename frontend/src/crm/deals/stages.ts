import type { Stage } from "../../api/types";

export const STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
export const OPEN_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation"];
export const CLOSED_STAGES: Stage[] = ["won", "lost"];

export const STAGE_LABEL: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const DEFAULT_PROBABILITY: Record<Stage, number> = {
  new: 5,
  qualified: 20,
  proposal: 50,
  negotiation: 70,
  won: 100,
  lost: 0,
};

/** Solid colors for charts and chips. Text is the readable ink on that fill. */
export const STAGE_COLOR: Record<Stage, { solid: string; tint: string; text: string }> = {
  new: { solid: "#06D6A0", tint: "var(--stage-new-tint)", text: "#073B4C" },
  qualified: { solid: "#FFC145", tint: "var(--stage-qualified-tint)", text: "#073B4C" },
  proposal: { solid: "#F78C6B", tint: "var(--stage-proposal-tint)", text: "#073B4C" },
  negotiation: { solid: "#118AB2", tint: "var(--stage-negotiation-tint)", text: "#FFFFFF" },
  won: { solid: "#073B4C", tint: "var(--stage-won-tint)", text: "#FFFFFF" },
  lost: { solid: "#8FA5AC", tint: "var(--stage-lost-tint)", text: "#073B4C" },
};

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

/** Open and past its expected close date. Closing today is not late. */
export function isLate(deal: { stage: Stage; close_date: string | null }, today: string): boolean {
  return isOpen(deal.stage) && deal.close_date !== null && deal.close_date < today;
}

export function expectedRevenue(value: number, probability: number): number {
  return (value * probability) / 100;
}
