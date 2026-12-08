"use client";

import {
  ConfirmationModal,
  FormSubmit,
  useConfig,
  useDocumentInfo,
  useEditDepth,
  useForm,
  useFormModified,
  useHotkey,
  useModal,
  useOperation,
} from "@payloadcms/ui";
import { useRef, useState } from "react";

import {
  countUses,
  type UsagePlace,
  type UsageResponse,
  WHERE_USED_ENDPOINT,
} from "../usage/types";

/*
 * The Save button for a shared record: one that blocks place by reference, so a single save
 * changes every page showing it at once. A table, a disclaimer, a form.
 *
 * Before saving an existing record, it asks the collection's `whereUsedEndpoint` (the one the
 * `WhereUsed` sidebar list reads). Shown by more than one block,
 * the save waits for a confirmation listing every place; shown by one or none, it saves at once,
 * so the warning appears only when it says something. If the places cannot be fetched it still
 * asks, saying it could not check, rather than saving unwarned.
 *
 * It replaces Payload's own `SaveButton` (`admin.components.edit.SaveButton`) and keeps what
 * that does: the label, disabled until something changes, and Cmd/Ctrl+S, which goes through
 * the same check. A shared record is meant to have no drafts, so this Save is its publish.
 */

export type SharedSaveButtonProps = {
  /** What the record is called in the warning: "form", "table". */
  noun: string;
};

type Check =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "shared"; places: UsagePlace[]; uses: number }
  | { status: "unknown" };

export function SharedSaveButton({ noun }: SharedSaveButtonProps) {
  const { id, collectionSlug, uploadStatus } = useDocumentInfo();
  const { config } = useConfig();
  const { submit } = useForm();
  const modified = useFormModified();
  const operation = useOperation();
  const editDepth = useEditDepth();
  const { openModal } = useModal();
  const ref = useRef<HTMLButtonElement>(null);
  const [check, setCheck] = useState<Check>({ status: "idle" });

  const modalSlug = `shared-save-${editDepth}`;
  const disabled =
    (operation === "update" && !modified) ||
    uploadStatus === "uploading" ||
    check.status === "checking";

  useHotkey({ cmdCtrlKey: true, editDepth, keyCodes: ["s"] }, (event) => {
    event.preventDefault();
    event.stopPropagation();
    ref.current?.click();
  });

  const save = async () => {
    await submit();
    setCheck({ status: "idle" });
  };

  const handleClick = async () => {
    if (uploadStatus === "uploading") return;
    // A new record is shown nowhere yet.
    if (operation === "create" || id === undefined || id === null) {
      void submit();
      return;
    }

    setCheck({ status: "checking" });
    try {
      const response = await fetch(
        `${config.serverURL}${config.routes.api}/${collectionSlug}/${id}/${WHERE_USED_ENDPOINT}`,
        { credentials: "include" },
      );
      if (!response.ok) throw new Error(String(response.status));
      const { places } = (await response.json()) as UsageResponse;
      const uses = countUses(places);
      if (uses <= 1) {
        setCheck({ status: "idle" });
        void submit();
        return;
      }
      setCheck({ status: "shared", places, uses });
    } catch {
      setCheck({ status: "unknown" });
    }
    openModal(modalSlug);
  };

  return (
    <>
      <FormSubmit
        buttonId="action-save"
        disabled={disabled}
        onClick={() => void handleClick()}
        ref={ref}
        size="medium"
        type="button"
      >
        {check.status === "checking" ? "Checking…" : "Save"}
      </FormSubmit>
      <ConfirmationModal
        body={<Warning check={check} noun={noun} />}
        cancelLabel="Keep editing"
        className="shared-save"
        confirmingLabel="Saving…"
        confirmLabel={
          check.status === "shared"
            ? `Save and update all ${check.uses}`
            : "Save anyway"
        }
        heading={
          check.status === "shared"
            ? `This ${noun} is shown in ${check.uses} places`
            : `This ${noun} may be shown on other pages`
        }
        modalSlug={modalSlug}
        onCancel={() => setCheck({ status: "idle" })}
        onConfirm={save}
      />
    </>
  );
}

function Warning({ check, noun }: { check: Check; noun: string }) {
  if (check.status !== "shared") {
    return (
      <p>
        Could not check where this {noun} is shown. Saving changes it on every
        page that shows it, as soon as you save.
      </p>
    );
  }
  return (
    <>
      <p>
        Saving changes it everywhere below, as soon as you save. If one page
        needs something different, make a separate {noun} for it instead.
      </p>
      <ul className="shared-save__places">
        {check.places.map((place) => (
          <li key={`${place.kind}|${place.slug}|${place.id ?? ""}`}>
            <span className="shared-save__title">
              {place.title}
              {place.draft ? (
                <span className="shared-save__draft"> · not published</span>
              ) : null}
            </span>
            {place.detail ? (
              <span className="shared-save__detail">{place.detail}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}
