import type {PreparationProgress} from './preparation-progress';
export type PreparationUpdate={revision:number;phase:string;revealed:boolean;accepted:boolean;preparationProgress:PreparationProgress};
export function mergePreparationProgress(previous:PreparationProgress|null|undefined,next:PreparationProgress):PreparationProgress{
 const known=new Map(previous?.rows.map(row=>[row.participantId,row]));
 return {...next,rows:next.rows.map(row=>({...row,avatarUrl:known.get(row.participantId)?.avatarUrl??row.avatarUrl}))};
}
