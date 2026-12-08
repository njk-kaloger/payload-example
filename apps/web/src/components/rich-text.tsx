import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import { RichText as LexicalRichText } from "@payloadcms/richtext-lexical/react";

/* A Lexical rich text field as HTML, styled by `.rich-text` in globals.css. */
export function RichText({
  data,
}: {
  data: SerializedEditorState | null | undefined;
}) {
  if (!data) return null;
  return <LexicalRichText className="rich-text" data={data} />;
}
