import {eventDateLabel,type EventDetails as Details} from '@/lib/event-details';
export default function EventDetails({details}:{details?:Details}){
 return <dl className="event-details"><div><dt>When</dt><dd>{details?.date?<time dateTime={details.date}>{eventDateLabel(details.date)}</time>:'To be announced'}</dd></div><div><dt>Where</dt><dd>{details?.location||'To be announced'}</dd></div></dl>;
}
export function EventDetailsFields({initial,disabled=false}:{initial?:Details;disabled?:boolean}){
 return <div className="event-details-fields"><label>Event date (optional)<input type="date" name="eventDate" min="1900-01-01" max="2200-12-31" defaultValue={initial?.date??''} disabled={disabled}/></label><label>Location / address (optional)<input name="eventLocation" maxLength={300} defaultValue={initial?.location??''} placeholder="To be announced" disabled={disabled}/></label><p className="fine">Leave these blank if plans aren’t final. Add or change them later in Edit event. Saved details appear on the event page and in new invitation emails.</p></div>;
}
