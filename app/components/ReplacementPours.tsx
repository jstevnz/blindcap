import type {Snapshot} from '@/lib/engine';
import {replacementPours} from '@/lib/replacement-pours';
export default function ReplacementPours({event}:{event:Snapshot}){
 const pours=replacementPours(event);if(!pours.length)return null;
 return <aside className="notice replacement-pours" aria-label="Replacement cup assignments"><h3>Replacement pours — empty, then refill</h3><ul>{pours.map(row=><li key={row.participantId}><strong>Cup {row.cup}</strong><div><strong>{row.bottle}</strong><span>{row.name}</span><small>Replaces the original pour from {row.previous.join(', ')}.</small></div></li>)}</ul><p><strong>Empty the original liquid from each listed cup in every prepared tasting set before refilling.</strong> Refill with the replacement bottle shown above. Keep all other Cup #s unchanged.</p><p className="fine">Ice Breaker cups are unchanged. Check the current pour sheet before serving.</p></aside>;
}
