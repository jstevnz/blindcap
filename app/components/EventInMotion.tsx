import TasterPreparationSteps from "./TasterPreparationSteps";
import type {EventSummary} from "@/lib/event-management";
import {eventReturn} from "@/lib/portal-events";
import LoadingLink from "./LoadingLink";

export default function EventInMotion({event,others=[]}:{event:EventSummary;others?:EventSummary[]}) {
 const resume=eventReturn(event);
 return <div className="portal-active-event">
   <p className="eyebrow">Your event in motion</p>
   <div className="portal-event-state"><span className="portal-event-status"><span aria-hidden="true">●</span> {resume.status}</span><span>{resume.role}</span></div>
   <h2>{event.title}</h2>
   <p>{resume.description}</p>
   {event.preparation&&!event.managing&&<TasterPreparationSteps {...event.preparation}/>}
   <LoadingLink className="button portal-pill" href={resume.href}>{resume.action} <span aria-hidden="true">→</span></LoadingLink>
   {others.length>0 && <details className="portal-other-events"><summary>Other events in motion ({others.length})</summary><ul className="portal-list">{others.map(other=>{const target=eventReturn(other);return <li key={other.id}><LoadingLink href={target.href}>{other.title} →</LoadingLink><small>{target.status} · {target.role}</small></li>;})}</ul></details>}
 </div>;
}
