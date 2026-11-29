"use client";

import { useEffect, useState } from "react";
import ConfirmButton from "../../../ConfirmButton";

const ticked = () => [...document.querySelectorAll("input[name='to'][form='tracker-send']")].filter((b) => b.checked).map((b) => b.value);

/**
 * Selection bar, Guest tracker (owner, 2026-11-29): "Add to the RSVP list · N" for the ticked guests. The tick
 * boxes belong to the send form, so their values are copied into this form as they change.
 */
export default function RsvpBulkAdd({ action, eventId }) {
  const [picked, setPicked] = useState([]);
  useEffect(() => {
    const update = () => setPicked(ticked());
    update();
    document.addEventListener("change", update);
    return () => document.removeEventListener("change", update);
  }, []);
  if (!picked.length) return null;
  return (
    <form action={action} className="rsvp-bulk">
      <input type="hidden" name="event" value={eventId} />
      {picked.map((v) => <input key={v} type="hidden" name="contact" value={v} />)}
      <ConfirmButton
        className="btn gold small"
        title={`Add ${picked.length} ${picked.length === 1 ? "guest" : "guests"} to the RSVP list?`}
        items={[
          "Anyone not marked Coming yet becomes Coming",
          "Each is added once as a complimentary Guest, VIP or Organizer: no fee, outside capacity",
          "Anyone already on the RSVP list (same name, or the only registration with their email) is linked, not added twice",
          "Nothing is emailed",
        ]}
        yes="Yes, add them"
      >
        Add to RSVP list · {picked.length}
      </ConfirmButton>
    </form>
  );
}
