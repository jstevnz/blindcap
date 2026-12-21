"use client";
import BlindParticipationDialog from "./BlindParticipationDialog";
import { useEffect, useState } from "react";
import { request } from "@/lib/browser";
import MemberPicker from "./MemberPicker";
type Team = {
  blindHandoff?:{id:string;title:string;revision:number;hostedByMe:boolean;coordinatorId:string;hostName:string}|null;
  revision: number;
  canManage: boolean;
  primaryHostId: string;
  admins: {
    id: string;
    name: string;
    status: string;
    primary: boolean;
    blind?: boolean;
    emergency?: boolean;
    hostingInvitation?:string|null;
  }[];
};
export {mailingCsv} from "./PhysicalMailingList";
export default function EventTeam({
  id,
  onChanged,
  onHandoff,
  revision,
}: {
  id: string;
  onChanged: () => Promise<void>;
  onHandoff?: (nextUrl:string)=>void;
  revision?:number;
}) {
  const [handoffOpen,setHandoffOpen]=useState(false),[handoffCoordinator,setHandoffCoordinator]=useState<{id:string;name:string}>();
  const [team, setTeam] = useState<Team | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  async function load() {
    const latest:Team=await request(`/api/events/${id}/team`);
    setTeam(old=>!old||latest.revision>=old.revision?latest:old);
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [id,revision]);
  async function run(f: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function update(ids: string[]) {
    const result=await request(`/api/events/${id}/team`, {
      revision: team!.revision,
      adminIds: ids,
    });
    await load();
    await onChanged();
    setNotice(result.hostEmailWarning??"Event admins updated. New admins have been emailed a hosting invitation.");
  }
  return (
    <>
      <section className="panel">
        <h2>Hosting & event admins</h2>
        {team?.blindHandoff&&<div className="notice host-handoff-callout"><h3>Planning to taste blind?</h3><p>You currently have host access. Save your participants, then hand hosting to someone else and seal your access to bottle submissions, pour sheets and unrevealed results.</p><button type="button" disabled={busy} onClick={()=>{const other=team.admins.find(p=>p.id!==team.blindHandoff!.coordinatorId&&!p.blind&&p.status==='active');setHandoffCoordinator(other?{id:other.id,name:other.name}:undefined);setHandoffOpen(true);}}>Assign host & participate blind</button><p className="fine">Your saved participants and invitations are kept. Adding a co-admin below keeps your own host access.</p></div>}
        {handoffOpen&&team?.blindHandoff&&<BlindParticipationDialog event={team.blindHandoff} initialCoordinator={handoffCoordinator} mode="lock" busy={busy} error={error} onCancel={()=>{setHandoffOpen(false);setError("");}} onConfirm={coordinatorId=>run(async()=>{const result=await request(`/api/events/${id}/blind-access`,{operation:'lock',revision:team.blindHandoff!.revision,title:team.blindHandoff!.title,confirmed:true,coordinatorId});setHandoffOpen(false);const target=result.nextUrl??'/';if(onHandoff)onHandoff(target);else location.replace(target);})}/>}

        <button
          type="button"
          className="text-button"
          disabled={busy}
          onClick={() => run(load)}
        >
          Refresh admin team
        </button>
        <p>
          Co-admins can manage setup, invitations, scoring and reveal, and
          request confirmed participants’ mailing addresses. Only the primary
          host or site owner can change this team. Event deletion remains with
          the primary host or site owner.
        </p>
        {team?.admins.map((p) => (
          <div className="row-between" key={p.id}>
            <p>
              <strong>{p.name}</strong> ·{" "}
              {p.blind
                ? "Event creator · participating blind"
                : p.emergency
                  ? "Emergency admin"
                  : p.primary
                    ? "Primary host"
                    : "Co-admin"}
              {p.status !== "active" ? " · Inactive" : ""}
              {p.hostingInvitation==='pending'?' · Awaiting hosting acceptance':p.hostingInvitation==='accepted'?' · Hosting accepted':''}
              {team.canManage&&p.hostingInvitation==='pending'&&<button type="button" className="text-button" disabled={busy} onClick={()=>run(async()=>{await request(`/api/events/${id}/host`,{operation:'resend',recipientId:p.id});setNotice('Hosting invitation resent.');})}>Resend hosting invitation</button>}
            </p>
            {team.canManage && !p.primary && !p.emergency && (
              <button
                className="text-button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Remove ${p.name} as an event admin?`))
                    run(() =>
                      update(
                        team.admins
                          .filter((x) => !x.primary && x.id !== p.id)
                          .map((x) => x.id),
                      ),
                    );
                }}
              >
                Remove co-admin
              </button>
            )}
          </div>
        ))}
        {team?.canManage && team.admins.length < 9 && (
          <details className="coadmin-option"><summary>Add a co-admin · keep my host access</summary><p>This shares host controls. It does not make you blind. To hand off hosting and participate blind, use the option above.</p><MemberPicker
            onClear={() => {}}
            onSelect={(p) => {
              if (team.admins.some((x) => x.id === p.id)) {
                setError("This member is already an event admin.");
                return;
              }
              if (
                window.confirm(
                  `Give ${p.displayName} full admin controls for this event, including access to confirmed participants’ mailing addresses?`,
                )
              )
                run(() =>
                  update([
                    ...team.admins.filter((x) => !x.primary).map((x) => x.id),
                    p.id,
                  ]),
                );
            }}
          /></details>
        )}
      </section>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
    </>
  );
}
