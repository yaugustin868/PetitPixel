"use strict";
function toneValue(settings,key){
  const value=settings[key];
  return (value>0?"+":"")+value+(key==="hue"?"°":"");
}
function showToneChoices(entries,range){
  const cards=$("toneCards"),{current,neutral,chosen,shown}=rankTones(entries,range);
  let selected;
  function selectTone(entry){
    selected=entry;
    [...cards.children].forEach((button,i)=>button.setAttribute("aria-pressed",shown[i]===entry));
    $("toneMessage").textContent="已试铺 "+entries.length+" 组。"+(shown.length===1?"可选范围内的铺法相同，保留当前调色。":entry!==chosen?"已选中"+entry.label+"。":chosen===current?"当前调色表现最好。":chosen===neutral?"建议保留原色。":"已选中推荐方案。");
  }
  for(const entry of shown){
    const button=document.createElement("button");
    button.className="variant";
    const name=entry.label=entry===current?"当前调色":entry===neutral?"原色":entry===chosen?"推荐调色":"备选调色";
    const title=document.createElement("span");title.className="line";title.textContent=name;
    const tag=document.createElement("small");tag.textContent=entry===chosen?"优选":"";
    title.append(tag);
    const info=document.createElement("small"),counts=document.createElement("small");
    info.textContent=["亮度","对比","饱和","色相"].map((label,i)=>label+" "+toneValue(entry.settings,tones[i])).join("  ·  ");
    counts.textContent=entry.count+" 种组合 · "+inkCount(entry.plan)+" · "+entry.after+" 条接缝";
    entry.material=materialImage(entry.plan,Math.max(16,Math.min(64,Math.floor(880/Math.max(w,h)))));
    button.append(entry.material,title,info,counts);
    button.onclick=()=>selectTone(entry);
    cards.append(button);
  }
  selectTone(chosen);
  cards.children[shown.indexOf(chosen)].scrollIntoView({block:"nearest",inline:"center"});
  $("toneProgress").hidden=true;
  function switchView(original){
    $("viewMaterials").setAttribute("aria-pressed",!original);
    $("viewSources").setAttribute("aria-pressed",original);
    shown.forEach((entry,i)=>{
      const display=original?(entry.source??=fittedImage(w,h,Math.max(1,Math.ceil(800/Math.max(w,h))),entry.settings)):entry.material;
      const first=cards.children[i].firstChild;
      if(first!==display)first.replaceWith(display);
    });
  }
  $("toneViews").hidden=false;
  $("viewMaterials").onclick=()=>switchView(false);
  $("viewSources").onclick=()=>switchView(true);
  switchView(false);
  $("fineTune").disabled=$("useTone").disabled=false;
  function accept(direct){
    draft={...selected.settings};
    $("toneChoices").close();
    if(direct)$("applyTone").click();else syncToneControls();
  }
  $("fineTune").onclick=()=>accept(false);
  $("useTone").onclick=()=>accept(true);
}
$("recommend").onclick=()=>{
  const dialog=$("toneChoices"),meter=$("toneMeter"),message=$("toneMessage");
  const id=++serial,range=toneRanges[$("toneRange").selectedIndex],strength=Number($("merge").value);
  const valid=()=>id===serial&&dialog.open;
  dialog.onclose=()=>{
    if(id===serial){++serial;stopWorker()}
    $("toneCards").replaceChildren();
    $("toneViews").hidden=true;
    $("viewMaterials").onclick=$("viewSources").onclick=null;
    $("fineTune").onclick=$("useTone").onclick=null;
  };
  $("toneContext").textContent=[w+" × "+h+" 格",algorithms[activeAlgorithm].name,inkNames[inkMode],flatLabel(),surfaceName(),"允许偏色 "+$("toneRange").value,draft.invert?"已反相":""].filter(Boolean).join(" · ");
  $("toneProgress").hidden=false;
  meter.removeAttribute("value");
  $("fineTune").disabled=$("useTone").disabled=true;
  message.textContent="正在用已选路面和印花筛选调色参数…";
  dialog.showModal();
  function fail(error){
    if(!valid())return;
    $("toneProgress").hidden=true;
    message.textContent=error;
  }
  function schedule(step){
    requestAnimationFrame(()=>{
      if(!valid())return;
      try{step()}catch(error){console.error(error);fail("试铺失败，请返回调色后重试。")}
    });
  }
  schedule(()=>{
    const neutral={...initialEdit(),turn:draft.turn,flipX:draft.flipX,flipY:draft.flipY,invert:draft.invert};
    const raw=pixels(w,h,1,{...neutral,invert:false});
    if(!raw.some((v,i)=>i%4===3&&v>=128))return fail("没有可铺的格子，请检查图片透明度和画布尺寸。");
    const base=makeJob(activeAlgorithm,w,h,undefined,neutral);
    const reference=imagePatterns(base.pixels,pixels(w,h,4,neutral),w);
    const shortlist=toneShortlist(raw,tonePalette(base),neutral,range,lab);
    const options=[{...draft},neutral,...shortlist].filter((item,i,list)=>list.findIndex(other=>tones.every(k=>other[k]===item[k]))===i);
    const entries=[],cache=new Map();
    meter.max=options.length;
    function next(){
      const settings=options[entries.length];
      meter.value=entries.length;
      if(!settings)return showToneChoices(entries,range);
      message.textContent="正在试铺 "+(entries.length+1)+" / "+options.length+"，比较成品的颜色、轮廓和杂纹…";
      const job=makeJob(activeAlgorithm,w,h,undefined,settings);
      compute(job,result=>schedule(()=>{
        const output=finalPlan(result,strength);
        const rendered=renderedPatterns(output.plan,w,surface,cache);
        entries.push({...output,settings,...toneLoss(reference,result.pixels,rendered,w,job.quiet)});
        schedule(next);
      }),settings);
    }
    schedule(next);
  });
};
const rotationModes={
  off:{name:"固定 0°",tip:"保留原方案，所有印花使用默认方向。"},
  angle:{name:"只调朝向",tip:"只改变方向，材料和用量保持不变。"},
  balanced:{name:"兼顾用量",tip:"在明显的轮廓处调整材料和方向。"},
  detail:{name:"细节优先",tip:"允许更多印花来拼出斜线和细节。"}
};
$("compare").onclick=()=>comparePlans(false);
$("compareTurns").onclick=()=>comparePlans(true);
function comparePlans(turns){
  const dialog=$("comparison"),list=$("variants"),merge=Number($("merge").value);
  const classic=activeAlgorithm==="classic";
  const catalog=turns?rotationModes:algorithms;
  const current=turns?(activeDirections?.mode||"off"):activeAlgorithm;
  list.classList.toggle("directions",turns);
  $("compareTitle").textContent=turns?"对比印花旋转":"对比选材算法";
  $("saveComparison").disabled=true;
  const id=++serial,unit=Math.max(14,Math.min(64,Math.floor(720/Math.max(w,h))));
  const settings=turns?algorithms[activeAlgorithm].name+" · 抑制杂纹 "+(classic?0:lastQuiet)+"%":"抑制杂纹 "+lastQuiet+"%（经典均色为 0%）";
  $("compareNote").textContent=inkNames[inkMode]+" · "+surfaceName()+" · "+settings+" · 合并相近色 "+merge+"%"+(flatLabel()?" · "+flatLabel():"")+($("lessSeams").checked?" · 减少接缝":"")+"。点击方案即可应用。";
  list.replaceChildren();
  const original=document.createElement("div");
  original.className="variant";
  original.innerHTML='<div class="line">原图<small>'+w+' × '+h+' 格</small></div><small>按当前画布比例显示</small><small></small>';
  original.lastChild.textContent=$("filename").textContent;
  if(edited(edit))original.firstChild.firstChild.textContent="调整后";
  original.lastChild.id="compareFile";
  if(!turns){original.prepend(fittedImage(w,h,unit));list.append(original)}
  const keys=turns&&classic?["off","angle"]:Object.keys(catalog);
  const queue=keys.map(key=>{
    const a=catalog[key],button=document.createElement("button");
    button.dataset.key=key;
    button.className="variant";button.disabled=true;
    button.setAttribute("aria-pressed",key===current);
    button.innerHTML='<canvas></canvas><span class="line">'+a.name+'<small>'+(key===current?"当前":"应用")+'</small></span><small>'+a.tip+'</small><small>正在生成…</small>';
    button.onclick=()=>{
      dialog.close();
      if(turns){
        $("autoTurn").checked=key!=="off";
        if(key!=="off"&&!classic)$("angleMode").value=key;
      }else setAlgorithm(key);
      generate(true);
    };
    list.append(button);
    return {key,button};
  });
  dialog.onclose=()=>{if(id===serial){++serial;stopWorker()}};
  dialog.showModal();
  function next(){
    if(id!==serial||!dialog.open||!queue.length)return;
    const {key,button}=queue.shift();
    compute(turns?makeJob(activeAlgorithm,w,h,key):makeJob(key,w,h),result=>{
      if(id!==serial||!dialog.open)return;
      const {plan:cells,count}=finalPlan(result,merge);
      button.firstChild.replaceWith(materialImage(cells,unit));
      button.lastChild.textContent=count+" 种组合 · "+inkCount(cells)+" · "+cells.filter(c=>c?.[3]).length+" 格旋转";
      button.disabled=false;
      if(queue.length)requestAnimationFrame(next);
      else $("saveComparison").disabled=false;
    });
  }
  requestAnimationFrame(next);
}
$("saveComparison").onclick=()=>{
  const turns=$("variants").classList.contains("directions"),cols=turns?2:3;
  const title=turns?"旋转对比":"算法对比";
  const c=create(cols*650+30,110+720*Math.ceil($("variants").children.length/cols)),g=c.getContext("2d");
  function label(text,x,y,size,bold=false){
    g.fillStyle=bold?"#225f54":"#526861";
    g.font=(bold?"bold ":"")+size+"px Microsoft YaHei, sans-serif";
    g.fillText(text,x,y,600);
  }
  g.fillStyle="#f4f4ed";g.fillRect(0,0,c.width,c.height);
  label("谷地绘铺   /   "+title+" · "+inkNames[inkMode],40,62,28,true);
  label(w+" × "+h+" 格     合并相近色 "+$("merge").value+"%",turns?440:700,62,25);
  label(surfaceName()+" · 模拟预览",turns?870:1340,62,24);
  [...$("variants").children].forEach((card,i)=>{
    const x=30+i%cols*650,y=100+Math.floor(i/cols)*720,image=card.querySelector("canvas");
    g.fillStyle="#fffefa";g.fillRect(x,y,626,700);
    const scale=600/Math.max(image.width,image.height),a=image.width*scale,b=image.height*scale;
    g.drawImage(image,x+313-a/2,y+313-b/2,a,b);
    const key=card.dataset.key;
    const name=turns?rotationModes[key].name+"   ·   "+algorithms[activeAlgorithm].name:key?algorithms[key].name+"   ·   "+(key==="classic"?0:lastQuiet)+"% 抑制杂纹":edited(edit)?"调整后":"原图";
    label(name,x+16,y+651,24,true);
    label(card.lastChild.textContent,x+16,y+683,21);
  });
  c.toBlob(blob=>blob?download(blob,"谷地绘铺-"+title+"-"+w+"x"+h+".png"):toast("对比图导出失败"));
};
