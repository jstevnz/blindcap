/** Profile names are authoritative; the legacy display field is only a fallback for old records. */
export function profileName(p: {first_name?:string|null;last_name?:string|null;full_name?:string|null;display_name?:string|null}) {
  return [p.first_name,p.last_name].filter(Boolean).join(" ").trim() || p.full_name?.trim() || p.display_name?.trim() || "Participant";
}
export function participantFullName(p:{firstName?:string;lastName?:string;name:string}) {
  return [p.firstName,p.lastName].filter(Boolean).join(" ").trim() || p.name.trim();
}
/** Resolve names against the entire roster, so labels stay stable across rounds. */
export function eventNames(people: readonly {id:string;name:string;firstName?:string;lastName?:string}[]) {
  const rows=people.map(p=>{const full=participantFullName(p).replace(/\s+/g," ");return {...p,full,first:p.firstName?.trim()||full.split(" ")[0],last:p.lastName?.trim()||full.split(" ").slice(1).join(" ")};});
  const key=(name:string)=>name.normalize("NFKC").toLocaleLowerCase("en-US");
  return Object.fromEntries(rows.map(p=>{
    const peers=rows.filter(other=>key(other.first)===key(p.first));
    let name=p.first;
    if(peers.length>1){
      const initial=Array.from(p.last)[0];
      name=initial?`${p.first} ${initial.toLocaleUpperCase("en-US")}.`:p.full;
      if(!initial||peers.some(other=>other.id!==p.id&&key(Array.from(other.last)[0]??"")===key(initial)))name=p.full;
    }
    return [p.id,name||p.full||"Participant"];
  }));
}
