import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { useDeletePreview } from "./useDeletePreview";

const PATH = { organization: "organizations", contact: "contacts", deal: "deals" } as const;
const NOUN = { organization: "Organization", contact: "Contact", deal: "Deal" } as const;

interface Props {
  kind: keyof typeof PATH;
  record: { id: number; name: string } | null;
  onClose: () => void;
  onDelete: (id: number) => Promise<unknown>;
  /** Where to go after deleting, for a record's own page */
  thenGoTo?: string;
}

/** Confirm dialog for deleting an organization, contact or deal, with the counts from the server. */
export function DeleteDialog({ kind, record, onClose, onDelete, thenGoTo }: Props) {
  const preview = useDeletePreview(record ? `/${PATH[kind]}/${record.id}` : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  async function confirm() {
    if (!record) return;
    setBusy(true);
    setError(null);
    try {
      await onDelete(record.id);
      toast.success(`${NOUN[kind]} deleted`);
      onClose();
      if (thenGoTo) navigate(thenGoTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ConfirmDelete
      open={record !== null}
      onOpenChange={(open) => {
        if (!open) {
          setError(null);
          onClose();
        }
      }}
      kind={kind}
      name={record?.name ?? ""}
      counts={preview.data}
      loading={preview.isPending}
      busy={busy}
      error={error}
      onConfirm={confirm}
    />
  );
}
