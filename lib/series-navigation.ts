export type SeriesEditionNavigation={eventId:string|null;eventTitle:string;year:number;phase:string;revealed:boolean;canOpen:boolean;host?:boolean};
export function activeSeriesEditions<T extends SeriesEditionNavigation>(editions:readonly T[]){
 return editions.filter(e=>e.eventId&&e.canOpen&&!(e.phase==='complete'&&e.revealed)).sort((a,b)=>b.year-a.year);
}
export function seriesEventReturn(edition:SeriesEditionNavigation){
 return {href:`/event/${encodeURIComponent(edition.eventId!)}?resume=current`,action:edition.host?'Resume hosting':'Return to event',status:edition.phase==='setup'?'Getting ready':edition.phase==='complete'?'Waiting for The Reveal':'Tasting in progress'};
}
