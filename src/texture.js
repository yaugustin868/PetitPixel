"use strict";
// 以 64 × 64 为一个格子。程序绘制的示意纹理与用户实拍样本分开缓存。
const tileCache=new Map(),photos=new Map();
const surfaceCache=new Map();
let atlas,angleAtlas;
// 将与预览相同的图层批量画到离屏画布，分析 16 种连接方向的实拍或模拟纹理。
// 只在材质或校色变动时重建。切换源图、拖动参数时复用整张表。
function textureFeatures(){
  if(atlas)return atlas;
  angleAtlas=null;
  const side=12,rows=(roads.length+1)*16,stride=stamps.length;
  const canvas=create(side*stride,rows*side);
  const g=canvas.getContext("2d",{willReadFrequently:true});
  g.imageSmoothingQuality="medium";
  const variants=[];
  for(let r=0;r<=roads.length;r++)for(let m=0;m<16;m++)for(let p=0;p<stride;p++){
    if(opaque(p)!==(r===roads.length))continue;
    const x=side*p,y=side*(r*16+m);
    paintTile(g,[r,p],m,x,y,side,side);
    variants.push([r,p,m,x,y]);
  }
  const data=g.getImageData(0,0,canvas.width,canvas.height).data;
  const result=new Float32Array(rows*stride*featureSize);
  const colors=new Map();
  for(const [r,p,m,x,y] of variants){
    const j=tileIndex(r,p,m);
    measureTile(data,(y*canvas.width+x)*4,canvas.width*4,side,result,j,colors);
    // 旧版校色只有均色，保留校准结果，纹理反差仍参考模拟图。
    const exact=cal[colorKey(r,p,shape[m])];
    if(exact&&!photos.has(photoKey(r,p,m)))result.set(rgb(exact),j);
  }
  atlas=result;
  return atlas
}
// 按角度分批渲染，地面连接保持原方向。只在首次启用或重做校色时计算。
function directionTiles(){
  const base=textureFeatures();
  if(angleAtlas)return angleAtlas;
  const side=12,stride=stamps.length,rows=(roads.length+1)*16;
  const sheet=create(side*stride,rows*side),g=sheet.getContext("2d",{willReadFrequently:true});
  g.imageSmoothingQuality="medium";
  const out=new Float32Array(rows*stride*4*patternSize);
  const cache=new Map(),stats=new Float32Array(featureSize);
  for(let t=0;t<4;t++){
    const variants=[];
    for(let r=0;r<=roads.length;r++)for(let m=0;m<16;m++)for(let p=0;p<stride;p++){
      if((!p&&t)||opaque(p)!==(r===roads.length)||(opaque(p)&&m))continue;
      const x=p*side,y=(r*16+m)*side;
      paintTile(g,[r,p,0,t],m,x,y,side,side);
      variants.push([r,p,m,(y*sheet.width+x)*4]);
    }
    const data=g.getImageData(0,0,sheet.width,sheet.height).data;
    for(const [r,p,m,offset] of variants){
      const k=patternIndex(r,p,m,t),j=tileIndex(r,p,m);
      if(t)measureTile(data,offset,sheet.width*4,side,stats,0,cache);
      const exact=t&&cal[colorKey(r,p,shape[m],t)];
      const mean=exact&&!photos.has(photoKey(r,p,m,t))?rgb(exact):t?stats.subarray(0,3):base.subarray(j,j+3);
      readPattern(data,offset,sheet.width*4,3,out,k,mean);
      out[k+7]=t?stats[3]:base[j+3];
    }
  }
  angleAtlas=out;
  return out;
}
function photoKey(r,p,mask,t=0){return colorKey(r,p,mask,t)}
function tonePalette(job){
  const data=textureFeatures(),out=[];
  for(const p of job.prints)for(const r of opaque(p)?[-1]:job.paths){
    for(const mask of opaque(p)?[0]:[0,15]){
      const i=tileIndex(r,p,mask);
      out.push(...lab(data[i],data[i+1],data[i+2]),data[i+3]*(.22+job.quiet/200)+(p?job.penalty:0));
    }
  }
  return new Float32Array(out);
}
// 复用材质预览的绘制路径。同一批候选间共享已测过的路面、连接与印花方向。
function renderedPatterns(cells,width,surface,cache){
  const pending=new Map();
  const keys=cells.map((cell,i)=>{
    if(!cell)return null;
    const mask=connection(cells,width,i),key=patternIndex(cell[0],cell[1],mask,cell[3]||0);
    if(!cache.has(key))pending.set(key,{cell,mask});
    return key;
  });
  if(pending.size){
    const side=16,cols=64,sheet=create(cols*side,Math.ceil(pending.size/cols)*side);
    const g=sheet.getContext("2d",{willReadFrequently:true});
    g.imageSmoothingQuality="high";
    let n=0;
    for(const entry of pending.values()){
      const x=n%cols*side,y=Math.floor(n/cols)*side;
      paintSurface(g,entry.cell,entry.mask,x,y,side,side,surface);
      entry.offset=(y*sheet.width+x)*4;n++;
    }
    const data=g.getImageData(0,0,sheet.width,sheet.height).data,stride=4*sheet.width;
    const stats=new Float32Array(featureSize),colors=new Map();
    for(const [key,{offset}] of pending){
      measureTile(data,offset,stride,side,stats,0,colors);
      const tile=new Float32Array(patternSize);
      readPattern(data,offset,stride,4,tile,0,stats.subarray(0,3));
      tile[7]=stats[3];
      cache.set(key,tile);
    }
  }
  return keys.map(k=>cache.get(k));
}
function textureSource(r,p,m,t=0){
  if(photos.has(photoKey(r,p,m,t)))return "实拍";
  if(p&&!opaque(p)&&photos.has(photoKey(r,0,m)))return "实拍底板＋模拟印花";
  return "模拟";
}
function tileArt(r,p,mask){
  const key=p?"p"+p:r+":"+mask;
  if(tileCache.has(key))return tileCache.get(key);
  const c=create(64,64),g=c.getContext("2d",{willReadFrequently:true});
  const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const disc=(x,y,rx,ry,color,angle=0)=>{
    g.beginPath();g.ellipse(x,y,rx,ry,angle,0,Math.PI*2);g.fillStyle=color;g.fill()
  };
  function line(pts,color,width=2,solid=false){
    g.beginPath();g.moveTo(...pts[0]);for(const pt of pts.slice(1))g.lineTo(...pt);
    if(solid){g.fillStyle=color;g.fill()}else{g.lineWidth=width;g.strokeStyle=color;g.stroke()}
  }
  function star(x,y,rad,color){
    const pts=Array.from({length:10},(_,i)=>{
      const a=Math.PI*i/5-Math.PI/2,d=i%2?rad*.56:rad;return [x+Math.cos(a)*d,y+Math.sin(a)*d]
    });
    line(pts,color,0,true);
  }
  const shade="#60462f30",light="#fff7cd69";
  if(p){
    const [,ink,,sides]=stamps[p],color="#"+ink;
    if(opaque(p)){
      box(0,0,64,64,"#"+sides[1]);line([[0,0],[64,0],[0,64]],"#"+sides[0],0,true)
    }else if(p<=4){
      for(const [x,y,d,a] of [[12,14,13,.5],[42,11,12,-.4],[54,32,11,.7],[18,47,14,-.7],[42,53,10,.5],[27,29,8,-.2]]){
        disc(x,y,d*.68,d,color,a);
        line([[x+Math.sin(a)*d,y-Math.cos(a)*d],[x-Math.sin(a)*d,y+Math.cos(a)*d]],shade,2)
      }
    }else if(p<=9){
      if(p<=7)box(26,0,12,64,color);
      if(p===6||p===7)box(p===7?0:32,26,p===7?64:32,12,color);
      if(p===8)line([[32,64],[32,32],[64,32]],color,12);
      if(p===9){g.beginPath();g.arc(64,64,50,Math.PI,Math.PI*1.5);g.lineWidth=12;g.strokeStyle=color;g.stroke()}
    }else if(p<=11){
      for(const [x,y,d] of [[10,10,6],[28,6,4],[49,13,9],[58,28,5],[8,25,3],...(p===11?[[46,42,10],[58,54,5],[33,56,5]]:[])]){
        for(let j=0;j<3;j++){const a=Math.PI*j/3;line([[x-d*Math.cos(a),y-d*Math.sin(a)],[x+d*Math.cos(a),y+d*Math.sin(a)]],color,2)}
      }
    }else{
      for(const outline of flightShapes[Math.floor((p-12)/4)])line(outline,color,0,true);
    }
  }else{
    box(0,0,64,64,"#"+roads[r][1]);
    let seed=r+207;
    function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
    if([2,4,6,8,9,26,27].includes(r)){
      const step=r===6||r===8?16:r===26?21:32;
      for(let y=0;y<64;y+=step)for(let x=y%2||y/step%2?-16:0;x<64;x+=32){
        g.fillStyle=rand()>.5?"#fffae622":"#60432614";
        g.beginPath();g.roundRect(x+1,y+1,30,step-2,r===4?10:r===2?7:2);
        g.fill();g.strokeStyle=shade;g.lineWidth=1.6;g.stroke()
      }
    }
    if(r===7||r===16){
      for(let y=0;y<=80;y+=16)for(let x=y%32?0:32;x<=64;x+=32){
        g.beginPath();g.arc(x,y+12,18,Math.PI,Math.PI*2);
        g.strokeStyle=r===7?shade:"#fffef480";g.lineWidth=r===7?1.8:3;g.stroke()
      }
    }
    if([10,12,13,15].includes(r)){
      const color=r===13?"#557b8259":r===12?"#b65c4d77":shade;
      for(let i=0;i<4;i++){
        g.save();g.translate(32,32);g.rotate(i*Math.PI/2);
        if(r===15)line([[-32,-17],[-17,-17],[0,-31],[17,-17],[32,-17]],color,2);
        else disc(0,-14,8,14,color);
        line([[0,-4],[0,-28]],light);g.restore()
      }
      disc(32,32,4,4,light)
    }
    if(r===11||r===14||r===22){
      g.save();g.translate(32,32);if(r!==22)g.rotate(Math.PI/4);
      for(let i=-64;i<=64;i+=32)for(let j=-64;j<=64;j+=32){
        g.save();g.translate(i+16,j+16);if(r!==11&&(i+j)%64)g.rotate(Math.PI/2);
        box(-16,-16,32,32,rand()>.5?"#88443119":"#fff2bd22");
        for(let k=-16;k<16;k+=r===22?8:16)box(k,-16,1.4,32,shade);
        box(-16,-16,32,1.6,shade);g.restore()
      }
      if(r===11)box(-9,-9,18,18,"#713a27aa");g.restore()
    }
    if(r===17){star(30,32,17,"#ffe174");star(54,9,5,"#ffdf71");star(12,52,4,"#fff2af")}
    if(r>=18&&r<=21){
      box(0,0,64,64,["#376f9a","#54ceb0","#eb5374","#ffab32"][r-18]);
      disc(32,33,21,21,shade);disc(32,31,20,20,"#fffbe3");
    }
    if(r===25)for(let x=0;x<64;x+=22)for(let y=0;y<64;y+=22)box(x,y,20,20,rand()>.5?light:shade);
    if([3,4,28].includes(r))for(let i=0;i<8;i++){
      const x=rand()*64,y=rand()*64;
      disc(x,y,4,2.5,"#6290428a",rand()*3);
      if(r===28){disc(x+2,y-2,3,3,"#fff8d7");disc(x+2,y-2,1,1,"#efbd57")}
    }
    for(let i=0;i<145;i++)box(rand()*64,rand()*64,rand()*2+.6,rand()+.6,rand()>.5?"#fff9d720":"#523c2318");
    // 仅在没有同款路面的边缘画出收边线。
    for(let d=0;d<4;d++){
      if(mask&(1<<d))continue;
      g.save();g.translate(32,32);g.rotate(d*Math.PI/2);g.translate(-32,-32);
      if(r===23||r===24){
        const left=mask&(1<<((d+3)%4))?0:6,right=mask&(1<<((d+1)%4))?0:6;
        box(0,0,64,5,r===23?"#90937b":"#e5be98");box(left,6,64-left-right,4,"#f7f2d1");
      }else if(r===25){
        for(let x=0;x<64;x+=4)disc(x,3,5,rand()*4+3,rand()>.5?"#8faa55":"#6a923d")
      }else if(r===5){
        box(0,0,64,10,"#b7694f");box(0,9,64,2,shade);
        for(let x=0;x<64;x+=16)box(x,0,2,9,shade)
      }else{box(0,0,64,2,shade);box(0,2,64,1,light)}
      g.restore()
    }
  }
  // 让示意底纹和飞跃格的远观均色尽量接近已校准的配色。
  if(!p||opaque(p)){
    const image=g.getImageData(0,0,64,64),a=image.data;
    const shift=rgb(appearance(r,p,shape[mask],cal));
    for(let i=0;i<a.length;i+=4)for(let j=0;j<3;j++)shift[j]-=a[i+j]/4096;
    for(let i=0;i<a.length;i+=4)for(let j=0;j<3;j++)a[i+j]+=shift[j];
    g.putImageData(image,0,0);
  }
  tileCache.set(key,c);
  return c
}
// 只在展示阶段加地表。保留路面收边和印花中心，不把草色写进校色或印花方向表。
function paintSurface(g,cell,mask,x,y,w,h,surface){
  if(!cell){g.fillStyle=surface.color;g.fillRect(x,y,w,h);return}
  if(!surface.gap||mask===15||cell[0]<0){paintTile(g,cell,mask,x,y,w,h);return}
  const [r,p,,t=0]=cell,key=[r,p,t,mask,surface.color,surface.gap].join(",");
  let tile=surfaceCache.get(key);
  if(!tile){
    // 先在百分格上绘制，缩小时保留不足一个屏幕像素的缝。
    tile=create(100,100);
    const ctx=tile.getContext("2d",{willReadFrequently:true}),[top,right,bottom,left]=tileInsets(cell,mask,surface.gap);
    const width=100-left-right,height=100-top-bottom;
    ctx.fillStyle=surface.color;ctx.fillRect(0,0,100,100);
    const photo=photos.get(photoKey(r,p,mask,t));
    ctx.drawImage(photo||photos.get(photoKey(r,0,mask))||tileArt(r,0,mask),left,top,width,height);
    if(p&&!photo){
      ctx.beginPath();ctx.rect(left,top,width,height);ctx.clip();
      drawInk(ctx,tileArt(0,p,0),t,0,0,100,100);
    }
    if(surfaceCache.size>=512)surfaceCache.delete(surfaceCache.keys().next().value);
    surfaceCache.set(key,tile);
  }
  g.drawImage(tile,x,y,w,h);
}
function paintTile(g,cell,mask,x,y,w,h){
  if(!cell){g.fillStyle="#a3be76";g.fillRect(x,y,w,h);return}
  const [r,p,,t=0]=cell,photo=photos.get(photoKey(r,p,mask,t));
  if(photo&&!opaque(p)){g.drawImage(photo,x,y,w,h);return}
  if(!opaque(p))g.drawImage(photos.get(photoKey(r,0,mask))||tileArt(r,0,mask),x,y,w,h);
  if(!p)return;
  drawInk(g,photo||tileArt(0,p,0),t,x,y,w,h);
}
function drawInk(g,ink,t,x,y,w,h){
  if(!t){g.drawImage(ink,x,y,w,h);return}
  g.save();
  g.translate(x+w/2,y+h/2);
  g.rotate(t*Math.PI/2);
  const a=t%2?h:w,b=t%2?w:h;
  g.drawImage(ink,-a/2,-b/2,a,b);
  g.restore();
}
