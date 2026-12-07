"use client";
import { useState } from "react";
import { diagnoseApiOnly } from "../lib/api";

const sample = Array.from({length:32},(_,i)=>`${40+Math.sin(i*.63)*8+(i%7===0?4:0)}, ${55+Math.sin((i-2)*.63)*5}`).join("\n");
type Excitation = {sampleSupport:boolean;rank:number;correlation:number;classification:string};
export function ProcessCharacterization(){
  const [text,setText]=useState(sample),[result,setResult]=useState<{lpm:string;excitation:Excitation}|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  async function run(){setBusy(true);setError("");setResult(null);try{
    const rows=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>line.split(/[\s,;]+/).map(Number));
    if(rows.length<8||rows.some(row=>row.length!==2||row.some(v=>!Number.isFinite(v))))throw Error("Enter at least eight rows with two finite numbers: controller output, process value.");
    if(rows.length>2000)throw Error("Use at most 2,000 paired samples per request.");
    const u=rows.map(row=>row[0]),y=rows.map(row=>row[1]);
    const [lpm,excitation]=await Promise.all([
      diagnoseApiOnly("lpm",{u,y,manual:false,u_min:0,u_max:100},value=>{if(!value||typeof value!=="object"||typeof (value as {classification?:unknown}).classification!=="string")throw Error("Unexpected LPM response.");return (value as {classification:string}).classification;}),
      diagnoseApiOnly("excitation",{u_series:u,y_series:y},value=>{if(!value||typeof value!=="object")throw Error("Unexpected excitation response.");return value as Excitation;}),
    ]);
    setResult({lpm,excitation});
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false)}}
  return <section className="panel process-characterization"><header><div><small>API-ONLY ANALYSIS · NO BROWSER MODEL</small><h2>Process characterization</h2></div><span className="sd-tag sd-tag--reading">LPM + excitation</span></header><p>Paste aligned controller output and process value samples, one pair per line. The prefilled values are illustrative only. This analysis sends only the parsed numeric arrays and fixed range parameters to the configured API after diagnosis consent.</p><label>Controller output, process value<textarea aria-label="Controller output and process value pairs" value={text} onChange={e=>setText(e.target.value)} rows={8}/></label><button className="sd-btn sd-btn--primary" onClick={run} disabled={busy}>{busy?"Analyzing…":"Run characterization"}</button>{error&&<p role="alert" className="bad">{error}</p>}{result&&<div className="characterization-results" aria-live="polite"><article><small>LOOP PERFORMANCE MONITOR</small><h3>{result.lpm.replaceAll("_"," ")}</h3><p>Classification for this submitted sample window; validate against operating context.</p></article><article><small>EXCITATION SUPPORT</small><h3>{result.excitation.classification.replaceAll("_"," ")}</h3><p>Sample support: {String(result.excitation.sampleSupport)} · rank {result.excitation.rank} · correlation {Number(result.excitation.correlation).toFixed(3)}</p></article></div>}</section>
}
