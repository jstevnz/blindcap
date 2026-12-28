"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {distilleries,distilleryLabel,isKnownDistillery} from '@/lib/distilleries';
export default function DistilleryPicker({value,onChange,disabled=false,required=true}:{value:string;onChange:(value:string)=>void;disabled?:boolean;required?:boolean}){
 const id=useId(),input=useRef<HTMLInputElement>(null),[custom,setCustom]=useState(!!value&&!isKnownDistillery(value));
 const known=isKnownDistillery(value),standard=distilleryLabel(value);
 useEffect(()=>{input.current?.setCustomValidity(value&&!known&&!custom?'Choose a listed distillery or select Not listed to enter a new producer.':'');},[value,known,custom]);
 return <div className="distillery-picker" style={{marginBottom:18}}><label htmlFor={id} style={{marginBottom:0}}>Distillery / producer</label><input id={id} ref={input} list={custom?undefined:`${id}-options`} required={required} disabled={disabled} maxLength={150} value={value} autoComplete="off" placeholder={custom?'Enter the producer shown on the bottle':'Search or choose a distillery'} onChange={e=>onChange(e.target.value)}/>
 <datalist id={`${id}-options`}>{distilleries.map(name=><option key={name} value={name}/>)}</datalist>
 {known&&value.trim()!==standard&&<p className="fine">Saved as <strong>{standard}</strong>.</p>}
 <button type="button" className="text-button" disabled={disabled} onClick={()=>{setCustom(v=>!v);input.current?.focus();}}>{custom?'Back to standard distilleries':'Not listed? Enter a new producer'}</button>
 {custom&&!known&&value.trim()&&<p className="fine">New producer name. Your host can review it in bottle details. It stays separate until a standard match is confirmed.</p>}
 </div>;
}
