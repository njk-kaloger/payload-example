import type { CustomComponent, RowLabelComponent, UIField } from "payload";

/*
 * Config for the package's admin components, so a host names none of their import paths.
 * Each is resolved through the host's import map: run `payload generate:importmap` after
 * using one for the first time.
 */

/**
 * An array's `admin.components.RowLabel`: the row's number and its own words, "Slide 01 —
 * Opening hours". `fields` are dotted paths within the row.
 */
export function rowLabel({
  singular,
  fields,
  separator,
}: {
  singular: string;
  fields: readonly string[];
  separator?: string;
}): RowLabelComponent {
  return {
    path: "@repo/payload/admin/row-label#RowLabel",
    clientProps: { singular, fields, separator },
  };
}

/**
 * A UI field listing the publish and unpublish events scheduled for the document, with a
 * control opening Payload's Schedule drawer. Put it first in `fields` on anything whose drafts
 * have `schedulePublish`.
 */
export function scheduleExplainerField(): UIField {
  return {
    name: "scheduleExplainer",
    type: "ui",
    admin: {
      components: {
        Field: "@repo/payload/admin/schedule-explainer#ScheduleExplainer",
      },
      disableListColumn: true,
    },
  };
}

/**
 * A UI field holding a button that previews the document's stored path with `suffix` on the
 * end, in a new tab: `previewLinkField({ label: "Preview thank-you page", suffix: "thank-you" })`.
 * For a second address a document owns without a record of its own. Hide it with `condition`
 * where that address does not exist.
 */
export function previewLinkField({
  name = "previewLink",
  label,
  suffix,
  pathField,
  unsavedNote,
  condition,
}: {
  name?: string;
  label: string;
  suffix: string;
  pathField?: string;
  unsavedNote?: string;
  condition?: NonNullable<UIField["admin"]>["condition"];
}): UIField {
  return {
    name,
    type: "ui",
    admin: {
      ...(condition ? { condition } : {}),
      components: {
        Field: {
          path: "@repo/payload/admin/preview-link#PreviewLink",
          clientProps: { label, suffix, pathField, unsavedNote },
        },
      },
      disableListColumn: true,
    },
  };
}

/**
 * "Where this {noun} is used", in a shared collection's sidebar: every record and global whose
 * blocks show the document, each a link to where it is edited, from the collection's
 * `whereUsedEndpoint` (`@repo/payload/usage`). Shown for one place and for none as well.
 */
export function whereUsedField({
  noun,
  name = "whereUsed",
  label = `Where this ${noun} is used`,
  description = `Every page showing this ${noun}, including drafts. Saving changes all of them.`,
  emptyNote = `Not used anywhere yet.`,
}: {
  noun: string;
  name?: string;
  label?: string;
  description?: string;
  emptyNote?: string;
}): UIField {
  return {
    name,
    type: "ui",
    admin: {
      position: "sidebar",
      components: {
        Field: {
          path: "@repo/payload/admin/where-used#WhereUsed",
          clientProps: { label, description, emptyNote },
        },
      },
      disableListColumn: true,
    },
  };
}

/**
 * A collection's `admin.components.edit.SaveButton` for a shared record, one that blocks place
 * by reference: before saving, it asks the collection\'s `whereUsedEndpoint` (the one
 * `whereUsedField` reads) and, when more than one block shows the record, waits for the
 * editor to confirm with every place listed. `noun` names the record in the warning.
 */
export function sharedSaveButton({ noun }: { noun: string }): CustomComponent {
  return {
    path: "@repo/payload/admin/shared-save-button#SharedSaveButton",
    clientProps: { noun },
  };
}
