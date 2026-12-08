"use client";

import { useRowLabel } from "@payloadcms/ui";

/*
 * An array row's label with the row's own words after its number — "Slide 01 — Opening
 * hours" — so a collapsed list says which row is which; Payload's own label is the number
 * alone. Several fields can be joined ("Head office — Sydney").
 *
 * Set through `rowLabel()` (`@repo/payload/fields`), which names this component and passes
 * the props. A row with none of its fields filled in yet keeps the number alone.
 */

export type RowLabelProps = {
  /** What one row is called: "Slide". */
  singular: string;
  /** The fields whose words follow the number, as dotted paths within the row. */
  fields: readonly string[];
  /** Between the number and the words, and between each field's words. Defaults to " — ". */
  separator?: string;
};

const read = (data: unknown, path: string): unknown =>
  path
    .split(".")
    .reduce<unknown>(
      (value, key) =>
        value && typeof value === "object"
          ? (value as Record<string, unknown>)[key]
          : undefined,
      data,
    );

export function RowLabel({
  singular,
  fields,
  separator = " — ",
}: RowLabelProps) {
  const { data, rowNumber } = useRowLabel<
    Record<string, unknown> | undefined
  >();
  const numbered = `${singular} ${String((rowNumber ?? 0) + 1).padStart(2, "0")}`;
  const words = fields
    .map((field) => read(data, field))
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean);

  return (
    // Payload's own row label: its class, and no pointer events, so a click opens the row.
    <span className="row-label" style={{ pointerEvents: "none" }}>
      {[numbered, ...words].join(separator)}
    </span>
  );
}
