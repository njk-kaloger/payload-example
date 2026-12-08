/** Something an author can type into: a rich text editor's text, or a plain input. */
export const EDITABLE_SELECTOR =
  '[contenteditable="true"], input:not([type="hidden"]):not([disabled]), textarea, select';

function focusAtEnd(element: HTMLElement) {
  element.focus();
  if (element.isContentEditable) {
    const selection = window.getSelection();
    selection?.selectAllChildren(element);
    selection?.collapseToEnd();
  }
}

/** How long a cell's fields take to finish mounting, generously: Lexical and nested groups arrive late. */
const SETTLE_MS = 1000;

/**
 * Focuses the first editable inside `container` — with the caret after its words, for rich
 * text — so the click that opened a cell is the only click it takes to start typing.
 *
 * Fields do not mount in document order: a link cell's icon input is there before the
 * nested link group renders its label, and a Lexical editor arrives a moment after its
 * field. So this keeps watching for a short while and moves focus to whatever is now first,
 * until the author has moved focus themselves. Returns a function that stops watching.
 */
export function focusOnceMounted(container: HTMLElement): () => void {
  let focused: HTMLElement | null = null;
  const focusFirst = () => {
    // The author has moved on: never pull focus back.
    if (focused && document.activeElement !== focused) return stop();
    const first = container.querySelector<HTMLElement>(EDITABLE_SELECTOR);
    if (first && first !== focused) {
      focusAtEnd(first);
      focused = first;
    }
  };
  const observer = new MutationObserver(focusFirst);
  const timer = window.setTimeout(() => stop(), SETTLE_MS);
  function stop() {
    observer.disconnect();
    window.clearTimeout(timer);
  }
  observer.observe(container, { childList: true, subtree: true });
  focusFirst();
  return stop;
}
