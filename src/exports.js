"use strict";
function download(blob,name){
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
}
$("backup").onclick=()=>download(new Blob([JSON.stringify({version:2,cal,samples},null,2)],{type:"application/json"}),"谷地绘铺-校色.json");
$("restore").onclick=()=>$("backupFile").click();
onFile("backupFile",async f=>{
  try{
    const data=JSON.parse(await f.text());if(![1,2].includes(data.version))throw Error();
    const old={...cal};
    try{mergeColors(data.cal);if(data.version===2)loadSamples(data.samples)}catch{cal=old;throw Error()}
    updated("已合并校色，同一条目以备份为准")
  }catch{toast("备份格式不正确，未导入")}
});
$("export").onclick=()=>$("out").showModal();
$("csv").onclick=()=>{
  const lines=["行,列,路面,印花,连接状态,预览色,数据来源,印花顺时针角度(度)"];
  plan.forEach((c,i)=>lines.push([1+Math.floor(i/w),1+i%w,...(c?[roadName(c[0]),stamps[c[1]][0],c[0]<0?"全覆盖":forms[c[2]],planColor(c,i),cal[colorKey(...c)]?"实测":"估色",c[1]?(c[3]||0)*90:""]:["留空","","","","",""])].join(",")));
  download(new Blob(["\ufeff"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"}),"谷地绘铺-"+algorithms[activeAlgorithm].name+"-"+w+"x"+h+".csv")
};
function exportPNG(view){
  const {list,cells}=summarize(view),title=["组合图","路面图","印花图"][view];
  const unit=34,left=66,top=114,W=Math.max(860,w*unit+132),cols=Math.floor((W-52)/360);
  const y0=top+h*unit+54,H=y0+Math.ceil(list.length/cols)*40+78;
  const c=create(W,H),g=c.getContext("2d");
  g.fillStyle="#fffefa";g.fillRect(0,0,W,H);
  function label(s,x,y,size=15,color="#243e3b",align="left",max=Infinity){
    g.fillStyle=color;g.font="600 "+size+"px Microsoft YaHei, sans-serif";g.textAlign=align;g.textBaseline="middle";g.fillText(s,x,y,Math.min(W,max))
  }
  label("谷地绘铺   /   "+title+"     "+w+" × "+h+"     "+algorithms[activeAlgorithm].name,32,32,23);
  label("左上角起，从左到右。空白格跳过。粗线每 5 格，各图单独编号，印花角度从默认方向顺时针计算。",32,63,14);
  for(let x=0;x<w;x++)for(const y of [top-17,top+h*unit+17])label(x+1,left+(x+.5)*unit,y,14,undefined,"center");
  for(let y=0;y<h;y++)for(const x of [left-22,left+w*unit+22])label(y+1,x,top+(y+.5)*unit,14,undefined,"center");
  cells.forEach((cell,i)=>{
    const x=left+i%w*unit,y=top+Math.floor(i/w)*unit;
    g.fillStyle=cell?.color||"#f5f5ee";g.fillRect(x,y,unit,unit);
    g.strokeStyle="#2944393a";g.strokeRect(x+.5,y+.5,unit,unit);
    if(cell){
      const angle=cell.item.angle;
      label(cell.item.num,x+unit/2,y+(angle==null?unit/2:10),angle==null?15:13,fg(cell.color),"center");
      if(angle!=null)label(angle+"°",x+unit/2,y+24,11,fg(cell.color),"center")
    }
  });
  g.fillStyle="#153f4780";
  for(let i=5;i<w;i+=5)g.fillRect(left+i*unit-1,top,2,h*unit);
  for(let i=5;i<h;i+=5)g.fillRect(left,top+i*unit-1,w*unit,2);
  list.forEach((item,i)=>{
    const x=30+i%cols*Math.floor((W-52)/cols),y=y0+Math.floor(i/cols)*40;
    g.fillStyle=item.color;g.fillRect(x,y,34,30);label(item.num,x+17,y+15,14,fg(item.color),"center");
    label(item.name+(item.sub?" / "+item.sub:"")+"  × "+item.count,x+42,y+15,13,undefined,"left",Math.floor((W-52)/cols)-55)
  });
  label("星布谷地 · 非官方摆放参考",30,H-26,14);
  c.toBlob(blob=>blob?download(blob,"谷地绘铺-"+algorithms[activeAlgorithm].name+"-"+title+"-"+w+"x"+h+".png"):toast("导出失败，请减小尺寸"))
}
["png","ground","overlay"].forEach((id,i)=>$(id).onclick=()=>exportPNG(i));
$("texturePNG").onclick=()=>{
  const c=materialImage(plan,Math.min(64,Math.floor(4096/Math.max(w,h))));
  c.toBlob(blob=>blob?download(blob,"谷地绘铺-"+algorithms[activeAlgorithm].name+"-"+surface.name+"-缝宽"+surface.gap+"%-"+w+"x"+h+".png"):toast("导出失败，请减小尺寸"))
};
