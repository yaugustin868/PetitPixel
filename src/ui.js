"use strict";
const $=id=>document.getElementById(id);
const icons={
  open:"M3 18V5h7l2 3h9v3H7l-4 8h15l4-8",
  save:"M4 3h13l4 4v14H3V3h1M8 3v6h8V3M7 21v-8h10v8",
  focus:"M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
  flipX:"M12 3v2m0 4v2m0 4v2m0 3v1M8 5v14H2zM16 5v14h6z",
  flipY:"M3 12h2m4 0h2m4 0h2m3 0h1M5 8h14V2zM5 16h14v6z",
  turn:"M14 3a7 7 0 0 1 7 7m-4-3 4 4 2-5M3 10h11v11H3z",
  tone:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 3v18m3-14v10m3-8v6",
  pipette:"M14 6l4 4M5 21l-2-2 1-4L15 4q3-4 6 0 1 2-1 4L9 20zM10 6l8 8",
  layers:"M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  down:"M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5",
  sliders:"M3 7h5m4 0h9M3 17h10m4 0h4M8 4v6h4V4zM13 14v6h4v-6z",
  image:"M3 3h18v18H3zM3 17l6-6 4 4 3-3 5 5M15 7v1h1V7z",
  grid:"M3 3h18v18H3zM9 3v18m6 0V3M3 9h18M3 15h18",
  spark:"M10 3l2.5 7L20 13l-7.5 2.5L10 22l-2.5-6.5L1 13l6.5-3zM19 2v6m-3-3h6",
  list:"M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"
};
document.querySelectorAll('i[data-i]').forEach(i=>i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[i.dataset.i]+'"/></svg>');
const indexed=a=>a.map((_,i)=>i);
const key="petit-pixel-v1";
let cal={},paths=indexed(roads),prints=indexed(stamps);
const samples={};
let pendingPhotos=0;
function mergeColors(obj){
  if(!obj||typeof obj!=="object"||Array.isArray(obj))throw Error();
  const normalized={};
  for(const [id,c] of Object.entries(obj)){
    const [r,p,s,t=0]=id.split(',').map(Number);
    if(!roads[r]||!stamps[p]||!forms[s]||![0,1,2,3].includes(t)||(t?colorKey(r,p,s,t):[r,p,s].join(','))!==id||typeof c!=="string"||!/^#[0-9a-f]{6}$/i.test(c))throw Error();
    normalized[colorKey(r,p,s,t)]=c;
  }
  Object.assign(cal,normalized);
}
function loadSamples(obj={}){
  for(const [k,url] of Object.entries(obj)){
    const [r,p,m,t=0]=k.split(",").map(Number);
    if(!roads[r]||!stamps[p]||!Number.isInteger(m)||m<0||m>15||![0,1,2,3].includes(t)||k!==photoKey(r,p,m,t)||
      typeof url!=="string"||url.length>20000||!/^data:image\/(webp|png);base64,[a-z0-9+/=]+$/i.test(url))throw Error();
  }
  for(const [k,url] of Object.entries(obj)){
    samples[k]=url;
    pendingPhotos++;
    const img=new Image();
    img.onload=img.onerror=()=>{
      if(samples[k]===url&&img.naturalWidth===48&&img.naturalHeight===48)photos.set(k,img);
      if(--pendingPhotos===0){
        atlas=null;surfaceCache.clear();
        if($("color").open)dirty=true;
        else if(source)generate()
      }
    };
    img.src=url;
  }
}
try{
  const v=JSON.parse(localStorage.getItem(key));
  if(v){mergeColors(v.cal); paths=paths.filter(r=>v.paths.includes(r)); prints=prints.filter(p=>!p||v.prints.includes(p));if(!paths.length&&!prints.some(opaque))paths=indexed(roads);loadSamples(v.samples)}
}catch{}
function persist(){
  try{localStorage.setItem(key,JSON.stringify({paths,prints,cal,samples}));return true}catch{return false}
}
let notice;
function toast(message){
  const t=$("toast");
  (document.querySelector('dialog[open]')||document.body).append(t);
  t.textContent=message;t.style.display="block";clearTimeout(notice);
  notice=setTimeout(()=>t.style.display="none",3200);
}
const create=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};
let source,plan,w,h,mode=3,zoom=1,selected=-1,focusKey=null,grid=false,layer,serial=0;
let activeFeatures,activeAlgorithm,activeDirections,activeResult,quietTimer,worker;
let lastMaterial="balanced",lastQuiet=85;
const results=new Map();
for(const [id,a] of Object.entries(algorithms))$("algorithm").add(new Option(a.name,id));
function setAlgorithm(id){
  $("algorithm").value=id;
  $("algorithmTip").textContent=algorithms[id].tip;
  if(id!=="classic")lastMaterial=id;
  $("quiet").value=id==="classic"?0:lastQuiet;
  $("quietValue").textContent=$("quiet").value+"%";
}
setAlgorithm(lastMaterial);
let edit=initialEdit(),draft;
function renderSource(canvas,settings,width,height,scaleFactor=1,fit=2){
  const g=canvas.getContext("2d",{willReadFrequently:true});
  g.save();
  g.clearRect(0,0,canvas.width,canvas.height);
  g.scale(scaleFactor,scaleFactor);
  g.transform(...imageMatrix(settings,width,height));
  if(settings.turn%2)[width,height]=[height,width];
  const scale=(fit===0?Math.min:Math.max)(width/source.width,height/source.height);
  const x=fit===2?width:Math.max(1,Math.round(source.width*scale)),y=fit===2?height:Math.max(1,Math.round(source.height*scale));
  g.imageSmoothingQuality="high";
  if(x>=source.width&&y>=source.height&&(scaleFactor>2||canvas.id))g.imageSmoothingEnabled=false;
  g.drawImage(source,Math.floor((width-x)/2),Math.floor((height-y)/2),x,y);
  g.restore();
  if(settings.invert||tones.some(k=>settings[k])){
    const image=g.getImageData(0,0,canvas.width,canvas.height);
    tonePixels(image.data,settings);
    g.putImageData(image,0,0);
  }
}
function previewSource(c,settings,maxW,maxH){
  const [width,height]=settings.turn%2?[source.height,source.width]:[source.width,source.height];
  const scale=Math.min(maxW/width,maxH/height);
  c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));
  renderSource(c,settings,c.width,c.height);
}
function applyEdit(next){
  if((edit.turn+next.turn)%2){
    const cols=$("cols"),rows=$("rows");
    [cols.value,rows.value]=[rows.value,cols.value];
  }
  edit=next;
  $("restoreImage").disabled=!edited(edit);
  previewSource($("thumb"),edit,256,138);
  generate();
}
// 统一为 sRGB 画布，避免 PNG 重开后图像与画布使用不同的插值路径。
function sourceCanvas(pic){
  const c=create(pic.naturalWidth||pic.width,pic.naturalHeight||pic.height);
  if(c.width*c.height>32000000||c.width>16384||c.height>16384)throw Error("图片尺寸过大");
  const g=c.getContext("2d",{willReadFrequently:true});
  g.drawImage(pic,0,0);
  // 固化浏览器延迟绘制的图片，避免源格式影响后续缩放取样。
  const normalized=create(c.width,c.height);
  const pixels=normalized.getContext("2d",{willReadFrequently:true});
  for(let y=0;y<c.height;y+=512){
    pixels.putImageData(g.getImageData(0,y,c.width,Math.min(512,c.height-y)),0,y);
  }
  c.width=0;
  return normalized;
}
function setSource(pic,name){
  const canvas=sourceCanvas(pic);
  $("find").value="";setFlatView(false);
  zoom=1;selected=-1;$("row").value=1;
  source=canvas;$("filename").textContent=name;
  edit=initialEdit();
  applyEdit(edit);
}
for(const axis of ["flipX","flipY"])$(axis).onclick=()=>applyEdit({...edit,[axis]:!edit[axis]});
$("turn").onclick=()=>applyEdit(rotateEdit(edit,1));
$("restoreImage").onclick=()=>applyEdit(initialEdit());
let toneFrame;
function syncToneControls(){
  $("invert").checked=draft.invert;
  for(const k of tones){
    $(k).value=draft[k];
    $(k+"Out").textContent=toneValue(draft,k);
  }
  cancelAnimationFrame(toneFrame);
  toneFrame=requestAnimationFrame(()=>previewSource($("editCanvas"),draft,800,800));
}
$("adjust").onclick=()=>{
  draft={...edit};syncToneControls();$("editor").showModal();
};
for(const k of [...tones,"invert"])$(k).oninput=()=>{
  draft[k]=k==="invert"?$(k).checked:Number($(k).value);
  syncToneControls();
};
$("resetTone").onclick=()=>{
  for(const k of tones)draft[k]=0;
  draft.invert=false;syncToneControls();
};
$("applyTone").onclick=()=>{$("editor").close();applyEdit(draft)};
async function load(file,target){
  if(!file)return;
  if(!/^image\/(jpeg|png|webp|bmp)$/.test(file.type))return toast("请选择 PNG、JPG、WebP 或 BMP 图片");
  const url=URL.createObjectURL(file),img=new Image();img.src=url;
  try{await img.decode();target(img,file.name||"粘贴的图片")}catch(err){toast(err.message==="图片尺寸过大"?"图片过大，请先缩小至 3200 万像素以内，单边不超过 16384 像素":"无法读取图片，请换一张试试")}finally{URL.revokeObjectURL(url)}
}
function onFile(id,f){$(id).onchange=e=>{const file=e.target.files[0];e.target.value="";if(file)f(file)}}
onFile("upload",f=>load(f,setSource));
$("drop").onclick=()=>$("upload").click();
$("demo").onclick=()=>{$("cols").value=40;$("rows").value=32;$("fit").selectedIndex=0;setSource(example(),"示例 · 海湾小屋")};
function receive(file){if(!file)return;if(file.name?.toLowerCase().endsWith(".ppix")&&!document.querySelector("dialog[open]"))return loadProject(file);if($("color").open)load(file,setCapture);else if(!document.querySelector("dialog[open]"))load(file,setSource)}
document.ondragover=e=>{e.preventDefault();document.body.classList.add("drag")};
document.ondragleave=()=>document.body.classList.remove("drag");
document.ondrop=e=>{e.preventDefault();document.body.classList.remove("drag");receive(e.dataTransfer.files[0])};
document.onpaste=e=>receive(e.clipboardData.files[0]);
function fittedImage(width,height,scaleFactor=1,settings=edit){
  const c=create(width*scaleFactor,height*scaleFactor);
  renderSource(c,settings,width,height,scaleFactor,$("fit").selectedIndex);
  return c;
}
function pixels(width,height,scaleFactor=1,settings=edit){
  const c=fittedImage(width,height,scaleFactor,settings);
  return c.getContext("2d").getImageData(0,0,c.width,c.height).data;
}
const clamp=(v,max)=>Math.min(max,Math.max(1,Math.round(+v||1)));
function stopWorker(){
  worker?.terminate();worker=null;
}
// 同一组输入按算法和旋转策略缓存，拖动合并滑块时不用重新配色。
function compute(job,done,trial){
  const {algorithm,width,height,rotation}=job;
  const cacheKey=algorithm+"/"+rotation+"/"+job.inkMode;
  if(!trial&&results.has(cacheKey))return done(results.get(cacheKey));
  if(algorithm!=="classic")job.features=textureFeatures();
  job.detail=pixels(width,height,2,trial);
  if(rotation!=="off"&&job.prints.length>1){
    job.directions={tiles:directionTiles(),targets:imagePatterns(job.pixels,pixels(width,height,4,trial),width),mode:rotation};
  }
  function finish(plan){
    const groups=colorGroups(plan,width,job.cal,job.features,job.quiet,algorithm,job.directions);
    const result={groups,features:job.features,directions:job.directions,pixels:job.pixels,detail:job.detail,paths:job.paths};
    if(!trial)results.set(cacheKey,result);
    done(result);
  }
  if(width*height>1800||(job.quiet||job.directions)&&width*height>600)try{
    const config={roads,stamps,shape,algorithms,featureSize,patternSize};
    const code="const {roads,stamps,shape,algorithms,featureSize,patternSize}="+JSON.stringify(config)+";"+
      [rgb,hex,blend,opaque,colorKey,appearance,lab,connection,patternIndex,orientPlan,solve].join("\n")+"\nonmessage=e=>postMessage(solve(e.data))";
    const url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
    const current=worker=new Worker(url);URL.revokeObjectURL(url);
    current.onmessage=e=>{if(worker===current){stopWorker();finish(e.data)}};
    current.onerror=()=>{if(worker===current){stopWorker();finish(solve(job))}};
    current.postMessage(job);return;
  }catch{stopWorker()}
  finish(solve(job));
}
const inkNames={all:"搭配印花",jump:"无印花",roads:"纯路面"};
let inkMode="all";
function inkPolicy(){
  return printPolicy(inkMode,prints,Number($("penalty").value)**2);
}
function syncInkMode(){
  $("penaltyValue").textContent=$("penalty").value+" / 10";
  $("roadsOnly").disabled=!paths.length;
  if(!paths.length&&inkMode==="roads"){
    inkMode="jump";
    document.querySelector('#inkModes [value="jump"]').checked=true;
  }
  const canTurn=inkPolicy().prints.length>1;
  $("inkTip").textContent=inkMode==="jump"?(canTurn?"仅用路面和飞跃格，飞跃格无需铺底。":"未勾选飞跃格，当前只用路面。"):
    inkMode==="roads"?"只用路面，飞跃格也不使用。":"可使用材料库中勾选的全部印花。";
  $("inkSettings").hidden=inkMode!=="all";
  $("turnLabel").textContent=inkMode==="jump"?"自动旋转飞跃格":"自动旋转印花";
  $("autoTurn").disabled=!canTurn;
  $("angleMode").disabled=!canTurn||!$("autoTurn").checked||$("algorithm").value==="classic";
  $("angleMode").options[2].textContent=inkMode==="jump"?"细节优先 · 用飞跃格拼斜边":"细节优先 · 允许更多印花";
}
$("inkModes").onchange=e=>{
  inkMode=e.target.value;
  generate();
};
function makeJob(algorithm,width,height,rotation=$("autoTurn").checked?$("angleMode").value:"off",settings=edit){
  const policy=inkPolicy();
  if(policy.prints.length===1)rotation="off";
  if(algorithm==="classic"&&rotation!=="off")rotation="angle";
  return {algorithm,width,height,rotation,paths,inkMode,...policy,
    cal,pixels:pixels(width,height,1,settings),quiet:algorithm==="classic"?0:lastQuiet};
}
function generate(reuse=false){
  clearTimeout(quietTimer);
  if($("toneChoices").open)$("toneChoices").close();
  if($("comparison").open)$("comparison").close();
  stopWorker();
  if(reuse!==true)results.clear();
  syncInkMode();
  const width=clamp($("cols").value,128),height=clamp($("rows").value,128);
  $("cols").value=width;$("rows").value=height;
  const job=makeJob($("algorithm").value,width,height);
  const id=++serial;
  $("saveProject").disabled=$("recommend").disabled=$("generate").disabled=$("compare").disabled=$("compareTurns").disabled=$("export").disabled=true;
  $("generate").lastChild.textContent="匹配路面中…";
  compute(job,result=>{
    if(id!==serial)return;
    activeResult=result;activeFeatures=result.features;activeAlgorithm=job.algorithm;activeDirections=result.directions;
    if(!plan||width!==w||height!==h){zoom=1;selected=-1;$("row").value=1}
    w=width;h=height;groups=result.groups;
    $("row").max=h;$("saveProject").disabled=$("recommend").disabled=$("generate").disabled=$("compare").disabled=$("export").disabled=false;
    $("compareTurns").disabled=$("autoTurn").disabled;
    $("generate").lastChild.textContent="生成摆放图";
    applyMerge();
  });
}
$("algorithm").onchange=()=>{setAlgorithm($("algorithm").value);generate(true)};
const surface={color:"#009f66",name:"草坪",gap:14};
let lastGap=14;
function changeSurface(snow,gap){
  if(gap)lastGap=gap;
  surface.color=snow?"#f5faff":"#009f66";surface.name=snow?"雪地":"草坪";surface.gap=gap;
  $("snow").setAttribute("aria-pressed",snow);$("grass").setAttribute("aria-pressed",!snow);
  $("gap").value=gap;$("gapValue").textContent=gap+"%";
  $("hideGap").setAttribute("aria-pressed",!gap);
  $("hideGap").textContent=gap?"无缝对照":"恢复缝隙";
  surfaceCache.clear();
  draw();
}
$("snow").onclick=()=>changeSurface(true,surface.gap);
$("grass").onclick=()=>changeSurface(false,surface.gap);
$("gap").oninput=()=>changeSurface(surface.name==="雪地",Number($("gap").value));
$("hideGap").onclick=()=>changeSurface(surface.name==="雪地",surface.gap?0:lastGap);
function surfaceName(){return surface.name+" · "+(surface.gap?"缝宽 "+surface.gap+"%":"无缝对照")}
function materialImage(cells,unit){
  const c=create(w*unit,h*unit),g=c.getContext("2d");
  g.imageSmoothingQuality="high";
  cells.forEach((cell,i)=>paintSurface(g,cell,connection(cells,w,i),i%w*unit,Math.floor(i/w)*unit,unit,unit,surface));
  return c;
}
let groups,mergeFrame,flatMask,showFlat=false;
function flatLabel(){
  return $("flatFill").checked&&paths.length?"纯色区整铺 "+$("flatStrength").value+"%":"";
}
function finalPlan(result,strength){
  const raw=result.groups.apply(strength);
  const before=seamCount(raw.plan,w);
  let flat,cells=raw.plan;
  if($("flatFill").checked&&result.paths.length){
    const tolerance=Number($("flatStrength").value);
    if(result.tolerance!==tolerance){
      result.regions=flatRegions(result.pixels,w,result.detail,tolerance);
      result.tolerance=tolerance;
    }
    flat=paveRegions(cells,w,result.regions,result.paths,result.features||textureFeatures(),cal);
    cells=flat.plan;
  }
  if($("lessSeams").checked&&(before||flat))cells=reduceSeams(cells,w,cal,result.features,result.directions,result.pixels,flat?.locked);
  const count=new Set(cells.filter(Boolean).map(c=>c[0]*stamps.length+c[1])).size;
  return {plan:cells,count,before,after:seamCount(cells,w),flat};
}
$("lessSeams").onchange=applyMerge;
$("flatFill").onchange=applyMerge;
$("flatStrength").oninput=()=>{
  $("flatValue").textContent=$("flatStrength").value+"%";
  cancelAnimationFrame(mergeFrame);
  mergeFrame=requestAnimationFrame(applyMerge);
};
function setFlatView(on){
  showFlat=on;
  $("flatPreview").setAttribute("aria-pressed",on);
  $("flatPreview").textContent=on?"退出范围":"查看范围";
}
$("flatPreview").onclick=()=>{
  setFlatView(!showFlat);focusKey=null;selected=-1;draw();
};
function applyMerge(){
  cancelAnimationFrame(mergeFrame);
  if(!groups)return;
  const value=Number($("merge").value);
  const result=finalPlan(activeResult,value);
  plan=result.plan;
  flatMask=result.flat?.locked;
  $("flatSettings").hidden=!$("flatFill").checked;
  $("flatPreview").disabled=!result.flat?.area;
  if(!result.flat?.area)setFlatView(false);
  $("flatStats").textContent=!activeResult.paths.length?"请先勾选路面":result.flat?.area?result.flat.blocks+" 片 · "+result.flat.area+" 格":"未找到可整铺区域";
  $("seamStats").textContent="接缝 "+result.before+($("lessSeams").checked||result.flat?" → "+result.after:"")+" 条";
  focusKey=null;
  $("strength").textContent=value+"%";
  $("unmerge").disabled=!value;
  $("mergeCount").textContent="组合数  "+groups.originalCount+(value||result.count!==groups.originalCount?" → "+result.count:"")+" 种";
  refresh();
}
$("merge").oninput=()=>{
  $("strength").textContent=$("merge").value+"%";
  cancelAnimationFrame(mergeFrame);
  mergeFrame=requestAnimationFrame(applyMerge);
};
$("merge").onchange=applyMerge;
$("unmerge").onclick=()=>{$("merge").value=0;applyMerge()};
$("generate").onclick=generate;
$("quiet").oninput=()=>{
  const strength=Number($("quiet").value);
  if(strength)lastQuiet=strength;
  setAlgorithm(strength?lastMaterial:"classic");
  results.clear();stopWorker();
  $("saveProject").disabled=$("recommend").disabled=$("compare").disabled=$("compareTurns").disabled=$("export").disabled=true;
  clearTimeout(quietTimer);
  quietTimer=setTimeout(generate,150)
};
$("quiet").onchange=generate;
for(const id of ["autoTurn","angleMode"])$(id).onchange=()=>generate(true);
for(const id of ["cols","rows","fit","penalty"])$(id).onchange=()=>generate();
