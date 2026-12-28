/** Canonical producer labels. Sourced brands stay separate; only approved aliases merge. */
export const distilleries=["Angel’s Envy","Buffalo Trace","Bulleit","Coppercraft","Daryl Proof","Four Roses","Garrison Brothers","Heaven Hill","James B. Beam","Liberty Pole / Mingo Creek Craft","Maker’s Mark","Nashville Barrel Company","Old Forester","Penelope / MGP","Preservation Distillery","Western Spirits / Three Springs","Widow Jane","Wild Turkey","Willett","Woodford Reserve"] as const;
const key=(name:string)=>name.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases=new Map<string,string>(distilleries.map(name=>[key(name),name]));
for(const [canonical,names] of [
 ['Willett',['Wilett','Willet']],
 ['Woodford Reserve',['Woodford']],
 ['James B. Beam',['James B. Beam Distilling Co.','James B. Beam Distilling Company']],
 ['Angel’s Envy',['Louisville Distilling Company','Louisville Distilling Co']],
 ['Buffalo Trace',['Old Van Winkle Distillery','Van Winkle Distillery','Van Winkle','Pappy Van Winkle']],
 ['Penelope / MGP',['Penelope Bourbon / MGP']],
 ['Nashville Barrel Company',['Nashville Barrel Company / MGP']],
] as [string,string[]][])for(const name of names)aliases.set(key(name),canonical);
export function distilleryLabel(value:string){const trimmed=value.trim().replace(/\s+/g,' ');return aliases.get(key(trimmed))??trimmed;}
export function isKnownDistillery(value:string){return aliases.has(key(value));}
