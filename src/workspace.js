"use strict";
const projectValues=["cols","rows","merge","flatStrength","penalty"];
const projectFlags=["autoTurn","flatFill","lessSeams"];
function serializeProject(){
  const image=source;
  const settings={algorithm:$("algorithm").value,quiet:lastQuiet,inkMode,angleMode:$("angleMode").value,
    fit:$("fit").selectedIndex,gap:surface.gap,snow:surface.name==="雪地",grid};
  for(const id of projectValues)settings[id]=Number($(id).value);
  for(const id of projectFlags)settings[id]=$(id).checked;
  const data={format:"PetitPixel",version:1,name:$("filename").textContent,
    image:image.toDataURL("image/png"),edit,settings,paths,prints};
  const text=JSON.stringify(data);
  if(!data.image.startsWith("data:image/png;")||text.length>projectLimit-4096)throw Error();
  return text;
}
$("saveProject").onclick=()=>{
  try{
    const name=$("filename").textContent.replace(/\.[a-z0-9]+$/i,"").slice(0,80);
    download(new Blob([serializeProject()],{type:"application/octet-stream"}),name+".ppix");
  }catch{toast("项目过大，建议缩小原图后再保存")}
};
async function loadProject(file){
  try{
    if(file.size>projectLimit)return toast("项目文件超过 96 MB");
    const data=readProject(await file.text(),{roads,stamps,algorithms});
    const img=new Image();
    img.src=data.image;
    await img.decode();
    if(document.querySelector("dialog[open]"))return;
    const canvas=sourceCanvas(img);
    const s=data.settings;
    for(const id of projectValues)$(id).value=s[id];
    for(const id of projectFlags)$(id).checked=s[id];
    $("fit").selectedIndex=s.fit;
    $("angleMode").value=s.angleMode;
    inkMode=s.inkMode;
    document.querySelector('#inkModes [value="'+inkMode+'"]').checked=true;
    lastQuiet=s.quiet;
    lastMaterial="balanced";
    setAlgorithm(s.algorithm);
    paths=data.paths;prints=data.prints;chips();
    source=canvas;edit=data.edit;
    $("flatValue").textContent=s.flatStrength+"%";
    $("filename").textContent=data.name;
    zoom=1;selected=-1;focusKey=null;$("row").value=1;
    grid=s.grid;$("grid").setAttribute("aria-pressed",grid);
    $("find").value="";setFlatView(false);
    lastGap=14;changeSurface(s.snow,s.gap);
    applyEdit(edit);
    toast("已打开项目，使用本机校色");
  }catch{toast("无法打开项目，请检查文件是否完整、版本是否兼容")}
}
$("openProject").onclick=()=>$("projectFile").click();
onFile("projectFile",loadProject);
function filterLegend(){
  const query=$("find").value.trim().toLowerCase();
  [...$("legend").children].forEach((el,i)=>{
    const item=layer?.list[i];
    el.hidden=!!(query && item && ![item.num,item.name,item.sub].some(x=>String(x).toLowerCase().includes(query)));
  });
}
$("find").oninput=()=>{filterLegend();$("legend").scrollTop=0};
$("penalty").oninput=()=>$("penaltyValue").textContent=$("penalty").value+" / 10";
for(const tab of $("settingTabs").children)tab.onclick=()=>{
  for(const other of $("settingTabs").children){
    other.setAttribute("aria-pressed",tab===other);
    $(other.getAttribute("aria-controls")).hidden=tab!==other;
  }
  document.querySelector(".settingsBody").scrollTop=0;
};
$("focusBoard").onclick=()=>{
  const on=document.body.classList.toggle("focus-board");
  $("focusBoard").setAttribute("aria-pressed",on);
  $("focusBoard").title=on?"恢复两侧面板  F":"收起两侧面板  F";
};
$("stage").addEventListener("wheel",event=>{
  if(!event.ctrlKey)return;
  event.preventDefault();
  $(event.deltaY<0?"plus":"minus").click();
},{passive:false});
document.addEventListener("keydown",e=>{
  if(e.isComposing||e.altKey||e.metaKey||document.querySelector("dialog[open]"))return;
  const k=e.key.toLowerCase();
  if(e.ctrlKey){
    const action={o:"openProject",i:"drop",s:"saveProject",e:"export","0":"zoom","=":"plus","+":"plus","-":"minus"}[k];
    if(action){e.preventDefault();if(!e.repeat)$(action).click()}
    return;
  }
  if(k==="f1"){e.preventDefault();$("help").click();return}
  if(e.target.matches("input,select,textarea"))return;
  if(k==="f"||k==="escape"&&document.body.classList.contains("focus-board"))$("focusBoard").click();
  if(k==="g")$("grid").click();
  const step={arrowleft:-1,arrowright:1,arrowup:-w,arrowdown:w}[k];
  if(plan&&step){
    e.preventDefault();
    select(selected<0?0:Math.min(plan.length-1,Math.max(0,selected+step)),true);
  }
});
chips();
$("demo").click();

$("closeList").onclick=$("toggleList").onclick=()=>document.querySelector(".list").classList.toggle("revealed");
