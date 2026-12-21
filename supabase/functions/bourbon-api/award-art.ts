// Artwork belongs to a series identity, never to a participant or a coincidentally matching award name.
export const YORKTOWN_SERIES_ID='f8f85a04-51e9-4d2e-9570-f1fed1086a20';
export type AwardArtworkVariant='compact'|'detailed';
export function seriesAwardArtwork(kind:'winner'|'swill',seriesId?:string|null,variant:AwardArtworkVariant='compact'){
 if(seriesId!==YORKTOWN_SERIES_ID)return null;
 const award=kind==='winner'?'tumbler':'swill',name=variant==='detailed'?'detail':'icon';
 return {svg:`/awards/yorktown-${award}-${name}-v1.svg`,png:`/awards/yorktown-${award}-${name}-v1.png`,alt:kind==='winner'?'The Yorktown Tumbler trophy':'The Swill Award silver medal with red, white and blue ribbon'};
}
export function winnerArtwork(seriesId?:string|null,variant:AwardArtworkVariant='compact'){return seriesAwardArtwork('winner',seriesId,variant);}
export function singleAwardSeries(awards:readonly {seriesId?:string|null;wins:number;swills?:number}[],kind:'winner'|'swill'){
 const ids=new Set(awards.filter(a=>(kind==='winner'?a.wins:a.swills??0)>0).map(a=>a.seriesId??''));
 return ids.size===1?[...ids][0]||undefined:undefined;
}
export function singleWinnerSeries(awards:readonly {seriesId?:string|null;wins:number}[]){return singleAwardSeries(awards,'winner');}
