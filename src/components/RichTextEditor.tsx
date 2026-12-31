import { lazy, Suspense, type ComponentProps } from "react";

// The editor (tiptap + ProseMirror, ~450 KB) is downloaded only when an editor is shown.
const Editor = lazy(() => import("./RichTextEditorImpl"));

export const RichTextEditor = (props: ComponentProps<typeof Editor>) => (
  <Suspense
    fallback={
      <div
        role="status"
        aria-label="Loading editor"
        className="min-h-[240px] rounded-md border border-input bg-muted/40 animate-pulse"
      />
    }
  >
    <Editor {...props} />
  </Suspense>
);

export default RichTextEditor;
