import { Mail, NotebookPen, Phone, type LucideIcon } from "lucide-react";

export const KINDS = [
  { value: "note", label: "Note", icon: NotebookPen },
  { value: "call", label: "Call", icon: Phone },
  { value: "email", label: "Email", icon: Mail },
] as const satisfies readonly { value: string; label: string; icon: LucideIcon }[];

export const KIND_ICON: Record<string, LucideIcon> = {
  note: NotebookPen,
  call: Phone,
  email: Mail,
};
