"use client";
import type {PostEventAccess} from '@/lib/post-event-access';
import NightNotes from './NightNotes';
import PostEventRecap from './PostEventRecap';
export default function PostEventTools({access,onPublished,children}:{access:PostEventAccess|null|undefined;onPublished?:()=>void;children?:React.ReactNode}){
 if(!access)return null;
 const tools=<section className="panel post-event-tools" aria-labelledby="wrap-up-heading"><p className="eyebrow">EVENT WRAP-UP · ORGANIZERS ONLY</p><h2 id="wrap-up-heading">Close out the night</h2><p>Review and personalize the recap, check the recipients, then send it to this year’s participants. The sent recap also becomes part of the event’s history.</p><p className="fine">Your blind-participant status stays intact. This option is available now that results have been revealed; it does not restore host controls.</p>{access.canManageNotes&&<NightNotes editionId={access.editionId}/>}<PostEventRecap editionId={access.editionId} title={access.title} onPublished={onPublished} buttonLabel="Preview & send wrap-up email"/></section>;
 return access.wrapUpSentAt?<details className="panel post-event-admin"><summary>Admin edit</summary><p className="fine">Close-out email sent {new Date(access.wrapUpSentAt).toLocaleDateString()}. Organizer notes and delivery details are saved here.</p>{children}{tools}</details>:tools;
}
