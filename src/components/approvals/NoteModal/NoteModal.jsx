import { useState } from "react";
import { Button } from "@/components/ui/Button/Button";
import { Field, Textarea } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";

/** Small confirmation dialog that captures a note (reject, decline, etc.). */
export function NoteModal({ open, title, description, label = "Note", confirmLabel, tone = "default", required, onClose, onConfirm }) {
  const [note, setNote] = useState("");
  const submit = (e) => {
    e.preventDefault();
    if (onConfirm(note)) {
      setNote("");
      onClose();
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      tone={tone}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} type="submit" form="note-modal-form" disabled={required && !note.trim()}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form id="note-modal-form" onSubmit={submit}>
        <Field label={label} required={required}>
          {(id) => <Textarea id={id} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
      </form>
    </Modal>
  );
}
