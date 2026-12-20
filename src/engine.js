"use strict";
// 手工估计的连铺中心、单格和转角偏移。数值用于远观配色。
const roads = [
  ["原始沙土路","f3ca84","f5d28f"], ["耕种土路","a57141","b3814b"],
  ["公园石板路","c0a48b","cdb29c"], ["野趣沙土路","ab8958","b39567"],
  ["庭院碎石路","dcb69d","dcbfa2"], ["简易花坛路","b6785a","ca9272",4],
  ["广场石砖路","bec2ac","d0d0ba"], ["扇形拼砖路","cae2dc","c4dcd9"],
  ["暖黄石砖路","e2d799","efe5bc"], ["四方砖路","b1aa8a","bdb59a"],
  ["锦花砖路","ac9481","b5a38e"], ["井格红砖路","cc8356","d99668"],
  ["经典拼花砖路","dbc59d","e9d8b7"], ["菱形拼花砖路","e4e8ce","f4efd4"],
  ["波纹陶土砖路","d6a785","ddb99b"], ["菱花砖路","e58869","f09a77"],
  ["度假海浪路","69d9cc","7cdfd0"], ["灿烂星石路","72b89b","73bfaa"],
  ["蓝色棋格路","719aac","85acbc"], ["绿色棋格路","94debd","a6e1c4"],
  ["粉色棋格路","f28b98","f69ba2"], ["黄色棋格路","ffc768","ffcf7b"],
  ["经典木纹砖路","dcaa73","e6b781"], ["城市柏油路","656956","939880",8],
  ["复古街区路","d49778","e5c9a5",6], ["花径砖路","b57054","969747",-4],
  ["朴素砖路","ebbf94","f1d1a9"], ["波纹红砖路","ce815a","de9c69"],
  ["花野栖居花径路","66c699","7aceab"]
];
// 飞跃格为两块不透明的三角形，方向按图鉴中的左上、右下记录。
const jumpColors=["23769b","7dd6e1","ff779d","ffca61"];
const jumpPairs=[[0,1],[0,2],[0,3],[1,2],[1,3],[3,2]];
// 按实拍单格比例描出圆角轮廓。经典均色和材质绘制共用同一份图形。
function roundedOutline(points){
  // 两次切角平滑折线，保留双箭头之间的间隙。
  for(let pass=0;pass<2;pass++){
    points=points.flatMap(([x,y],i)=>{
      const [u,v]=points[(i+1)%points.length];
      return [[.75*x+.25*u,.75*y+.25*v],[.25*x+.75*u,.25*y+.75*v]];
    });
  }
  return points;
}
const flightShapes=[
  [roundedOutline([[30,17],[34,17],[46.5,39],[45.5,41],[36,41],[33,45],[31,45],[28,41],[18.5,41],[17.5,39]])],
  [9.5,34].map(x=>roundedOutline([[x,18.75],[x+4,18.75],[x+20.5,30],[x+20.5,34],[x+4,45.25],[x,45.25]])),
  [roundedOutline([[32,15.5],[36,17.5],[39,24],[46.5,25],[48,30],[46.5,33],[42,37],[43.5,44.5],[40,47.5],
    [36,46.5],[32,43.5],[28,46.5],[24,47.5],[20.5,44.5],[22,37],[17.5,33],[16,30],[17.5,25],[25,24],[28,17.5]])]
];
const flightCoverage=flightShapes.map(parts=>parts.reduce((total,points)=>{
  const twiceArea=points.reduce((sum,[x,y],i)=>{
    const [u,v]=points[(i+1)%points.length];
    return sum+x*v-y*u;
  },0);
  return total+Math.abs(twiceArea)/(2*64*64);
},0));
const stamps = [
  ["无印花","000000",0],
  ["留春之叶印花","b1cb55",.44],["观夏之叶印花","30ad86",.43],
  ["随秋之叶印花","e46534",.46],["安冬之叶印花","834a25",.44],
  ...["直线","连接","交叉","倒角","弧线"].map((x,i)=>["绿茵"+x+"印花","fffefa",[.19,.27,.35,.19,.26][i]]),
  ["纷飞雪印花","f7ffff",.11],["飘摇雪印花","fbffff",.16],
  ...["停机坪","航线","终点格"].flatMap((s,i)=>["深蓝","浅蓝","粉色","橙色"].map((c,j)=>
    [c+s+"印花",["23769b","7dd6e1","ff779d","ffab72"][j],flightCoverage[i]])),
  ...jumpPairs.map(([a,b],i)=>{
    const sides=[jumpColors[a],jumpColors[b]];
    return ["飞跃格印花"+(i+1)+"号",hex(blend(rgb(sides[0]),rgb(sides[1]),.5)).slice(1),1,sides]
  })
];
function opaque(p){return stamps[p][2]===1}
// 只限制本次匹配，不改动材料库的勾选项。0 表示裸路面。
function printPolicy(mode,prints,penalty){
  if(mode==="roads")return {prints:[0],penalty:0};
  if(mode==="jump")return {prints:[0,...prints.filter(opaque)],penalty:0,jumpAsFloor:true};
  return {prints,penalty};
}
// -1 表示直接在草地上盖印花。旧备份仍使用数字三元组，覆盖型只保留一份校色。
function colorKey(r,p,s,t=0){
  if(opaque(p))return [0,p,0].join(",");
  return (p&&t?[r,p,s,t]:[r,p,s]).join(",");
}
function connection(plan,width,i){
  const r=plan[i]?.[0];
  if(r==null||r<0)return 0;
  return (plan[i-width]?.[0]===r?1:0) |
    (i%width<width-1&&plan[i+1]?.[0]===r?2:0) |
    (plan[i+width]?.[0]===r?4:0) |
    (i%width&&plan[i-1]?.[0]===r?8:0);
}
// 仅普通路面在未连接的一侧退让半道缝。飞跃格占满自己的格子。
function tileInsets(cell,mask,gap){
  const side=cell&&cell[0]>=0?gap/2:0;
  return [1,2,4,8].map(bit=>mask&bit?0:side);
}
function seamCount(plan,w){
  let count=0;
  for(let i=0;i<plan.length;i++){
    const c=plan[i];if(!c)continue;
    if(i%w&&plan[i-1]&&plan[i-1][0]!==c[0])count++;
    if(i>=w&&plan[i-w]&&plan[i-w][0]!==c[0])count++;
  }
  return count;
}
// 合并相近色后，仅在接缝减少且颜色变化很小时沿用邻格的路面。
// 锁定印花、朝向、飞跃格和空格。不增加新材料组合。
function reduceSeams(input,w,cal,features,directions,pixels,locked){
  const plan=input.map(c=>c&&c.slice()),colors=new Map(),allowed=new Set();
  const key=(r,p,t)=>(r*stamps.length+p)*4+t;
  const color=(r,p,t,m)=>{
    const id=key(r,p,t)*16+m;
    if(!colors.has(id))colors.set(id,lab(...rgb(materialColor(r,p,m,cal,features,t,directions))));
    return colors.get(id);
  };
  const dist=(a,b)=>(a[0]-b[0])**2+1.5*((a[1]-b[1])**2+(a[2]-b[2])**2);
  const original=input.map((c,i)=>{
    if(!c||c[0]<0)return null;
    const [r,p,,t=0]=c;
    allowed.add(key(r,p,t));
    return color(r,p,t,connection(input,w,i));
  });
  for(let pass=0;pass<3;pass++){
    let changed=false;
    for(let n=0;n<plan.length;n++){
      const i=pass%2?plan.length-1-n:n;
      if(!original[i]||locked?.[i])continue;
      const [old,p,,t=0]=plan[i],m=connection(plan,w,i);
      const adj=[i-w,i%w<w-1?i+1:-1,i+w,i%w?i-1:-1];
      const candidates=new Set(adj.map(j=>plan[j]?.[0]).filter(r=>r>=0&&r!==old));
      if(!candidates.size)continue;
      const target=pixels?lab(pixels[4*i],pixels[4*i+1],pixels[4*i+2]):original[i];
      const before=color(old,p,t,m);
      let best=0,winner=old;
      for(const r of candidates){
        if(!allowed.has(key(r,p,t)))continue;
        let gain=0,mask=0,sideCost=0;
        for(let d=0;d<4;d++){
          const j=adj[d],other=plan[j];
          if(!other||(other[0]!==old&&other[0]!==r))continue;
          if(other[0]===r){gain++;mask|=1<<d}else gain--;
          const a=connection(plan,w,j),b=a^(1<<(d^2)),[nr,np,,nt=0]=other;
          sideCost+=dist(color(nr,np,nt,b),color(nr,np,nt,a));
        }
        // 先处理被包围的零散格，避免从边缘开始把少数路面扩散开。
        if(gain<(pass===0?2:1))continue;
        const after=color(r,p,t,mask),shift=dist(after,original[i]);
        if(shift>110)continue;
        const cost=shift+sideCost*.6+Math.max(0,dist(after,target)-dist(before,target))-gain*65;
        if(cost<best){best=cost;winner=r}
      }
      if(winner!==old){plan[i][0]=winner;changed=true}
    }
    if(!changed&&pass>0)break;
  }
  plan.forEach((c,i)=>{if(c)c[2]=shape[connection(plan,w,i)]});
  return plan;
}
// 在选材前的图片上找平坦色面。任何区域都要和起点颜色接近，防止沿渐变一路扩张。
function flatRegions(pixels,w,detail,strength=50){
  const n=pixels.length/4,h=n/w,t=strength/100;
  const distance=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
  const colors=new Array(n),blocked=new Uint8Array(n),seeds=[];
  const stepLimit=(1.15+3.1*t)**2,reach=(1.7+4*t)**2;
  for(let i=0;i<n;i++){
    if(pixels[4*i+3]<128){blocked[i]=1;continue}
    const c=colors[i]=lab(pixels[i*4],pixels[i*4+1],pixels[i*4+2]);
    // 保护落在一格内部的线条、高光和透明轮廓。
    if(detail){
      const k=(Math.floor(i/w)*4*w+2*(i%w))*4;
      for(const j of [k,k+4,k+8*w,k+8*w+4]){
        if(detail[j+3]<128||distance(c,lab(detail[j],detail[j+1],detail[j+2]))>(2.6+5*t)**2){
          blocked[i]=1;break;
        }
      }
    }
  }
  // 多尺度检查色差的方向性。同方向的小步变化是渐变，来回波动通常是噪点。
  for(let i=0;i<n;i++){
    if(!colors[i])continue;
    for(const d of [1,w]){
      const room=d===1?w-1-i%w:h-1-Math.floor(i/w);
      let energy=0,largest=0;
      for(let k=1;k<=Math.min(12,room);k++){
        const j=i+k*d;
        if(!colors[j])break;
        const delta=distance(colors[j],colors[j-d]);
        if(delta>25)break;
        energy+=delta;largest=Math.max(largest,delta);
        if(k!==4&&k!==8&&k!==12)continue;
        const span=distance(colors[j],colors[i]);
        if(span>(1.65+1.7*t)**2&&span>.52*k*energy&&largest<span*.28){
          // 渐变两端只保护仍有明显变化的部分，避免延伸到平坦区里留下细缝。
          for(let p=i;p<=j;p+=d){
            const left=p===i?p:p-d,right=p===j?p:p+d;
            if(distance(colors[left],colors[right])>.16*span/(k*k))blocked[p]=1;
          }
        }
      }
    }
  }
  const around=i=>[i-w,i%w<w-1?i+1:-1,i+w,i%w?i-1:-1];
  for(let i=0;i<n;i++)if(!blocked[i]){
    let cost=0;
    for(const j of around(i))cost+=colors[j]?Math.min(stepLimit,distance(colors[i],colors[j])):stepLimit;
    seeds.push({i,cost});
  }
  seeds.sort((a,b)=>a.cost-b.cost);
  const seen=new Int32Array(n),regions=[];
  const minimum=Math.max(8,Math.round(Math.min(24,8+Math.sqrt(n)*.13)*(1.4-.8*t)));
  for(const {i:start} of seeds){
    if(seen[start])continue;
    const cells=[start],tag=start+1,mean=[0,0,0];
    seen[start]=tag;
    for(let q=0;q<cells.length;q++){
      const i=cells[q];
      for(let k=0;k<3;k++)mean[k]+=colors[i][k];
      for(const j of around(i)){
        if(!colors[j]||blocked[j]||seen[j]||distance(colors[start],colors[j])>reach||distance(colors[i],colors[j])>stepLimit)continue;
        seen[j]=tag;cells.push(j);
      }
    }
    if(cells.length<minimum)continue;
    // 细长的发丝或描边不单独整铺。要求有连续的二维内部。
    let squares=0;
    for(const i of cells)if(i%w<w-1&&seen[i+1]===tag&&seen[i+w]===tag&&seen[i+w+1]===tag)squares++;
    if(squares<Math.max(3,cells.length*.23))continue;
    regions.push({cells,mean:mean.map(v=>v/cells.length)});
  }
  return regions;
}
// 按整片连铺后的不同边框形态选一种裸路面，而非逐格匹配近似均色。
function paveRegions(input,w,regions,paths,features,cal={}){
  const plan=input.map(c=>c&&c.slice()),locked=new Uint8Array(plan.length);
  const members=new Uint8Array(plan.length);
  let area=0,blocks=0;
  for(const {cells,mean} of regions){
    if(!paths.length)break;
    // 一整片的偏色比单格更显眼。额外考虑色相差，低饱和度时自动减弱。
    const difference=([l,a,b])=>{
      const hue=Math.max(0,Math.hypot(a,b)*Math.hypot(mean[1],mean[2])-a*mean[1]-b*mean[2]);
      return (l-mean[0])**2+1.65*((a-mean[1])**2+(b-mean[2])**2)+2.4*hue;
    };
    for(const i of cells)members[i]=1;
    const masks=new Uint32Array(16);
    for(const i of cells){
      const m=(members[i-w]?1:0)|(i%w<w-1&&members[i+1]?2:0)|(members[i+w]?4:0)|(i%w&&members[i-1]?8:0);
      masks[m]++;
    }
    let best=Infinity,road=-1;
    for(const r of paths){
      let score=0;
      for(let m=0;m<16;m++)if(masks[m]){
        const k=tileIndex(r,0,m);
        const color=features?lab(features[k],features[k+1],features[k+2]):lab(...rgb(appearance(r,0,shape[m],cal)));
        const error=difference(color);
        score+=masks[m]*(error+3.4*(features?features[k+3]:0));
      }
      if(score<best){best=score;road=r}
    }
    for(const i of cells)members[i]=0;
    if(road<0)continue;
    // 材料极少时，保留确实更接近原色的印花方案，避免大片换成完全不同的颜色。
    if(best/cells.length>400&&cells.some(i=>plan[i][1])){
      let current=0;
      for(const i of cells){
        const [r,p]=plan[i],m=connection(plan,w,i),k=tileIndex(r,p,m);
        const color=features?lab(features[k],features[k+1],features[k+2]):lab(...rgb(appearance(r,p,shape[m],cal)));
        current+=difference(color)+(features?features[k+3]:0);
      }
      if(best-current>225*cells.length)continue;
    }
    for(const i of cells){
      plan[i]=plan[i].length>3?[road,0,0,0]:[road,0,0];
      locked[i]=1;
    }
    area+=cells.length;blocks++;
  }
  plan.forEach((c,i)=>{if(c)c[2]=shape[connection(plan,w,i)]});
  return {plan,locked,area,blocks};
}
const forms=["独立单格","端头","直线中段","转角","三面相连","连铺内部"];
// 连接位按上、右、下、左排列。相邻印花不影响连接。
const shape=[0,1,1,3,1,2,3,4,1,3,2,4,3,4,4,5];
function rgb(hex){return hex.replace('#','').match(/../g).map(v=>parseInt(v,16))}
function hex(c){return '#'+Array.from(c,v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('')}
function blend(a,b,t){return a.map((v,i)=>v*(1-t)+b[i]*t)}
function appearance(r,p,s,cal){
  const measured=cal[colorKey(r,p,s)];
  if(measured)return measured;
  if(opaque(p))return "#"+stamps[p][1];
  const [,center,single,corner=0]=roads[r];
  const base=cal[[r,0,s]]||hex(blend(rgb(cal[[r,0,5]]||center),rgb(cal[[r,0,0]]||single),
    [1,.74,.46,.57,.25,0][s]).map(x=>x+(s===3?corner:0)));
  if(!p)return base;
  const [,ink,coverage]=stamps[p];
  return hex(blend(rgb(base),rgb(ink),coverage));
}
function lab(r,g,b){
  const lin=x=>x<=10.31475?x/3294.6:((x/255+.055)/1.055)**2.4;
  r=lin(r);g=lin(g);b=lin(b);
  const l=Math.cbrt(.41222147*r+.53633254*g+.05144599*b);
  const m=Math.cbrt(.2119035*r+.68069955*g+.10739696*b);
  const s=Math.cbrt(.08830246*r+.28171884*g+.6299787*b);
  return [100*(.21045426*l+.79361779*m-.00407205*s),
    120*(1.9779985*l-2.4285922*m+.4505937*s),120*(.025904*l+.78277177*m-.80867577*s)];
}
// 以材质实际成像为依据。前 3 项是整格均色，第 4 项是格内色差方差，
// 第 5～8 项是四个象限的明度偏差，最后一项是色度与明度等权时的方差。
const featureSize=9;
function measureTile(data,offset,rowStride,side,features,index,cache){
  let r=0,g=0,b=0,l=0,a=0,z=0,power=0,chroma=0;
  const count=side*side;
  features.fill(0,index+4,index+8);
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const i=offset+y*rowStride+x*4;
    const key=(data[i]<<16)|(data[i+1]<<8)|data[i+2];
    let color=cache?.get(key);
    if(!color){
      color=lab(data[i],data[i+1],data[i+2]);
      if(cache&&cache.size<65536)cache.set(key,color);
    }
    const [L,A,B]=color;
    r+=data[i];g+=data[i+1];b+=data[i+2];
    l+=L;a+=A;z+=B;power+=L*L+2*(A*A+B*B);
    chroma+=A*A+B*B;
    features[index+4+(y>=side/2?2:0)+(x>=side/2?1:0)]+=L;
  }
  l/=count;a/=count;z/=count;
  features[index]=r/count;features[index+1]=g/count;features[index+2]=b/count;
  features[index+3]=Math.max(0,power/count-l*l-2*(a*a+z*z));
  features[index+8]=Math.max(0,(power-chroma)/count-l*l-a*a-z*z);
  for(let d=4;d<8;d++)features[index+d]=features[index+d]*4/count-l;
}
function tileIndex(r,p,m){
  return (((opaque(p)?roads.length:r)*16+m)*stamps.length+p)*featureSize;
}
function materialColor(r,p,m,cal,features,t=0,directions){
  if(t&&directions){
    const k=patternIndex(r,p,m,t);
    return hex(directions.tiles.subarray(k,k+3));
  }
  if(!features)return appearance(r,p,shape[m],cal);
  const i=tileIndex(r,p,m);
  return hex(features.subarray(i,i+3))
}
// 各版使用同一套候选、连铺和校色规则，分别保留不同的材质评分方法。
const algorithms={
  balanced:{name:"轮廓平衡",tip:"兼顾色相与相邻格的明暗变化。",chroma:.65,hue:true,gradient:true},
  hue:{name:"色相优先",tip:"优先保留冷暖色，减少色相偏移。",chroma:.65,hue:true},
  smooth:{name:"平整色块",tip:"压低格内反差，适合大面积纯色。",chroma:.35},
  vivid:{name:"丰富配色",tip:"允许更多花纹，保留细小色差。",chroma:1},
  classic:{name:"经典均色",tip:"按远观均色选材，不计格内纹理。",chroma:0}
};
function solve({width:w,height:h,pixels,paths,prints,cal,penalty,rounds=4,features,detail,quiet=0,algorithm="balanced",directions,jumpAsFloor=false}){
  if((!paths.length&&!prints.some(opaque))||!prints.includes(0))throw Error("请至少启用一种路面或飞跃格印花");
  // 内部用单独一行表示草地上的全覆盖印花，避免和透明留空的 -1 冲突。
  const grass=roads.length, covered=prints.filter(opaque),regular=prints.filter(p=>!opaque(p));
  const options=paths.map(r=>[r,regular]);
  if(covered.length)options.push([grass,covered]);
  const n=w*h, stride=stamps.length, size=16*(grass+1)*stride;
  const policy=algorithms[algorithm];
  const weight=features&&algorithm!=="classic"?quiet/100:0;
  const colorWeight=1+policy.chroma*weight;
  const L=new Float32Array(size), A=new Float32Array(size), B=new Float32Array(size);
  const noise=new Float32Array(size),quadrants=new Float32Array(4*n);
  for(const [r,choices] of options)for(let m=0;m<16;m++)for(const p of choices){
    const j=(r*16+m)*stride+p;
    if(weight){
      const k=j*featureSize,stamp=p&&!opaque(p);
      [L[j],A[j],B[j]]=lab(features[k],features[k+1],features[k+2]);
      const variance=features[k+3];
      if(algorithm==="vivid")noise[j]=features[k+8];
      else if(algorithm==="smooth")noise[j]=variance*(.6+1.8*weight)+(stamp?35*weight:0);
      else noise[j]=variance*(.45+1.25*weight)+(stamp?(policy.gradient?Math.min(80,variance*12):80)*weight:0);
    }else [L[j],A[j],B[j]]=lab(...rgb(appearance(r,p,shape[m],cal)));
  }
  const goal=new Float32Array(n*3),road=new Int16Array(n).fill(-1),print=new Uint8Array(n),mask=new Uint8Array(n);
  const adj=Array.from({length:n},(_,i)=>[i>=w?i-w:-1,i%w<w-1?i+1:-1,i<n-w?i+w:-1,i%w?i-1:-1]);
  const score=(i,j)=>{
    const a=goal[i*3+1],b=goal[i*3+2];
    const diff=(goal[i*3]-L[j])**2+colorWeight*((a-A[j])**2+(b-B[j])**2);
    if(!weight)return diff;
    const k=j*featureSize+4,q=i*4;
    const alignment=quadrants[q]*features[k]+quadrants[q+1]*features[k+1]+
      quadrants[q+2]*features[k+2]+quadrants[q+3]*features[k+3];
    // 当可用纯色很少时，也要避免用色相相反的材质填满整个色块。
    const opposite=policy.hue?Math.max(0,-a*A[j]-b*B[j]):0;
    return diff+weight*(noise[j]+6*opposite-.25*alignment);
  };
  const cost=(i,m)=>score(i,(road[i]*16+m)*stride+print[i]);
  for(let i=0;i<n;i++){
    if(pixels[4*i+3]<128)continue;
    goal.set(lab(pixels[i*4],pixels[i*4+1],pixels[i*4+2]),3*i);
    if(weight&&detail){
      const top=(Math.floor(i/w)*4*w+2*(i%w))*4;
      for(let q=0;q<4;q++){
        const o=top+(q>>1)*8*w+(q%2)*4;
        if(detail[o+3]>=128)quadrants[4*i+q]=lab(detail[o],detail[o+1],detail[o+2])[0]-goal[i*3];
      }
    }
    let best=Infinity;
    for(const [r,choices] of options)for(const p of choices){
      const j=r*16*stride+p;
      const v=Math.min(score(i,j),score(i,j+15*stride))+(p?penalty:0);
      if(v<best){best=v;road[i]=r;print[i]=p}
    }
  }
  for(let i=0;i<n;i++)if(road[i]>=0)adj[i].forEach((k,d)=>{if(road[k]===road[i])mask[i]|=1<<d});
  // 每次改动同时核算四个邻格边框的色差。正反交替扫描，只接受总误差下降的替换。
  const masks=new Uint8Array(grass+1),extra=new Float64Array(grass+1),support=new Float64Array((grass+1)*stride);
  for(let pass=0;pass<rounds;pass++){
    let changed=false;
    for(let t=0;t<n;t++){
      const i=pass%2?n-1-t:t, old=road[i];
      if(old<0)continue;
      masks.fill(0);extra.fill(0);
      // 比较相邻格成像后的梯度和原图梯度。邻格残差先合成一个局部目标，
      // 避免对每个候选重复遍历四邻，也不把单个无法还原的极亮/暗点扩散出去。
      let dl=0,da=0,db=0,influence=0;
      for(let d=0;d<4;d++){
        const k=adj[i][d],r=road[k];
        if(k<0||r<0)continue;
        const bit=1<<(d^2);
        masks[r]|=1<<d;
        extra[r]+=cost(k,mask[k]|bit)-cost(k,mask[k]&~bit);
        // 平缓区域优先连成同一块，跨越源图轮廓时不强求一致。
        if(weight){
          const delta=(goal[3*i]-goal[3*k])**2+(goal[3*i+1]-goal[3*k+1])**2+(goal[3*i+2]-goal[3*k+2])**2;
          const smooth=weight*14/(1+delta/20);
          extra[r]-=smooth*.35;
          support[r*stride+print[k]]+=smooth;
          if(!policy.gradient)continue;
          const j=(r*16+mask[k])*stride+print[k];
          const l=L[j]-goal[3*k],a=A[j]-goal[3*k+1],b=B[j]-goal[3*k+2];
          const f=.32*weight/(1+delta/240+(l*l+a*a+b*b)/480);
          dl+=l*f;da+=a*f;db+=b*f;influence+=f;
        }
      }
      const targetL=goal[3*i],targetA=goal[3*i+1],targetB=goal[3*i+2];
      function gradient(j){
        if(!influence)return 0;
        const l=L[j]-targetL,a=A[j]-targetA,b=B[j]-targetB;
        return influence*(l*l+a*a+b*b)-2*(l*dl+a*da+b*db);
      }
      let opt=old, ink=print[i], best=cost(i,mask[i])+gradient((old*16+mask[i])*stride+ink)+extra[old]+(ink?penalty:0)-support[old*stride+ink];
      for(const [r,choices] of options){
        const j=(r*16+masks[r])*stride;
        for(const p of choices){
          const v=score(i,j+p)+gradient(j+p)+extra[r]+(p?penalty:0)-support[r*stride+p];
          if(v<best-1e-6){best=v;opt=r;ink=p}
        }
      }
      if(weight)for(const k of adj[i])if(k>=0&&road[k]>=0)support[road[k]*stride+print[k]]=0;
      if(opt===old&&ink===print[i])continue;
      changed=true;
      road[i]=opt;print[i]=ink;mask[i]=masks[opt];
      adj[i].forEach((k,d)=>{if(k>=0){const bit=1<<(d^2);mask[k]=road[k]===opt?mask[k]|bit:mask[k]&~bit}});
    }
    if(!changed)break;
  }
  const plan=Array.from(road,(r,i)=>r<0?null:r===grass?[-1,print[i],0]:[r,print[i],shape[mask[i]]]);
  if(directions)orientPlan(plan,w,directions,{paths,prints,penalty,weight,algorithm,jumpAsFloor});
  return plan;
}
// 每格保存 RGB 均色、感知均色、格内方差和 16 个小区域的三通道偏差。
// 第四个格子字段是从图鉴默认方向开始顺时针旋转的次数。
const patternSize=56;
function patternIndex(r,p,m,t){
  return ((((opaque(p)?roads.length:r)*16+(opaque(p)?0:m))*stamps.length+p)*4+t)*patternSize;
}
function readPattern(data,offset,stride,step,out,k,mean){
  let l=0,a=0,b=0;
  const mid=lab(...mean);
  out.set(mean,k);out.set(mid,k+3);
  for(let q=0;q<16;q++){
    const start=offset+(q>>2)*step*stride+(q%4)*step*4;
    let r=0,g=0,z=0,n=0;
    for(let y=0;y<step;y++)for(let x=0;x<step;x++){
      const j=start+y*stride+4*x;
      if(data[j+3]<128)continue;
      r+=data[j];g+=data[j+1];z+=data[j+2];n++;
    }
    const c=n?lab(r/n,g/n,z/n):mid;
    out.set(c,k+8+q*3);
    l+=c[0];a+=c[1];b+=c[2];
  }
  let power=0;
  for(let j=k+8;j<k+patternSize;j+=3){
    out[j]-=l/16;out[j+1]-=a/16;out[j+2]-=b/16;
    power+=out[j]**2+out[j+1]**2+out[j+2]**2;
  }
  out[k+6]=power/16;
  out[k+7]=out[k+6];
}
function imagePatterns(pixels,detail,w){
  const targets=new Float32Array(pixels.length/4*patternSize);
  for(let i=0;i<pixels.length/4;i++){
    if(pixels[i*4+3]<128)continue;
    readPattern(detail,(Math.floor(i/w)*4*w+i%w)*16,w*16,1,targets,i*patternSize,pixels.subarray(i*4,i*4+3));
  }
  return targets;
}
// 同时比较远看的色块、相邻格的明暗与色彩变化、近看的格内纹理。
// 边缘和细节始终以未调色图为准，防止降低饱和度或对比度就能获得高分。
function toneLoss(reference,tuned,rendered,w,quiet=85){
  let error=0,shift=0,count=0,edges=0,gradient=0;
  const dist=(l,a,b)=>l*l+1.35*(a*a+b*b);
  for(let i=0;i<rendered.length;i++){
    const tile=rendered[i];
    if(!tile)continue;
    count++;
    const k=i*patternSize;
    const [l,a,b]=lab(tuned[i*4],tuned[i*4+1],tuned[i*4+2]);
    const dl=tile[3]-reference[k+3],da=tile[4]-reference[k+4],db=tile[5]-reference[k+5];
    const move=(l-reference[k+3])**2+(a-reference[k+4])**2+(b-reference[k+5])**2;
    shift+=move;
    let pattern=0;
    for(let j=8;j<patternSize;j+=3)
      pattern+=dist(tile[j]-reference[k+j],tile[j+1]-reference[k+j+1],tile[j+2]-reference[k+j+2]);
    const excess=Math.max(0,tile[7]-tile[6]);
    // 有明显底色的区域，避免为了压低纹理方差而改成灰色或相反的冷暖色。
    const x=reference[k+4],y=reference[k+5],chroma=Math.hypot(x,y);
    const lostHue=Math.max(0,.45*chroma-(x*tile[4]+y*tile[5])/Math.max(1,chroma)-1);
    error+=.62*dist(dl,da,db)+.38*dist(tile[3]-l,tile[4]-a,tile[5]-b)+.2*move+
      (.3+quiet/400)*pattern/16+(.07+quiet/700)*excess+2*lostHue**2;
    for(const j of [i%w?i-1:-1,i-w]){
      const other=rendered[j];if(!other)continue;
      const q=j*patternSize;
      gradient+=dist(dl-other[3]+reference[q+3],da-other[4]+reference[q+4],db-other[5]+reference[q+5]);
      edges++;
    }
  }
  return {loss:count?error/count+.85*gradient/Math.max(1,edges):Infinity,shift:Math.sqrt(shift/Math.max(1,count))};
}
// 在已有均色解上细化。轮廓处允许换路面和印花，合并色组后只重选角度。
function orientPlan(plan,w,{tiles,targets,mode="balanced"},options){
  const {paths,prints,penalty=0,weight=0,algorithm="classic",jumpAsFloor=false}=options||{};
  const policy=algorithms[algorithm],colorWeight=1+policy.chroma*weight;
  const reselect=weight&&paths&&mode!=="angle";
  const choices=reselect?paths.map(r=>[r,prints.filter(p=>!opaque(p))]):[];
  if(reselect&&prints.some(opaque))choices.push([-1,prints.filter(opaque)]);
  const masks=new Uint8Array(roads.length),extra=new Float64Array(roads.length+1);
  const angular=algorithm==="smooth"?1.35:2;
  function score(i,r,p,m,t,overhead,limit){
    const k=patternIndex(r,p,m,t),q=i*patternSize;
    const dl=tiles[k+3]-targets[q+3],da=tiles[k+4]-targets[q+4],db=tiles[k+5]-targets[q+5];
    const wrongHue=policy.hue?Math.max(0,-tiles[k+4]*targets[q+4]-tiles[k+5]*targets[q+5]):0;
    const variance=tiles[k+7],strength=tiles[k+6];
    // 未被 4 × 4 采样解释的细碎纹理依旧计入杂纹代价。
    const loss=overhead+dl*dl+colorWeight*(da*da+db*db)+6*weight*wrongHue+
      strength+weight*Math.max(0,variance-strength)*(algorithm==="smooth"?1.8:1)+(t?1.5:0);
    // 柯西不等式给出相关性的上限，色差过大的候选无需做完整点积。
    if(loss-angular*Math.sqrt(strength*targets[q+6])>=limit)return Infinity;
    let dot=0;
    for(let j=8;j<patternSize;j++)dot+=tiles[k+j]*targets[q+j];
    return loss-angular*dot/16;
  }
  const local=(i,m)=>{const [r,p,,t=0]=plan[i];return score(i,r,p,m,t,0,Infinity)};
  if(reselect)for(let i=0;i<plan.length;i++){
    const cell=plan[i],q=i*patternSize;
    if(!cell||targets[q+6]<12)continue;
    masks.fill(0);extra.fill(0);
    const [old,ink]=cell,neighbors=[i-w,i%w<w-1?i+1:-1,i+w,i%w?i-1:-1];
    for(let d=0;d<4;d++){
      const j=neighbors[d],other=plan[j];
      if(!other||other[0]<0)continue;
      const r=other[0],bit=1<<(d^2),m=connection(plan,w,j);
      masks[r]|=1<<d;
      const delta=(targets[q+3]-targets[j*patternSize+3])**2;
      extra[r]+=local(j,m|bit)-local(j,m&~bit)-weight*8/(1+delta/25);
    }
    let best=local(i,connection(plan,w,i))+(ink?penalty:0)+(old<0?0:extra[old]),winner=cell;
    for(const [r,allowed] of choices){
      const m=r<0?0:masks[r],edge=r<0?0:extra[r];
      for(const p of allowed){
        // 给原方案留出容差，避免为了很小的改善在平滑区域引入碎块。
        const keep=r===old&&p===ink;
        const overlay=p&&!(jumpAsFloor&&opaque(p));
        const change=keep?0:weight*((algorithm==="smooth"?42:16)+(mode==="balanced"?(overlay?115:42):0));
        const overhead=edge+change+(p?penalty:0);
        for(let t=0;t<(p?4:1);t++){
          const v=score(i,r,p,m,t,overhead,best);
          if(v<best-1e-5){best=v;winner=[r,p,shape[m],t]}
        }
      }
    }
    plan[i]=winner;
  }
  // 邻格换材会改变边框。按最终连接重新比较四个角度，平局保留 0°。
  for(let i=0;i<plan.length;i++){
    const c=plan[i];if(!c)continue;
    const m=connection(plan,w,i);
    c[2]=shape[m];c[3]=0;
    if(!c[1]||targets[i*patternSize+6]<1)continue;
    let best=local(i,m);
    for(let t=1;t<4;t++){
      const v=score(i,c[0],c[1],m,t,0,best);
      if(v<best-1e-5){best=v;c[3]=t}
    }
  }
}
// 用未合并的摆放图建立色组树。按组合在图中的实际连接状态加权估色。
// 完全链接聚类限制组内最大色差，防止沿着连续渐变把深浅两端也串成一色。
function colorGroups(plan,width,cal,features,quiet=0,algorithm="balanced",directions){
  if(!quiet||algorithm==="classic")features=null;
  const palette=new Map(), colors=new Map(), stride=stamps.length;
  const ids=plan.map((cell,i)=>{
    if(!cell)return -1;
    const [,p,s]=cell,r=opaque(p)?-1:cell[0],key=r*stride+p;
    if(!palette.has(key))palette.set(key,{id:palette.size,r,p,n:0,sum:[0,0,0],noise:0});
    const mask=connection(plan,width,i),item=palette.get(key);
    const t=algorithm==="classic"||directions?.mode==="angle"?0:cell[3]||0,variant=(key*16+mask)*4+t;
    if(!colors.has(variant))colors.set(variant,lab(...rgb(materialColor(r,p,mask,cal,features,t,directions))));
    if(features)item.noise+=t&&directions?directions.tiles[patternIndex(r,p,mask,t)+7]:features[tileIndex(r,p,mask)+(algorithm==="vivid"?8:3)];
    const c=colors.get(variant);
    item.n++;
    for(let d=0;d<3;d++)item.sum[d]+=c[d];
    return item.id;
  });
  const items=[...palette.values()],n=items.length;
  const distance=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
  const nodes=items.map(item=>{
    item.color=item.sum.map(v=>v/item.n);
    return {members:[item],limit:0,rep:item};
  });
  const dist=nodes.map((a,i)=>Float64Array.from(items,b=>distance(items[i].color,b.color)));
  // 沿最近邻链寻找互为最近邻的组，每对只合并一次。拖动时直接切分这棵树。
  const active=new Set(nodes.keys()),chain=[];
  while(active.size>1){
    if(!chain.length)chain.push(active.values().next().value);
    const i=chain.at(-1),prev=chain.at(-2);
    let j=prev,best=j===undefined?Infinity:dist[i][j];
    for(const k of active)if(k!==i&&dist[i][k]<best){best=dist[i][k];j=k}
    if(j!==prev){chain.push(j);continue}
    chain.length-=2;
    const left=nodes[i],right=nodes[j],members=left.members.concat(right.members);
    const total=members.reduce((sum,m)=>sum+m.n,0);
    const center=[0,1,2].map(d=>members.reduce((sum,m)=>sum+m.sum[d],0)/total);
    // 代表色必须是原方案已有的可铺组合，按用量加权，避免少量杂色改变大面积底色。
    const loss=m=>distance(m.color,center)+quiet/100*m.noise/m.n;
    const rep=members.reduce((a,b)=>{
      const delta=loss(a)-loss(b);
      if(Math.abs(delta)<1e-8)return a.n>=b.n?a:b;
      return delta<0?a:b;
    });
    nodes[i]={left,right,limit:best,members,rep};
    active.delete(j);
    for(const k of active)if(k!==i)dist[k][i]=dist[i][k]=Math.max(dist[i][k],dist[j][k]);
  }
  const root=nodes[active.values().next().value];
  function apply(strength){
    if(!strength||!root)return {plan,count:n};
    const threshold=(30*(strength/100)**1.55)**2;
    const lookup=[],pending=[root];
    let count=0;
    while(pending.length){
      const node=pending.pop();
      if(node.limit>threshold){pending.push(node.left,node.right);continue}
      count++;
      for(const m of node.members)lookup[m.id]=node.rep;
    }
    if(count===n&&directions)return {plan,count};
    const result=ids.map((id,i)=>id<0?null:[lookup[id].r,lookup[id].p,0,plan[i][3]||0].slice(0,plan[i].length));
    if(directions)orientPlan(result,width,directions,{algorithm,weight:algorithm==="classic"?0:quiet/100});
    else result.forEach((c,i)=>{if(c)c[2]=shape[connection(result,width,i)]});
    return {plan:result,count};
  }
  return {originalCount:n,apply};
}
if(typeof module!=="undefined")module.exports={solve,roads,stamps,shape,appearance,hex,rgb,lab,colorGroups,opaque,printPolicy,colorKey,connection,measureTile,tileIndex,materialColor,algorithms,featureSize,flightShapes,patternSize,patternIndex,readPattern,imagePatterns,orientPlan,tileInsets,seamCount,reduceSeams,toneLoss,flatRegions,paveRegions};
