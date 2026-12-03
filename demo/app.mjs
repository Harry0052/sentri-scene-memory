/** @typedef {{kind:"enter"|"leave"|"unknown",zone?:string,start:number,end:number,quality:string,reason:string}} SceneEvent */
const $ = (name) => document.getElementById(name);
const video = $("video"), select = $("clip"), kind = $("kind"), query = $("query");
const overlays = $("zones"), list = $("list");
let report, scene, pending, selected, mediaUrl, mediaRequest=0;
const time = (n) => n.toFixed(2) + " s";
function element(tag,value,cls) {
  const node=document.createElement(tag); node.textContent=value;
  if(cls)node.className=cls;
  return node;
}
function seek(t) {
  if(video.readyState<1) {pending=t;return;}
  video.pause();
  video.currentTime=Math.min(t,video.duration);
  pending=null;
}
video.addEventListener('loadedmetadata',()=>{if(pending!=null)seek(pending);});
$("overlay").addEventListener('change',()=>overlays.toggleAttribute("hidden",!$("overlay").checked));
function changeClip() {
  scene=report.clips.find(c=>c.id===select.value);
  selected=pending=null;
  $("viewer").textContent=scene.title;
  $("selection").textContent="Choose a timestamp to seek to evidence.";
  $("summary").textContent=scene.observations.length+" sampled frames · "+time(scene.duration)+" analyzed";
  const source=element("a",scene.credit); source.href=scene.source_url;
  const license=element("a",scene.license); license.href=scene.license_url;
  $("credit").replaceChildren("Video excerpt by ",source," · ",license," · Trimmed, audio removed.");
  const currentRequest=++mediaRequest;
  video.removeAttribute("src");
  video.load();
  if(mediaUrl)URL.revokeObjectURL(mediaUrl);
  mediaUrl=null;
  // Bundle small replay clips as in-memory blobs, independent of host Range behavior.
  fetch(scene.source).then(response=>{
    if(!response.ok)throw Error("Could not load clip");
    return response.blob();
  }).then(blob=>{
    if(currentRequest!==mediaRequest)return;
    mediaUrl=URL.createObjectURL(new Blob([blob],{type:"video/webm"}));
    video.src=mediaUrl;
  }).catch(()=>{
    if(currentRequest===mediaRequest)$("selection").textContent="Could not load the selected clip.";
  });
  overlays.setAttribute("viewBox","0 0 "+scene.x+" "+scene.y);
  overlays.replaceChildren();
  for(const [[x,y,w,h],i] of Object.values(scene.zones).map((box,index)=>[box,index])){
    const rect=document.createElementNS("http://www.w3.org/2000/svg","rect");
    for(const [k,v] of Object.entries({x,y,width:w,height:h,fill:"none",stroke:i?"#f9b565":"#91e1bb","stroke-width":1.5}))rect.setAttribute(k,v);
    overlays.append(rect);
  }
  render();
}
function render() {
  list.replaceChildren();
  const q=query.value.trim().toLowerCase();
  const events=scene.events.filter(e=>(!kind.value||e.kind===kind.value)&&(!q||[e.kind,e.zone,e.reason,scene.object].join(" ").toLowerCase().includes(q)));
  $("count").textContent=events.length+" of "+scene.events.length+" intervals · "+scene.object;
  for(const event of events) {
    const li=element("li","","event"), button=element("button","");
    button.type="button";
    const heading=event.kind[0].toUpperCase()+event.kind.slice(1)+(event.zone?" · "+event.zone:"");
    const info=element("span",heading,event.kind);
    info.append(element("span",event.reason,"reason"));
    button.append(element("span",time(event.start),"at"),info);
    button.setAttribute("aria-current",String(selected===event));
    button.addEventListener('click',()=>{
      selected=event; list.querySelectorAll('button').forEach(b=>b.setAttribute("aria-current",String(b===button)));
      seek(event.start);
      $("selection").textContent=heading+" | "+time(event.start)+" to "+time(event.end)+". "+event.quality+".";
    });
    li.append(button); list.append(li);
  }
  if(!events.length)list.append(element("li","No matching intervals."));
}
try {
  const response=await fetch("report.json");
  if(!response.ok)throw Error("Could not load evidence");
  report=await response.json();
  if(report.schema_version!==1)throw Error("Unsupported report format");
  for(const clip of report.clips){ const option=element("option",clip.title);option.value=clip.id;select.append(option); }
  select.addEventListener("change",changeClip);
  kind.addEventListener("change",render);
  query.addEventListener("input",render);
  changeClip();
} catch(error){ $("summary").textContent="Evidence could not be loaded."; console.error(error); }
