"use strict";
// 翻转方向以屏幕为准。旋转时同步交换翻转轴，保留操作顺序。
const initialEdit=()=>({turn:0,flipX:false,flipY:false,invert:false,brightness:0,contrast:0,saturation:0,hue:0});
function rotateEdit(edit,direction){
  return {...edit,turn:(edit.turn+direction+4)%4,flipX:edit.flipY,flipY:edit.flipX};
}
function edited(edit){
  const {turn,flipX,flipY,invert,brightness,contrast,saturation}=edit;
  return !!(turn%2||flipX!==(turn===2)||flipY!==(turn===2)||invert||brightness||contrast||saturation||edit.hue);
}
// 变换整个画布，包括奇数宽度的留白。用整数矩阵避免 90° 旋转产生半像素偏差。
function imageMatrix(edit,width,height){
  const {turn,flipX,flipY}=edit;
  const [a,b,c,d]=[[1,0,0,1],[0,1,-1,0],[-1,0,0,-1],[0,-1,1,0]][turn];
  const sx=flipX?-1:1,sy=flipY?-1:1;
  return [sx*a,sy*b,sx*c,sy*d,sx*(a+c)<0?width:0,sy*(b+d)<0?height:0];
}
function tonePixels(data,{brightness,contrast,saturation,invert,hue=0}){
  const gain=contrast>0?1+contrast/50:1+contrast/100;
  const sat=1+saturation/100,sign=invert?-1:1;
  const offset=127.5+brightness*2.55;
  const cos=Math.cos(hue*Math.PI/180),sin=Math.sin(hue*Math.PI/180);
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    const gray=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
    // 在亮度固定的色差平面上旋转，灰色和透明度保持不变。
    const u=(data[i+2]-gray)/1.8556,v=(data[i]-gray)/1.5748;
    const r=hue?1.5748*(v*cos-u*sin):data[i]-gray;
    const b=hue?1.8556*(u*cos+v*sin):data[i+2]-gray;
    const g=hue?-(.2126*r+.0722*b)/.7152:data[i+1]-gray;
    data[i]=Math.round((gray+r*sat-127.5)*gain*sign+offset);
    data[i+1]=Math.round((gray+g*sat-127.5)*gain*sign+offset);
    data[i+2]=Math.round((gray+b*sat-127.5)*gain*sign+offset);
  }
}
const tones=["brightness","contrast","saturation","hue"];
const toneRanges=[
  {limits:[5,9,14,7],maxShift:5},
  {limits:[10,18,28,15],maxShift:9},
  {limits:[15,27,40,24],maxShift:13}
];
// 均匀抽取非空格，先用当前材料的色域筛选，再由完整摆放算法复核。
function toneShortlist(raw,palette,reference,range,toLab){
  const options=[];
  // 允许偏色越大，可供选择的参数越多。保留较小范围内的全部入围方案。
  for(const level of toneRanges){
    const next=sampleTones(raw,palette,reference,level,toLab);
    for(const item of next){
      if(!options.some(other=>tones.every(key=>other[key]===item[key])))options.push(item);
    }
    if(level===range)break;
  }
  return options;
}
function sampleTones(raw,palette,reference,range,toLab){
  const indices=[];
  for(let i=0;i<raw.length;i+=4)if(raw[i+3]>=128)indices.push(i);
  if(!indices.length||!palette.length)return [];
  const n=Math.min(160,indices.length),sample=new Uint8ClampedArray(n*4);
  for(let i=0;i<n;i++){
    const j=indices[Math.floor((i+.5)*indices.length/n)];
    sample.set(raw.subarray(j,j+4),i*4);
  }
  const colors=data=>Array.from({length:n},(_,i)=>toLab(data[4*i],data[4*i+1],data[4*i+2]));
  const neutral=sample.slice();tonePixels(neutral,reference);
  const base=colors(neutral),choices=[],{limits,maxShift}=range;
  const vectors=[];
  for(const b of [-1,0,1])for(const c of [-1,0,1])for(const s of [-1,0,1])for(const h of [-1,0,1]){
    if(!b&&!c&&!s&&!h)continue;
    vectors.push([b,c,s,h]);
    if(Math.abs(b)+Math.abs(c)+Math.abs(s)+Math.abs(h)<=2)vectors.push([b/2,c/2,s/2,h/2]);
  }
  for(const vector of vectors){
    const settings={...reference};
    tones.forEach((key,i)=>settings[key]=Math.round(vector[i]*limits[i]));
    const data=sample.slice();tonePixels(data,settings);
    let loss=0,shift=0;
    const mapped=colors(data);
    for(let i=0;i<n;i++){
      const [l,a,b]=mapped[i],src=base[i];
      shift+=(l-src[0])**2+(a-src[1])**2+(b-src[2])**2;
      let best=Infinity;
      for(let j=0;j<palette.length;j+=4){
        const d=(l-palette[j])**2+1.4*((a-palette[j+1])**2+(b-palette[j+2])**2)+palette[j+3];
        if(d<best)best=d;
      }
      loss+=best;
    }
    if(shift>n*maxShift**2||shift<.01*n)continue;
    choices.push({settings,vector,mapped,cost:loss+.23*shift});
  }
  choices.sort((a,b)=>a.cost-b.cost);
  // 分开保留贴近色板、增强轮廓和转移色相的候选，避免全是同一方向的微调。
  const out=[];
  function pick(filter){
    for(const candidate of choices){
      if(!filter(candidate.vector))continue;
      if(out.some(prev=>candidate.mapped.reduce((sum,c,i)=>{
        const p=prev.mapped[i];
        return sum+(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2;
      },0)<n*(maxShift*.29)**2))continue;
      out.push(candidate);break;
    }
  }
  pick(()=>true);pick(v=>v[1]>0);pick(v=>v[3]!==0&&v[2]>=0);pick(v=>v[2]>0);
  pick(v=>v[0]===0&&v[1]===0&&v[2]>=0);
  if(range===toneRanges[0])for(let i=0;i<2;i++)pick(()=>true);
  return out.map(c=>c.settings);
}
function rankTones(entries,range){
  const current=entries[0],neutral=entries.find(e=>tones.every(k=>!e.settings[k]));
  // 整图再次核对偏色幅度。超出范围的手动参数只作对照。
  const allowed=e=>e.shift<=range.maxShift&&tones.every((key,i)=>Math.abs(e.settings[key])<=range.limits[i]);
  const eligible=entries.filter(allowed).sort((a,b)=>a.loss-b.loss);
  const different=(a,b)=>a.plan.some((c,i)=>c&&(c[0]!==b.plan[i][0]||c[1]!==b.plan[i][1]||(c[3]||0)!==(b.plan[i][3]||0)));
  const unique=[];
  for(const item of [neutral,...eligible]){
    if(!unique.some(e=>!different(e,item)))unique.push(item);
  }
  unique.sort((a,b)=>a.loss-b.loss);
  const chosen=!different(unique[0],current)&&allowed(current)?current:unique[0];
  const shown=[current];
  if(chosen!==current)shown.push(chosen);
  for(const item of unique){
    if(shown.length===3)break;
    if(shown.every(e=>different(e,item)))shown.push(item);
  }
  return {current,neutral,chosen,shown};
}
if(typeof module!=="undefined")module.exports={initialEdit,rotateEdit,edited,imageMatrix,tonePixels,toneShortlist,toneRanges,rankTones};
