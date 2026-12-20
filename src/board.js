"use strict";
function inkCount(cells){
  const n=cells.filter(c=>c?.[1]).length;
  return inkMode==="jump"?"飞跃格 "+n+" 格":n+" 格印花";
}
function roadName(r){return r<0?"无需铺路":roads[r][0]}
function planColor(cell,i,baseOnly=false){
  return materialColor(cell[0],baseOnly?0:cell[1],connection(plan,w,i),cal,activeFeatures,baseOnly?0:cell[3],activeDirections)
}
function printName(p,t=0){return stamps[p][0]+(p?" · "+t*90+"°":"")}
function summarize(view){
  const items=new Map(),cells=plan.map((cell,i)=>{
    if(!cell)return null;
    const [r,p,s,t=0]=cell;
    if((view===2&&!p)||(view===1&&r<0))return null;
    const id=view===0?[r,p,t].join(","):view===1?r:p+","+t;
    const color=view===2&&!opaque(p)?"#"+stamps[p][1]:planColor(cell,i,view===1);
    if(!items.has(id))items.set(id,{id,name:view===2?printName(p,t):roadName(r),sub:view===0?printName(p,t):"",angle:view!==1&&p?t*90:null,count:0,sum:[0,0,0]});
    const item=items.get(id);item.count++;rgb(color).forEach((v,j)=>item.sum[j]+=v);
    return {item,color}
  });
  const list=[...items.values()].sort((a,b)=>b.count-a.count);
  list.forEach((x,i)=>{x.num=i+1;x.color=hex(x.sum.map(v=>v/x.count))});
  return {list,cells}
}
function fg(c){const [r,g,b]=rgb(c);return r*.299+g*.587+b*.114>146?"#193736":"#ffffff"}
function badge(x){return x?'<span class="badge" style="background:'+x.color+';color:'+fg(x.color)+'">'+x.num+'</span>':'<b>—</b>'}
function refresh(){
  if(!plan)return;
  $("surfaceBar").hidden=mode!==3;
  const view=mode===3?0:mode;
  layer=summarize(view);
  const paved=plan.filter(c=>c&&c[0]>=0),n=paved.length,st=plan.filter(c=>c&&c[1]).length;
  $("size").textContent=w+" × "+h+" 格";
  $("turnCount").textContent=!st?"无需印花":activeDirections?(activeAlgorithm==="classic"?"只调朝向 · ":"")+"旋转 "+plan.filter(c=>c?.[3]).length+" 格":"固定 0°";
  $("counts").innerHTML=[[n,"路面格"],[st,inkMode==="jump"?"飞跃格":"印花格"],[new Set(paved.map(c=>c[0])).size,"路面种类"]].map(([k,l])=>'<div><strong>'+k+'</strong><small>'+l+'</small></div>').join("");
  $("legendTitle").textContent=["编号 · 路面 / 印花","编号 · 路面","编号 · 印花"][view];
  $("legend").innerHTML=layer.list.map(x=>'<button class="entry">'+badge(x)+'<span>'+x.name+'<small>'+x.sub+'</small></span><strong>'+x.count+'</strong></button>').join("")||'<p>'+(n?"当前图纸无需印花":st?"全部直接盖印花，无需铺路":"全部留空，请检查透明度或尺寸")+'</p>';
  [...$("legend").children].forEach((btn,i)=>btn.onclick=()=>{
    if(!layer.list[i])return;
    setFlatView(false);
    const k=layer.list[i].id;focusKey=k===focusKey?null:k;selected=-1;draw()
  });
  filterLegend();$("legend").scrollTop=0;
  $("note").textContent="图鉴估色 · 当前 "+plan.filter(c=>c&&cal[colorKey(...c)]).length+" 格使用实测色 · 截图和图片仅在本机处理";
  draw()
}
function draw(){
  if(!layer)return;
  const stage=$("stage"),canvas=$("map");
  const unit=Math.max(2,Math.min((stage.clientWidth-58)/w,(stage.clientHeight-58)/h)*zoom);
  // 缩略图每格至少取 14 个样点，让默认的半缝也能参与缩小后的混色。
  const resolution=Math.max(mode===3?14/unit:1,Math.min(2,window.devicePixelRatio));
  const W=w*unit,H=h*unit,scale=Math.min(resolution,5000/Math.max(W,H),Math.sqrt(12500000/W/H));
  canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
  canvas.style.width=W+"px";canvas.style.height=H+"px";
  const g=canvas.getContext("2d"),u=canvas.width/w,v=canvas.height/h;
  const numbered=mode===1||mode===2;
  let real=0,hybrid=0,simulated=0;
  if(mode===3)g.imageSmoothingQuality="high";
  g.textAlign="center";g.textBaseline="middle";
  for(let i=0;i<plan.length;i++){
    const x=Math.round(i%w*u),y=Math.round(Math.floor(i/w)*v),a=Math.round(i%w*u+u)-x,b=Math.round(Math.floor(i/w)*v+v)-y;
    const cell=layer.cells[i];
    if(mode===3){
      const m=connection(plan,w,i);
      paintSurface(g,plan[i],m,x,y,a,b,surface);
      if(cell){
        const source=textureSource(plan[i][0],plan[i][1],m,plan[i][3]);
        if(source==="实拍")real++;else if(source==="模拟")simulated++;else hybrid++;
      }
    }else if(cell){
      g.fillStyle=cell.color;g.fillRect(x,y,a,b);
      const t=String(cell.item.num);
      if(numbered&&unit>=11){
        g.fillStyle=fg(cell.color);g.font="bold "+Math.min(16*scale,u*(t.length>2?.38:.72))+"px Segoe UI";
        g.fillText(t,x+a/2,y+b/2)
      }
    }
    if(focusKey!==null&&cell?.item.id!==focusKey){g.fillStyle="#fffef4d9";g.fillRect(x,y,a,b)}
    if(showFlat&&!flatMask?.[i]){g.fillStyle="#102b32b8";g.fillRect(x,y,a,b)}
    if((grid||numbered)&&unit>=5){
      const strong=Math.max(1,Math.round(scale));
      g.fillStyle=i%w%5===0?"#163f4466":"#26383032";g.fillRect(x,y,i%w%5===0?strong:1,b);
      g.fillStyle=Math.floor(i/w)%5===0?"#163f4466":"#26383032";g.fillRect(x,y,a,Math.floor(i/w)%5===0?strong:1);
    }
  }
  if(selected>=0){
    const x=selected%w*u,y=Math.floor(selected/w)*v;
    g.strokeStyle="#0d423c";g.lineWidth=3*scale;g.strokeRect(x,y,u,v);g.strokeStyle="white";g.lineWidth=scale;g.strokeRect(x,y,u,v)
  }
  $("zoom").textContent=Math.round(zoom*100)+"%";
  [...$("legend").children].forEach((b,i)=>b.classList.toggle("active",layer.list[i]?.id===(focusKey??layer.cells[selected]?.item.id)));
  $("hint").textContent=numbered&&unit<11?"放大图纸可显示格内编号":"点击材料，定位画面中的对应格子";
  const c=plan[selected];
  const guide=mode===3?algorithms[activeAlgorithm].name+" · 实拍 "+real+" 格 · 混合 "+hybrid+" 格 · 模拟 "+simulated+" 格":"点击任意格查看行列、路面、印花和连接状态";
  const origin=c&&(mode===3?textureSource(c[0],c[1],connection(plan,w,selected),c[3]):cal[colorKey(...c)]?"实测":"估色")+(flatMask?.[selected]?" · 纯色区整铺":"");
  $("detail").innerHTML=selected<0?(focusKey!==null?"正在突出显示所选材料 · 点击显示全部可恢复":guide):'<b>第 '+(1+Math.floor(selected/w))+' 行 · '+(selected%w+1)+' 列</b> '+(c?roadName(c[0])+' ＋ '+printName(c[1],c[3])+' <small>'+(c[0]<0?"全覆盖":forms[c[2]])+' · '+origin+'</small>':'留空');
  runs()
  if(showFlat&&selected<0)$("detail").textContent="亮起的区域已整铺，暗部沿用原匹配。范围标记不会导出。";
}
function runs(){
  const row=clamp($("row").value,h)-1,group=[];
  for(let j=0;j<w;j++){
    const x=layer.cells[row*w+j]?.item,prev=group.at(-1);
    if(prev&&prev.x===x)prev.end=j;else group.push({x,start:j,end:j})
  }
  const scroll=$("runs").scrollLeft;
  $("runs").innerHTML=group.map(({x,start,end})=>'<button class="'+(selected>=row*w+start&&selected<=row*w+end?"active":"")+'" title="'+(x?x.name+" "+x.sub:"跳过")+'">'+(start+1)+(start===end?"":"–"+(end+1))+'列 '+(x?badge(x):'跳过')+(x?.angle!=null?" "+x.angle+"°":"")+'</button>').join("");
  $("runs").scrollLeft=scroll;
  [...$("runs").children].forEach((b,i)=>b.onclick=()=>select(row*w+group[i].start,true));
}
function select(i,scroll){
  if(!plan)return;
  if($("find").value){$("find").value="";filterLegend()}
  selected=i;focusKey=null;$("row").value=1+Math.floor(i/w);draw();
  const entry=$("legend").querySelector(".active");
  if(entry)$("legend").scrollTop=entry.offsetTop-$("legend").firstElementChild.offsetTop-10;
  const active=$("runs").querySelector(".active");
  if(active)$("runs").scrollLeft=active.offsetLeft-$("runs").firstElementChild.offsetLeft;
  if(scroll){
    const box=$("stage"),c=$("map");
    box.scrollLeft=(i%w+.5)*c.clientWidth/w-box.clientWidth/2+20;
    box.scrollTop=(Math.floor(i/w)+.5)*c.clientHeight/h-box.clientHeight/2+20;
  }
}
$("map").onclick=e=>{const b=e.target.getBoundingClientRect();select(Math.min(h-1,Math.floor((e.clientY-b.top)*h/b.height))*w+Math.min(w-1,Math.floor((e.clientX-b.left)*w/b.width)),false)};
$("row").onchange=()=>select((clamp($("row").value,h)-1)*w,true);
$("prev").onclick=()=>select((clamp(+$("row").value-1,h)-1)*w,true);
$("next").onclick=()=>select((clamp(+$("row").value+1,h)-1)*w,true);
$("all").onclick=()=>{$("find").value="";filterLegend();selected=-1;focusKey=null;setFlatView(false);draw()};
[...$("modes").children].forEach((b,i)=>b.onclick=()=>{
  mode=i;focusKey=null;[...$("modes").children].forEach(x=>x.classList.toggle("on",x===b));refresh()
});
$("grid").onclick=()=>{grid=!grid;$("grid").setAttribute("aria-pressed",grid);draw()};
$("minus").onclick=()=>{zoom=Math.max(.5,zoom/1.4);draw()};
$("plus").onclick=()=>{zoom=Math.min(12,zoom*1.4);draw()};
$("zoom").onclick=()=>{zoom=1;draw()};
new ResizeObserver(draw).observe($("stage"));
