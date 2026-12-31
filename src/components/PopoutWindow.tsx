import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

let opened = 0;

/**
 * Renders its children in a second window. They stay part of this React tree, so the call's state, camera and
 * video decoder do not move. electron/call-window.mjs has to allow the window.
 */
export function PopoutWindow({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    // A new name each time: a window that is still closing must not be handed back.
    const child = window.open("about:blank", `liney-call-${++opened}`);
    if (!child) {
      close.current();
      return;
    }
    const doc = child.document;
    doc.title = title;
    for (const { name, value } of Array.from(document.documentElement.attributes)) doc.documentElement.setAttribute(name, value);
    document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
      const copy = node.cloneNode(true) as Element;
      // about:blank has no folder of its own to resolve a relative stylesheet against.
      if (node instanceof HTMLLinkElement) copy.setAttribute("href", node.href);
      doc.head.append(copy);
    });
    doc.body.className = "call-window";
    setBody(doc.body);
    const closedByUser = () => close.current();
    child.addEventListener("pagehide", closedByUser);
    return () => {
      child.removeEventListener("pagehide", closedByUser);
      child.close();
      setBody(null);
    };
  }, [title]);

  return body ? createPortal(children, body) : null;
}
