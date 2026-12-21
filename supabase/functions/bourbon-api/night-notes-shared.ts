export const nightNoteFields=[
 {key:'happyHour',label:'Happy Hour',hint:'Where you met, who joined and memorable moments.'},
 {key:'roulette',label:'Credit Card Roulette',hint:'Who picked up the tab, and the story behind it.'},
 {key:'swill',label:'The reigning Swill',hint:'Who wore the medal and how proudly they wore it.'},
 {key:'dinner',label:'Dinner & thank-yous',hint:'Restaurant, who treated the group, and anything worth remembering.'},
 {key:'transport',label:'The ride',hint:'Driver, the private jet on wheels, and stories from the journey.'},
 {key:'tasting',label:'Back at the bar',hint:'The tasting, the venue and how the night finished.'},
 {key:'other',label:'Other stories & quotes',hint:'Running jokes, memorable quotes and anything else to preserve.'},
] as const;
export type NightNoteKey=typeof nightNoteFields[number]['key'];
export type NightNotes=Record<NightNoteKey,{text:string;include:boolean}>;
export function emptyNightNotes():NightNotes{return Object.fromEntries(nightNoteFields.map(f=>[f.key,{text:'',include:false}])) as NightNotes;}
export function validateNightNotes(value:unknown):NightNotes{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Enter valid night notes.');
 const input=value as Record<string,unknown>,notes=emptyNightNotes();
 if(Object.keys(input).some(k=>!nightNoteFields.some(f=>f.key===k)))throw new Error('Choose a supported night-notes section.');
 for(const field of nightNoteFields){const raw=input[field.key];if(raw===undefined)continue;if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Enter valid night notes.');const row=raw as Record<string,unknown>;if(typeof row.text!=='string'||row.text.length>2000||typeof row.include!=='boolean')throw new Error('Keep each section under 2,000 characters and choose whether to offer it for the recap.');notes[field.key]={text:row.text.trim(),include:row.include};}
 return notes;
}
export function selectedNightStory(notes:NightNotes){return nightNoteFields.flatMap(field=>{const note=notes[field.key];return note.include&&note.text.trim()?[`${field.label}\n${note.text.trim()}`]:[];}).join('\n\n');}
export function supportsNightHistory(year:number,hasEvent:boolean){return hasEvent&&year>=2026;}
export function appendNightStory(message:string,story:string){
 if(!story.trim())return message;
 const combined=`THE NIGHT BEYOND THE POURS\n\n${story}\n\n${message}`;
 if(combined.length>16000)throw new Error('Shorten the message before adding these details (16,000 characters maximum).');
 return combined;
}
