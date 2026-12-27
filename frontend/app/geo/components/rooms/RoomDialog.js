"use client";

/**
 * A question over the room: leave this game, swap with this player. The
 * same sheet as the sign-in one (accounts.css, motion.css), so it
 * arrives, dims the room, takes the focus and leaves the same way.
 */

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../../lib/motion";
import { DIALOG_EXIT_MS } from "../AccountDialog";

export default function RoomDialog({ title, children, onClose }) {
  const dialog = useRef(null);
  const leaving = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const node = dialog.current;
    node.showModal?.();
    return () => {
      clearTimeout(leaving.current);
      node.close?.();
    };
  }, []);
  const close = () => {
    if (leaving.current) return;
    if (prefersReducedMotion()) {
      onCloseRef.current?.();
      return;
    }
    dialog.current?.classList.add("pe-dialog-leaving");
    leaving.current = setTimeout(() => onCloseRef.current?.(), DIALOG_EXIT_MS);
  };
  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      // A tap on the dimmed room behind the sheet closes it.
      onClick={(event) => {
        if (event.target === dialog.current) close();
      }}
      className="pe-account-dialog pe-room-dialog"
      aria-labelledby="room-dialog-title"
    >
      <div className="pe-account-sheet ui-card">
        <h2 id="room-dialog-title" className="ui-h2">{title}</h2>
        {typeof children === "function" ? children(close) : children}
      </div>
    </dialog>
  );
}
