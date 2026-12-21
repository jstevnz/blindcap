export type EventDetails={date?:string;location?:string};
// Dates are calendar days, not timestamps; UTC formatting prevents a day shift on phones.
export function eventDetails(value:unknown):EventDetails{
 if(value===undefined||value===null)return {};
 if(typeof value!=='object'||Array.isArray(value))throw new Error('Enter an event date and location, or leave them blank.');
 const input=value as Record<string,unknown>,result:EventDetails={};
 if(input.date!==undefined&&input.date!==null&&input.date!==''){
  if(typeof input.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.date))throw new Error('Choose a valid event date.');
  const date=new Date(input.date+'T12:00:00Z');
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==input.date||input.date<'1900-01-01'||input.date>'2200-12-31')throw new Error('Choose a valid event date.');
  result.date=input.date;
 }
 if(input.location!==undefined&&input.location!==null&&input.location!==''){
  if(typeof input.location!=='string')throw new Error('Enter a location of up to 300 characters.');
  const location=input.location.trim();
  if(location.length>300||/[\x00-\x1f\x7f]/.test(location))throw new Error('Enter a location of up to 300 characters on one line.');
  if(location)result.location=location;
 }
 return result;
}
export function eventDateLabel(date?:string){return date?new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')):'To be announced';}
export function eventDetailsCopy(details?:EventDetails){return `When: ${eventDateLabel(details?.date)}\nWhere: ${details?.location||'To be announced'}`;}
