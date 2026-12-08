import type { ClientField } from "payload";

/*
 * Helpers for a grid editor drawn over rows that hold one group per column slot (`cell1`,
 * `cell2`, …), which is how a table's or a comparison's rows are stored when cells follow
 * their column by position.
 *
 * Payload's form state is flat: a slot's group is not one entry but one per leaf —
 * `rows.0.cell2.text`, `rows.0.cell2.link.label`, `rows.0.cell2.link.linkType` … — so
 * moving or clearing a whole cell means writing every leaf. These helpers read the leaf
 * paths from the slot's own client field definition rather than listing them, so a field
 * added to the slot later is moved with it.
 */

/** A slot's value leaves, as dotted paths relative to the slot: `text`, `link.url`, `icon`. */
export function cellLeafPaths(fields: readonly ClientField[]): string[] {
  return fields.flatMap((field) => {
    if (!("name" in field) || !field.name) return [];
    if (field.type === "group" && "fields" in field) {
      return cellLeafPaths(field.fields).map((leaf) => `${field.name}.${leaf}`);
    }
    return [field.name];
  });
}

/**
 * What a cleared leaf holds. Everything empties to `null` — Payload's form shows a field set
 * to `undefined` as empty but saves its old value — except a link field's type
 * (`createLinkField`), which is a required radio: `null` there would fail validation on every row of an otherwise valid
 * table, so it returns to the field's own default.
 */
export function emptyLeafValue(leaf: string): unknown {
  return leaf.endsWith("linkType") ? "internal" : null;
}

/** Reads a dotted path out of nested row data. */
export function readLeaf(data: unknown, leaf: string): unknown {
  return leaf
    .split(".")
    .reduce<unknown>(
      (value, key) =>
        value && typeof value === "object"
          ? (value as Record<string, unknown>)[key]
          : undefined,
      data,
    );
}

export type LeafWrite = { path: string; value: unknown };

/** What a cleared leaf holds; grids whose cells have other required fields pass their own. */
export type EmptyLeafValue = (leaf: string) => unknown;

/**
 * Every leaf write that removing the column at `removedIndex` needs, so each value stays
 * under its heading: cells follow their column by position only, so each slot from the
 * removed one on takes its right-hand neighbour's values, and the last slot in use is
 * emptied. Nothing outside the slots — such as the `id` Payload gives every row — is read
 * or written.
 */
export function shiftCellsLeft({
  rows,
  rowsPath,
  slots,
  leaves,
  removedIndex,
  emptyValue = emptyLeafValue,
}: {
  rows: readonly Record<string, unknown>[];
  rowsPath: string;
  /** The slots of the columns the table has, in order. */
  slots: readonly string[];
  leaves: readonly string[];
  removedIndex: number;
  emptyValue?: EmptyLeafValue;
}): LeafWrite[] {
  return rows.flatMap((row, rowIndex) =>
    slots.slice(removedIndex).flatMap((slot, offset) => {
      const neighbour = slots[removedIndex + offset + 1];
      return leaves.map((leaf) => {
        const moved =
          neighbour === undefined ? undefined : readLeaf(row[neighbour], leaf);
        return {
          path: `${rowsPath}.${rowIndex}.${slot}.${leaf}`,
          value: moved ?? emptyValue(leaf),
        };
      });
    }),
  );
}

/** Empties one slot on every row: a new column must not reveal values a removed one left behind. */
export function clearSlot({
  rowCount,
  rowsPath,
  slot,
  leaves,
  emptyValue = emptyLeafValue,
}: {
  rowCount: number;
  rowsPath: string;
  slot: string;
  leaves: readonly string[];
  emptyValue?: EmptyLeafValue;
}): LeafWrite[] {
  return Array.from({ length: rowCount }, (_, rowIndex) =>
    leaves.map((leaf) => ({
      path: `${rowsPath}.${rowIndex}.${slot}.${leaf}`,
      value: emptyValue(leaf),
    })),
  ).flat();
}
