"use client";

import {
  Banner,
  Button,
  useDocumentInfo,
  useModal,
  useServerFunctions,
} from "@payloadcms/ui";
import { useEffect, useState } from "react";

/*
 * The publish and unpublish events scheduled for this document, listed at the top of its edit
 * view, with a control opening Payload's Schedule drawer. Payload shows them only inside that
 * drawer, so a page due to go live on Monday looks exactly like one that is not. Add it with
 * `scheduleExplainerField()` on a collection or global whose drafts have `schedulePublish`.
 *
 * Renders nothing when nothing is scheduled. A schedule only happens if something runs
 * Payload's job queue (`jobs.autoRun`, or a cron calling `/api/payload-jobs/run`).
 */

/** Payload's own server function that lists a document's upcoming schedules. */
const UPCOMING_SCHEDULES_FUNCTION = "get-upcoming-scheduled-publish";

/** The slug Payload's PublishButton gives its Schedule drawer: `undefined` on a global, as Payload writes it. */
const scheduleDrawerSlug = (id: number | string | undefined) =>
  `schedule-publish-${id}`;

type Upcoming = {
  input: { type?: "publish" | "unpublish" };
  waitUntil: Date | string;
};
type Schedule = { type: "publish" | "unpublish"; waitUntil: string };

const formatTime = (iso: string) =>
  new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));

export function ScheduleExplainer() {
  const { id, collectionSlug, globalSlug } = useDocumentInfo();
  const { serverFunction } = useServerFunctions();
  const { isModalOpen, toggleModal } = useModal();
  const [upcoming, setUpcoming] = useState<Schedule[]>([]);

  const drawerSlug = scheduleDrawerSlug(id);
  const drawerOpen = isModalOpen(drawerSlug);

  // Fetched again whenever the drawer closes, as it may have added or removed a schedule.
  useEffect(() => {
    if (drawerOpen || (!collectionSlug && !globalSlug)) return;
    if (collectionSlug && (id === undefined || id === null)) return;
    let current = true;
    // Typed as possibly synchronous, so wrapped to chain on.
    Promise.resolve(
      serverFunction({
        name: UPCOMING_SCHEDULES_FUNCTION,
        args: collectionSlug ? { collectionSlug, id } : { globalSlug },
      }),
    )
      .then((jobs) => {
        if (!current) return;
        setUpcoming(
          (jobs as Upcoming[]).map(({ input, waitUntil }) => ({
            type: input.type === "unpublish" ? "unpublish" : "publish",
            waitUntil: new Date(waitUntil).toISOString(),
          })),
        );
      })
      .catch(() => {
        if (current) setUpcoming([]);
      });
    return () => {
      current = false;
    };
  }, [collectionSlug, drawerOpen, globalSlug, id, serverFunction]);

  if (upcoming.length === 0) return null;

  // The server lists them soonest first.
  return (
    <Banner type="info">
      <p style={{ margin: "0 0 calc(var(--base) / 4)" }}>Scheduled:</p>
      <ul
        style={{
          listStyle: "disc",
          margin: "0 0 calc(var(--base) / 2)",
          paddingInlineStart: "var(--base)",
        }}
      >
        {upcoming.map(({ type, waitUntil }) => (
          <li key={`${type}-${waitUntil}`}>
            {`${type === "unpublish" ? "Unpublish" : "Publish"} at ${formatTime(waitUntil)}`}
          </li>
        ))}
      </ul>
      <Button
        buttonStyle="secondary"
        margin={false}
        onClick={() => toggleModal(drawerSlug)}
        size="small"
      >
        Change schedule
      </Button>
    </Banner>
  );
}
