"use client";
import {bourbonOnlyCopy} from "@/lib/event-details";
import { useState } from "react";
export type BottleInput = {
  bourbonConfirmed?:boolean;
  name: string;
  distillery: string;
  proof: string | number | null;
};
export default function BottleEntryForm({
  initial,
  bourbonOnly=false,
  onSave,
  busy,
  label = "Save my bottle",
}: {
  initial?: BottleInput | null;
  bourbonOnly?:boolean;
  onSave: (b: BottleInput) => Promise<void>;
  busy: boolean;
  label?: string;
}) {
  const [b, setBottle] = useState<BottleInput>(
    initial ?? { name: "", distillery: "", proof: "" },
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if(!bourbonOnly||b.bourbonConfirmed)onSave(b);
      }}
    >
      <label>
        Bottle name
        <input
          required
          maxLength={150}
          value={b.name}
          onChange={(e) => setBottle({ ...b, bourbonConfirmed:false, name: e.target.value })}
        />
      </label>
      <label>
        Distillery
        <input
          required
          maxLength={150}
          value={b.distillery}
          onChange={(e) => setBottle({ ...b, bourbonConfirmed:false, distillery: e.target.value })}
        />
      </label>
      <label>
        Proof
        <input
          required
          type="number"
          min="0.1"
          max="200"
          step="any"
          value={b.proof ?? ""}
          onChange={(e) => setBottle({ ...b, bourbonConfirmed:false, proof: e.target.value })}
        />
      </label>
      {bourbonOnly&&<><p className="notice">{bourbonOnlyCopy}</p><label className="checkbox-label"><input type="checkbox" required checked={!!b.bourbonConfirmed} onChange={event=>setBottle({...b,bourbonConfirmed:event.target.checked})} disabled={busy}/><span>I confirm this bottle is bourbon.</span></label></>}
      <button disabled={busy||(bourbonOnly&&!b.bourbonConfirmed)}>{label}</button>
    </form>
  );
}
