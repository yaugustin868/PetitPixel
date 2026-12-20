"use strict";
function chips(){
  $("choose").textContent=paths.length?paths.length+" / "+roads.length+" 款 ›":"仅飞跃格 ›";
  $("swatches").innerHTML=paths.map(r=>'<span title="'+roads[r][0]+'" style="background:'+appearance(r,0,5,cal)+'"></span>').join("")
}
function library(){
  $("picks").innerHTML=[roads,stamps].map((arr,i)=>'<div class="line"><b>'+(i?"印花":"路面")+'</b><div><button class="link" style="display:inline" data-check="1">全选</button>　<button class="link" style="display:inline" data-check="0">全不选</button></div></div><div class="checks">'+arr.map(([name,c],j)=>i&&!j?"":'<label><input type="checkbox" value="'+j+'" '+((i?prints:paths).includes(j)?"checked":"")+'><span class="chip" style="background:'+(i?"#"+c:appearance(j,0,5,cal))+'"></span>'+name+'</label>').join("")+'</div>').join("");
  document.querySelectorAll("[data-check]").forEach(b=>b.onclick=()=>b.closest(".line").nextElementSibling.querySelectorAll("input").forEach(x=>x.checked=b.dataset.check==="1"));
  $("lib").showModal()
}
$("choose").onclick=$("library").onclick=$("swatches").onclick=library;
$("saveLib").onclick=()=>{
  const [r,p]=[...document.querySelectorAll(".checks")].map(div=>[...div.querySelectorAll("input:checked")].map(e=>+e.value));
  if(!r.length&&!p.some(opaque))return toast("至少选择一种路面或一种飞跃格印花");
  if(!r.length){
    toast("未选路面，仅使用全覆盖的飞跃格印花")
  }
  paths=r;prints=[0,...p];$("lib").close();if(!persist())toast("本机未能保存材料选择");chips();generate()
};
for(const b of document.querySelectorAll("[data-close]"))b.onclick=()=>b.closest("dialog").close();
$("help").onclick=()=>$("guide").showModal();

