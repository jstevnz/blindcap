import {seriesAwardArtwork} from "@/lib/award-art";
import AwardIcon from "./AwardIcon";
export type HistoryStanding = {id?:string;name:string;bottle:string;proof?:number;place?:number;score?:number;award?:string;mine?:boolean};
export default function HistoryStandings({entries,seriesId,winnerAward="The Yorktown Tumbler",swillAward="The Swill Award"}:{seriesId?:string|null;entries:HistoryStanding[];winnerAward?:string;swillAward?:string}){
 const sorted=[...entries].sort((a,b)=>(a.place??Infinity)-(b.place??Infinity));
 return <ol className="history-standings" aria-label="Final standings">{sorted.map((row,index)=>{
  const kind=row.award==="winner"||row.award==="swill"?row.award:undefined;
  return <li key={row.id??index} className={`history-standing${kind?` history-standing-${kind}`:""}`}>
   <div className="history-standing-place"><span className="fine">Final rank</span><strong>{row.place?`#${row.place}`:"—"}</strong></div>
   <div className="history-standing-identity"><strong className="history-standing-name">{row.name}</strong><span className="history-standing-bottle">{row.bottle||"Bottle not recorded"}</span>{row.mine&&<span className="history-standing-own">Your bottle</span>}
    {kind&&<span className="history-standing-award"><AwardIcon kind={kind} seriesId={seriesId}/>{!seriesAwardArtwork(kind,seriesId)&&<strong>{kind==="winner"?winnerAward:swillAward}</strong>}</span>}
   </div>
   <div className="history-standing-numbers"><span><small>Proof</small><strong>{row.proof??"—"}</strong></span>{row.score!==undefined&&<span><small>Final score</small><strong>{row.score.toFixed(2)}</strong></span>}</div>
  </li>;
 })}</ol>;
}
