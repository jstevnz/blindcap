"use client";
import {bottleDropOff} from "@/lib/bottle-drop-off";
import EventBrand from "./EventBrand";
import { useEffect, useState } from "react";
import { request } from "@/lib/browser";
import BottleEntryForm, { type BottleInput } from "./BottleEntryForm";
type Welcome = {
  seriesId?: string|null;
  icebreakerEnabled?: boolean;
  cupNumbering?: "fixed";
  scoringVersion?: number;
  eventType: string;
  id: string;
  title: string;
  phase: string;
  revision: number;
  accepted: boolean;
  participantId: string | null;
  logoUrl?: string | null;
  ownBottle: BottleInput | null;
  winnerAward: string;
  swillAward: string;
  admin: boolean;
};
export default function EventWelcome({ id }: { id: string }) {
  const [data, setData] = useState<Welcome | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    setData(
      await request(`/api/events/${id}/enrollment`, { operation: "welcome" }),
    );
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load().catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [id]);
  async function run(f: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await f();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="event-main">
      <p className="eyebrow">WELCOME TO YOUR EVENT</p>
      <EventBrand logoUrl={data?.logoUrl} title={data?.title ?? "Your event"} seriesId={data?.seriesId} />
      <h1>{data?.title ?? "Your invitation."}</h1>
      {error && (
        <p className="error" role="alert">
          {error} <a href="/">Sign in or check your approval status →</a>
        </p>
      )}
      {data && (
        <>
          <section className="panel">
            <h2>Bring a bottle. Keep the mystery.</h2>
            <p>
              Each participant brings one bottle and judges every round. {data.cupNumbering === "fixed" && "Each bottle keeps the same Cup # throughout this tasting."}
              You judge every round, including your own anonymous bottle. Your bottle details stay
              hidden from the other tasters.
            </p>
            {data.icebreakerEnabled && <p className="notice">This event includes an Ice Breaker before bourbon Round 1. Your host will introduce the challenge when it begins. Enter your bourbon details below as usual.</p>}
            {data.eventType === "bourbon-tasting" && (
              <details>
                <summary>Bourbon Tasting rules</summary>
                {data.scoringVersion === 2 ? <>
                  <p>Everyone tastes every bottle in Round 1. Rate aroma, flavor, smoothness and enjoyment from 1–5, contributing up to 20 points. Choose Another Round for 80 points or Pass for zero. Any number of pours can receive either decision.</p>
                  <p>With 2–4 bottles, Round 2 of 2 is the Final Champions Pour with two bottles. With 5–16 bottles, Round 2 of 3 keeps the top half (rounded up), and Round 3 of 3 is the Final Champions Pour with the top half again (at least two). Rank each remaining pour once. Preference ranking contributes up to 80 points, and your original profile ratings carry forward for 20. </p>
                  <p>Advancement earns a higher scoring band within 0–100. The Final Champions Pour winner earns {data.winnerAward}, and last across the full field earns {data.swillAward}. Earlier rounds show blind cup comparisons between rounds. After the Final Champions Pour, wait for the host’s announcement; championship comparisons become available at The Reveal. The Reveal stays locked with a yellow waiting icon until the host reveals the results. It then shows a green check; open it to see bottle names, owners, final rankings and awards.</p>
                </> : <p>Rank every pour once and rate each attribute from 1 to 10. Preference contributes 80%, with 20% for the four tasting attributes. Your host controls round advancement and the final reveal.</p>}
                {data.accepted && (
                  <a href={`/event/${id}/rules`}>
                    Read the complete event rules →
                  </a>
                )}
              </details>
            )}
            {!data.accepted && !data.admin && (
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await request("/api/community", {
                      operation: "accept",
                      eventId: id,
                      participantId: data.participantId,
                    });
                    setNotice(
                      "Invitation accepted. Add the bottle you plan to bring.",
                    );
                  })
                }
              >
                Accept invitation & complete event profile
              </button>
            )}
          </section>
          {data.accepted && data.phase === "setup" && (
            <section className="panel">
              <p className="eyebrow">YOUR EVENT PROFILE</p>
              <h2>The bottle you plan to bring</h2>
              <p>
                Enter the bottle name, distillery and proof. You can update
                these before the host prepares the event. If your bottle changes
                at the last minute, ask the host to correct it before tasting
                begins.
              </p>
              <aside className="notice"><strong>Keep your bottle hidden</strong><p>{bottleDropOff}</p></aside>
              <BottleEntryForm
                key={`${data.ownBottle?.name ?? ""}:${data.ownBottle?.proof ?? ""}`}
                initial={data.ownBottle}
                busy={busy}
                onSave={(values) =>
                  run(async () => {
                    await request(`/api/events/${id}`, {
                      type: "bottle-entry",
                      revision: data.revision,
                      ...values,
                    });
                    setNotice(
                      "Your bottle details are saved. The host will let you know when the event is ready.",
                    );
                  })
                }
              />
            </section>
          )}
          {data.accepted && data.phase !== "setup" && (
            <section className="panel">
              <h2>
                {data.phase === "complete"
                  ? "The event has finished."
                  : "The event is ready to begin."}
              </h2>
              <p>
                Your host will open the tasting flights. Follow the cup numbers
                on your screen.
              </p>
              <a className="button" href={`/event/${id}`}>
                Enter the tasting room →
              </a>
            </section>
          )}
          {data.accepted && data.phase === "setup" && data.ownBottle && (
            <p className="notice">
              Your event profile is complete. Waiting for the other participants
              and the host.
            </p>
          )}
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      <p>
        <a href="/">← Home</a>
      </p>
    </main>
  );
}