const screenCanvas=$("screen"),gc=screenCanvas.getContext("2d",{willReadFrequently:true});
let shot,start,sampled,sampleTile,dirty=false;
$("mag").onchange=()=>{
  const box=screenCanvas.parentNode;
  const x=(box.scrollLeft+box.clientWidth/2)/box.scrollWidth;
  const y=(box.scrollTop+box.clientHeight/2)/box.scrollHeight;
  screenCanvas.style.width=100*Number($("mag").value)+"%";
  box.scrollLeft=x*box.scrollWidth-box.clientWidth/2;
  box.scrollTop=y*box.scrollHeight-box.clientHeight/2;
};
function setCapture(img){
  $("mag").value="1";screenCanvas.style.width="100%";
  shot=img;start=null;sampled=null;screenCanvas.width=img.width;screenCanvas.height=img.height;
  $("tip").hidden=true;screenCanvas.hidden=false;gc.drawImage(img,0,0);sampleInfo()
}
onFile("capture",f=>load(f,setCapture));
function pos(e){
  const b=screenCanvas.getBoundingClientRect();
  return [Math.max(0,Math.min(shot.width,Math.round((e.clientX-b.left)*shot.width/b.width))),
    Math.max(0,Math.min(shot.height,Math.round((e.clientY-b.top)*shot.height/b.height)))]
}
screenCanvas.onpointerdown=e=>{if(e.button!==0)return;start=pos(e);screenCanvas.setPointerCapture(e.pointerId);sampled=null;sampleInfo()};
function crop(e,done){
  if(!start)return;
  const [a,b]=pos(e),x=Math.min(a,start[0]),y=Math.min(b,start[1]),W=Math.abs(a-start[0]),H=Math.abs(b-start[1]);
  gc.clearRect(0,0,shot.width,shot.height);gc.drawImage(shot,0,0);
  if(done){
    start=null;
    if(W<3||H<3)return toast("拖框选中完整一格，至少 3 × 3 像素");
    const d=gc.getImageData(x,y,W,H).data,sum=[0,0,0];let total=0;
    for(let i=0;i<d.length;i+=4){total+=d[i+3];for(let j=0;j<3;j++)sum[j]+=d[i+j]*d[i+3]}
    if(!total)return toast("选区完全透明，请重新框选");
    sampled=hex(sum.map(v=>v/total));sampleInfo()
    sampleTile=create(48,48);
    const ctx=sampleTile.getContext("2d");
    ctx.imageSmoothingQuality="high";
    ctx.drawImage(shot,x,y,W,H,0,0,48,48);
  }
  gc.strokeStyle="#18312d";gc.lineWidth=shot.width/screenCanvas.clientWidth*3;gc.strokeRect(x,y,W,H);
  gc.strokeStyle="white";gc.lineWidth/=2;gc.strokeRect(x,y,W,H);
}
screenCanvas.onpointermove=e=>crop(e,false);screenCanvas.onpointerup=e=>crop(e,true);
screenCanvas.onpointercancel=()=>{start=null};
const calIds=["base","stamp","form"];
function sampleKeys(){
  const r=$("base").selectedIndex,p=$("stamp").selectedIndex,m=Number($("form").value);
  const t=p&&!opaque(p)?$("stampTurn").selectedIndex:0;
  return {r,p,m,t,k:colorKey(r,p,shape[m],t),tile:photoKey(r,p,m,t)}
}
function sampleInfo(){
  const {r,p,m,k,tile,t}=sampleKeys(),now=cal[k]||appearance(r,p,shape[m],cal);
  $("base").disabled=$("form").disabled=opaque(p);
  $("stampTurn").disabled=!p||opaque(p);$("stampTurn").selectedIndex=t;
  $("sample").innerHTML=(opaque(p)?"全覆盖 · 请采默认 0°，其余方向自动旋转<br>":"")+(cal[k]?"已实测":"当前估色")+' <span class="chip" style="background:'+now+'"></span> '+now+'<br>选区均色 '+(sampled?'<span class="chip" style="background:'+sampled+'"></span> '+sampled:"待框选");
  if(samples[tile]){
    const preview=new Image();preview.src=samples[tile];preview.alt="已保存的实拍格";preview.width=48;
    $("sample").append(document.createElement("br"),preview)
  }
  $("forget").disabled=!cal[k]&&!samples[tile];$("saveColor").disabled=!sampled;
  $("saved").textContent="已校色 "+Object.keys(cal).length+" 条 · 实拍 "+Object.keys(samples).length+" 格 · 关闭后更新图纸"
}
calIds.forEach((id,i)=>{
  $(id).innerHTML=i===2?[0,1,2,4,8,5,10,3,6,12,9,7,14,13,11,15].map(m=>{
    const directions=["上","右","下","左"].filter((_,d)=>m&(1<<d)).join("");
    return '<option value="'+m+'">'+forms[shape[m]]+(m&&m!==15?" · "+directions:"")+'</option>'
  }).join(""):[roads,stamps][i].map(x=>'<option>'+x[0]+'</option>').join("");
  $(id).onchange=sampleInfo
});
$("stampTurn").onchange=sampleInfo;
$("calibrate").onclick=()=>{
  const c=plan?.[selected];
  if(c){$("base").selectedIndex=Math.max(0,c[0]);$("stamp").selectedIndex=c[1];$("form").value=connection(plan,w,selected);$("stampTurn").selectedIndex=c[3]||0}
  sampleInfo();$("color").showModal()
};
function updated(msg){tileCache.clear();surfaceCache.clear();atlas=null;dirty=true;sampled=null;sampleInfo();toast(persist()?msg:"已在本次生效，本机存储不可用，请备份校色")}
$("saveColor").onclick=()=>{
  if(!sampled)return;
  const {k,tile}=sampleKeys();
  cal[k]=sampled;photos.set(tile,sampleTile);samples[tile]=sampleTile.toDataURL("image/webp",.92);
  updated("已保存均色和实拍格，可继续框选")
};
$("forget").onclick=()=>{
  const {k,tile}=sampleKeys();
  delete samples[tile];photos.delete(tile);
  const other=Object.keys(samples).some(id=>{const [r,p,m,t]=id.split(",").map(Number);return colorKey(r,p,shape[m],t)===k});
  if(!other)delete cal[k];
  updated(other?"已清除此方向纹理，其他方向仍共用均色":"已恢复估色")
};
$("color").onclose=()=>{if(dirty){dirty=false;chips();generate()}};
