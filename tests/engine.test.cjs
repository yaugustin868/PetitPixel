const {test}=require("node:test");
const assert=require("node:assert/strict");
const {initialEdit,rotateEdit,edited,imageMatrix,tonePixels}=require("../src/editing.js");
const {toneRanges,toneShortlist,rankTones}=require("../src/editing.js");
const {lab,toneLoss}=require("../src/engine.js");
test("色相调节保留灰阶、透明像素与亮度",()=>{
  const data=new Uint8ClampedArray([130,130,130,255,50,100,150,180,0,0,255,0]);
  const settings={...initialEdit(),hue:20};
  assert.equal(edited(settings),true);
  tonePixels(data,settings);
  assert.deepEqual([...data.slice(0,4)],[130,130,130,255]);
  assert.deepEqual([...data.slice(7)],[180,0,0,255,0]);
  assert.notEqual(data[4],50);
  assert.ok(Math.abs(.2126*(data[4]-50)+.7152*(data[5]-100)+.0722*(data[6]-150))<1);
});
test("推荐随可用材料改变，限定调色范围并保持手动反相与翻转",()=>{
  const pixels=new Uint8ClampedArray([128,128,128,255,255,0,255,0]);
  const ref={...initialEdit(),invert:true,flipX:true};
  const search=(value,range)=>toneShortlist(pixels,[...lab(value,value,value),0],ref,range,lab);
  for(const range of toneRanges){
    const light=search(170,range),dark=search(72,range);
    assert.ok(light.some(s=>s.brightness>0)&&dark.some(s=>s.brightness<0));
    assert.notDeepEqual(light,dark);
    for(const item of [...light,...dark]){
      assert.ok(item.invert&&item.flipX);
      for(const [i,key] of ["brightness","contrast","saturation","hue"].entries())assert.ok(Math.abs(item[key])<=range.limits[i]);
      const data=pixels.slice();tonePixels(data,item);
      assert.ok(Math.abs(lab(...data)[0]-lab(127,127,127)[0])<=range.maxShift);
    }
  }
  pixels[3]=0;
  assert.deepEqual(search(140,toneRanges[1]),[]);
});
test("放宽偏色保留小幅调色方案，整图超限或摆法相同的参数不替换原图",()=>{
  const image=new Uint8ClampedArray([40,120,170,255,200,190,100,255]);
  const choices=toneRanges.map(range=>toneShortlist(image,[...lab(65,146,172),0],initialEdit(),range,lab));
  for(let i=0;i<2;i++)assert.deepEqual(choices[i],choices[i+1].slice(0,choices[i].length));
  const trial=(road,brightness,loss,shift)=>({plan:[[road,0,0],null],settings:{...initialEdit(),brightness},loss,shift});
  const original=trial(0,0,12,0),copy=trial(0,2,4,2),good=trial(1,4,9,4),tooFar=trial(2,5,2,7);
  const small=rankTones([original,copy,good,tooFar],toneRanges[0]);
  assert.equal(small.chosen,good);
  assert.deepEqual(small.shown,[original,good]);
  assert.equal(rankTones([original,copy,good,tooFar],toneRanges[1]).chosen,tooFar);
  assert.equal(rankTones([original,copy],toneRanges[0]).chosen,original);
  const manual=trial(3,70,1,3);
  assert.equal(rankTones([manual,original,good],toneRanges[1]).chosen,good);
});
test("试铺评分保留原图轮廓和方向细节，排斥均色相同的杂纹",()=>{
  const data=new Uint8ClampedArray([80,80,80,255,160,160,160,255]);
  const pattern=new Float32Array(patternSize*2);
  pattern.set(lab(80,80,80),3);pattern.set(lab(160,160,160),patternSize+3);
  pattern[8]=10;pattern[11]=-10;
  const a=pattern.slice(0,patternSize),b=pattern.slice(patternSize);
  const loss=(x,y)=>toneLoss(pattern,data,[x,y],2).loss;
  assert.ok(loss(a,b)<1e-8);
  const noisy=a.slice();noisy[7]=80;
  assert.ok(loss(a,b)<loss(noisy,b));
  const rotated=a.slice();rotated[8]=-10;rotated[11]=10;
  assert.ok(loss(a,b)<loss(rotated,b));
  const flat=a.slice();flat[3]=b[3];
  assert.ok(loss(a,b)<loss(flat,b));
  assert.ok(loss(a,null)<1e-8);
});
const {patternSize,patternIndex,readPattern,imagePatterns,orientPlan}=require("../src/engine.js");
const {tileInsets,seamCount,reduceSeams}=require("../src/engine.js");
const {printPolicy}=require("../src/engine.js");
const {flatRegions,paveRegions}=require("../src/engine.js");
test("纯色区容忍细小噪声，保留格内高光、透明边、独立细线和空格",()=>{
  const pixels=rgba(Array.from({length:100},(_,i)=>180+(i*17%5)-2));
  const detail=rgba(Array(400).fill(180));
  detail[0]=detail[1]=detail[2]=250;
  detail[8+3]=0;
  pixels[4*22+3]=0;
  for(let x=0;x<10;x++)pixels.set([20,20,20,255],4*(50+x));
  const regions=flatRegions(pixels,10,detail);
  assert.equal(regions.length,2);
  const indices=regions.flatMap(r=>r.cells);
  assert.equal(indices.length,87);
  for(const i of [0,1,22,51,59])assert.ok(!indices.includes(i));
  assert.equal(flatRegions(rgba(Array(48).fill(50)),48).length,0);
});
test("连续横向、纵向和斜向渐变不因单步色差小而被整铺",()=>{
  for(const slope of [(x,y)=>x,(x,y)=>y,(x,y)=>x+y]){
    const data=rgba(Array.from({length:24*24},(_,i)=>80+slope(i%24,Math.floor(i/24))));
    for(const strength of [0,50,100])assert.equal(flatRegions(data,24,null,strength).length,0);
  }
});
test("同一画布的平坦区统一用裸路面，渐变区保留方向和原选材",()=>{
  const data=rgba(Array.from({length:20*10},(_,i)=>i%20<10?150:40+i%20*3));
  const regs=flatRegions(data,20);
  const source=Array.from({length:200},(_,i)=>[i%2,2,0,i%4]);
  const features=tiles([0,0,[90,210,90,210]],[1,0,[147,147,147,147]]);
  const {plan,area,locked}=paveRegions(source,20,regs,[0,1],features);
  assert.equal(area,100);
  plan.forEach((c,i)=>{
    if(i%20<10)assert.deepEqual([c[0],c[1],c[3],locked[i]],[1,0,0,1]);
    else assert.deepEqual([c[0],c[1],c[3]],[i%2,2,i%4]);
    assert.equal(c[2],shape[connection(plan,20,i)]);
    assert.equal(source[i][1],2);
  });
  assert.equal(paveRegions(source,20,regs,[],features).area,0);
});
test("整铺遵守可用材料，颜色过远时保留原印花，减少接缝不能拆散整铺区",()=>{
  const src=Array.from({length:36},()=>[-1,24,0,2]);
  const regions=flatRegions(rgba(Array(36).fill(160)),6);
  const f=tiles([0,0,[20,20,20,20]],[1,0,[160,160,160,160]],[-1,24,[160,160,160,160]]);
  assert.deepEqual(paveRegions(src,6,regions,[0],f).plan,src);
  const flat=paveRegions(src,6,regions,[0,1],f);
  assert.ok(flat.plan.every(c=>c[0]===1&&c[1]===0));
  const row=[[0,0,0],[1,0,0],[0,0,0]];
  assert.deepEqual(reduceSeams(row,3,{},tiles([0,0,[160,160,160,160]],[1,0,[160,160,160,160]]),null,null,[1,1,1]),row);
});
test("无印花只留下已解锁的飞跃格，不受减少印花滑块影响，不更改材料库",()=>{
  const selected=[0,4,8,23,24,26];
  assert.deepEqual(printPolicy("jump",selected,100),{prints:[0,24,26],penalty:0,jumpAsFloor:true});
  assert.deepEqual(printPolicy("jump",[0,1,2],64).prints,[0]);
  assert.deepEqual(printPolicy("roads",selected,100),{prints:[0],penalty:0});
  assert.deepEqual(printPolicy("all",selected,100),{prints:[0,4,8,23,24,26],penalty:100});
  assert.equal(printPolicy("jump",stamps.map((_,p)=>p),4).prints.length,7);
});
test("无印花模式下五种算法保留飞跃格四向，合色和减少接缝不添加底板或普通印花",()=>{
  const directions=rotationFixture(),policy=printPolicy("jump",[0,1,12,18,24],100);
  const expected=[0,1,2,3].map(t=>[-1,24,0,t]);
  for(const algorithm of Object.keys(algorithms)){
    const result=make(2,2,{paths:[],...policy,algorithm,directions});
    assert.deepEqual(result,expected);
    const merged=colorGroups(result,2,{},null,0,algorithm,directions).apply(100);
    assert.deepEqual(reduceSeams(merged.plan,2,{},null,directions),expected);
  }
});
test("路面与飞跃格同时启用时仍能按斜边选用飞跃格，纯路面排除所有印花",()=>{
  const directions=rotationFixture();
  for(let m=0;m<16;m++)readPattern(rgba(Array(16).fill(128)),0,16,1,directions.tiles,patternIndex(0,0,m,0),[128,128,128]);
  const selected=[0,12,24],initial=Array.from({length:4},()=>[0,0,3,0]);
  for(const mode of ["roads","jump"]){
    const plan=initial.map(c=>c.slice());
    orientPlan(plan,2,directions,{paths:[0],algorithm:"balanced",weight:.85,...printPolicy(mode,selected,100)});
    assert.deepEqual(plan,mode==="roads"?initial:[0,1,2,3].map(t=>[-1,24,0,t]));
  }
});

test("普通路面只在未连接的边各留半缝，飞跃格铺满",()=>{
  const a=[0,2,1,1],b=[0,1,1,2],jump=[-1,24,0,1];
  assert.deepEqual(tileInsets(a,connection([a,b],2,0),14),[7,0,7,7]);
  assert.deepEqual(tileInsets(b,connection([a,b],2,1),14),[7,7,7,0]);
  for(const [cell,mask,gap] of [[a,15,14],[jump,0,14],[null,0,14],[a,0,0]])
    assert.deepEqual(tileInsets(cell,mask,gap),[0,0,0,0]);
});
test("接缝只统计相邻异种路面，忽略外圈、空地、印花方向与飞跃格之间的边",()=>{
  const cells=[[0,2,1,1],[0,1,1,2],[-1,24,0],[-1,25,0],[1,0,0],null];
  assert.equal(seamCount(cells,6),2);
  assert.equal(seamCount(cells,1),2);
  assert.equal(seamCount([null,cells[0],cells[4],null],2),0);
  assert.equal(seamCount([cells[0],cells[4],cells[4],cells[0]],2),4);
});
test("优先消除孤立近色路面，更新连接形态，保留原图和印花方向",()=>{
  const input=[[0,2,0,1],[1,2,0,1],[0,2,0,1],null,[-1,24,0,3]];
  const cal={};
  for(let s=0;s<6;s++){
    cal[colorKey(0,2,s)]="#808080";
    cal[colorKey(1,2,s)]="#818181";
  }
  const output=reduceSeams(input,5,cal);
  assert.deepEqual(output,[[0,2,1,1],[0,2,2,1],[0,2,1,1],null,[-1,24,0,3]]);
  assert.equal(seamCount(output,5),0);
  assert.equal(seamCount(input,5),2);
  assert.deepEqual(input[1],[1,2,0,1]);
  for(let s=0;s<6;s++)cal[colorKey(1,2,s)]="#202020";
  assert.deepEqual(reduceSeams(input,5,cal),input);
});
test("减少接缝不引入新组合，第二轮可处理只减少一条缝的边界",()=>{
  const cal={};
  for(let s=0;s<6;s++)for(const r of [0,1])for(const p of [1,2])cal[colorKey(r,p,s)]="#808080";
  const a=[0,1,0,1],b=[1,2,0,1];
  assert.deepEqual(reduceSeams([a,b],2,cal),[a,b]);
  assert.equal(seamCount(reduceSeams([a,[1,1,0,1]],2,cal),2),0);
});
function rotationFixture(p=24){
  const r=opaque(p)?-1:0;
  const tiles=new Float32Array(patternIndex(r,p,15,3)+patternSize);
  const patterns=[];
  // 同一条两色斜线的四个方向，均色完全一致。
  const index=(x,y,t)=>[x+y-3,y-x,3-x-y,x-y][t];
  for(let t=0;t<4;t++){
    const data=rgba(Array.from({length:16},(_,j)=>128+Math.sign(index(j%4,j>>2,t))*90));
    patterns.push(data);
    for(let m=0;m<16;m++)readPattern(data,0,16,1,tiles,patternIndex(r,p,m,t),[128,128,128]);
  }
  const pixels=rgba([128,128,128,128]),detail=new Uint8ClampedArray(256);
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const q=(y>>2)*2+(x>>2),i=(y%4)*4+x%4;
    detail.set(patterns[q].subarray(i*4,i*4+4),(y*8+x)*4);
  }
  return {tiles,targets:imagePatterns(pixels,detail,2),mode:"detail"};
}
test("four identical means choose four different clockwise rotations and never add paving to jumps",()=>{
  const directions=rotationFixture();
  const result=make(2,2,{paths:[],prints:[0,24],directions});
  assert.deepEqual(result,[0,1,2,3].map(t=>[-1,24,0,t]));
  assert.equal(colorGroups(result,2,{},null,0,"classic",directions).apply(80).count,1);
  assert.equal(colorKey(1,24,3,2),colorKey(-1,24,0));
  assert.notEqual(colorKey(1,8,3,2),colorKey(1,8,3,0));
});
test("directional details can change the chosen print, while angle-only keeps the original materials",()=>{
  const directions=rotationFixture(12),plan=Array.from({length:4},()=>[0,0,3]);
  for(let m=0;m<16;m++)readPattern(rgba(Array(16).fill(128)),0,16,1,directions.tiles,patternIndex(0,0,m,0),[128,128,128]);
  const config={paths:[0],prints:[0,12],algorithm:"balanced",weight:.85,penalty:4};
  orientPlan(plan,2,{...directions,mode:"angle"},config);
  assert.deepEqual(plan,Array.from({length:4},()=>[0,0,3,0]));
  orientPlan(plan,2,directions,config);
  assert.deepEqual(plan,[0,1,2,3].map(t=>[0,12,3,t]));
  const original=plan.map(c=>c.slice());
  original[1]=[0,0,3,0];
  const merged=colorGroups(original,2,{"0,12,3":"#808080","0,0,3":"#808080"},null,0,"classic",directions).apply(50);
  assert.deepEqual(merged.plan,plan);
  directions.targets.fill(0);
  orientPlan(plan,2,directions);
  assert.ok(plan.every(c=>c[3]===0));
});
test("flight prints match photographed scale across all four colors and leave the center circle visible",()=>{
  const {flightShapes,stamps,appearance}=require("../src/engine.js");
  for(const [i,[w,h,coverage]] of [[28,28,.105],[45,26.5,.171],[31.4,31.2,.154]].entries()){
    const points=flightShapes[i].flat();
    for(const [axis,target] of [w,h].entries()){
      const values=points.map(point=>point[axis]);
      assert.ok(Math.abs(Math.max(...values)-Math.min(...values)-target)<.6);
    }
    for(let p=12+4*i;p<16+4*i;p++){
      assert.ok(Math.abs(stamps[p][2]-coverage)<.006);
      assert.equal(appearance(18,p,5,{["18,"+p+",5"]:"#123456"}),"#123456");
    }
  }
  const [left,right]=flightShapes[1];
  assert.ok(Math.min(...right.map(p=>p[0]))-Math.max(...left.map(p=>p[0]))>=4);
  assert.ok(flightShapes[2][0].every(([x,y])=>Math.hypot(x-32,y-31)<19));
});
test("rotations and mirrors preserve complete cells and operate in screen coordinates",()=>{
  function transform(state){
    const [w,h]=state.turn%2?[2,3]:[3,2];
    const [a,b,c,d,e,f]=imageMatrix(state,w,h);
    const rows=Array.from({length:h},()=>[]);
    for(let i=0;i<6;i++){
      const x=i%3+.5,y=Math.floor(i/3)+.5;
      rows[Math.floor(b*x+d*y+f)][Math.floor(a*x+c*y+e)]=i;
    }
    return rows.map(row=>row.join(""));
  }
  const base=initialEdit(),right=rotateEdit(base,1);
  assert.deepEqual(transform({...base,flipX:true}),["210","543"]);
  assert.deepEqual(transform({...base,flipY:true}),["345","012"]);
  assert.deepEqual(transform(right),["30","41","52"]);
  assert.deepEqual(transform(rotateEdit({...base,flipX:true},1)),["52","41","30"]);
  assert.deepEqual(transform({...right,flipX:true}),["03","14","25"]);
  let state=base;
  for(let i=0;i<4;i++)state=rotateEdit(state,1);
  assert.deepEqual(state,base);
  assert.equal(edited({...base,turn:2,flipX:true,flipY:true}),false);
  assert.equal(edited({...base,turn:2}),true);
});
test("inversion and tone controls respect transparency, clamp channels and reset cleanly",()=>{
  const raw=[10,100,255,128,90,25,50,0],data=new Uint8ClampedArray(raw);
  tonePixels(data,{...initialEdit(),invert:true});
  assert.deepEqual([...data],[245,155,0,128,90,25,50,0]);
  tonePixels(data,{...initialEdit(),invert:true});
  assert.deepEqual([...data],raw);
  tonePixels(data,{...initialEdit(),saturation:-100});
  assert.equal(data[0],data[1]);assert.equal(data[1],data[2]);
  tonePixels(data,{...initialEdit(),brightness:100});
  assert.deepEqual([...data],[255,255,255,128,90,25,50,0]);
  const testColor=new Uint8ClampedArray([60,130,190,255]);
  tonePixels(testColor,{...initialEdit(),contrast:100});
  assert.deepEqual([...testColor],[0,135,255,255]);
});
const {roads,stamps,shape,solve,appearance,rgb,colorGroups,opaque,colorKey,connection,measureTile,tileIndex,materialColor,algorithms,featureSize}=require("../src/engine.js");
function make(width,height,overrides={}){
  return solve({width,height,pixels:new Uint8Array(width*height*4).fill(255),paths:[23],prints:[0],cal:{},penalty:0,...overrides});
}
const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255]));
function tiles(...patterns){
  const features=new Float32Array((roads.length+1)*16*stamps.length*featureSize);
  for(const [r,p,values] of patterns)for(let m=0;m<16;m++){
    measureTile(rgba(values),0,8,2,features,tileIndex(r,p,m));
  }
  return features;
}
test("the same mean can hide strong texture, zero strength preserves the old match",()=>{
  const features=tiles([0,0,[0,255,255,0]],[1,0,[120,120,120,120]]);
  const job={paths:[0,1],features,pixels:rgba([128]),cal:{"0,0,0":"#808080","1,0,0":"#787878"}};
  assert.equal(materialColor(0,0,0,{},features),"#808080");
  assert.equal(make(1,1,{...job,quiet:0})[0][0],0);
  assert.equal(make(1,1,{...job,quiet:85})[0][0],1);
  assert.equal(make(1,1,{...job,quiet:85,paths:[0]})[0][0],0);
});
test("a vertical edge chooses the correct orientation of an equally textured tile",()=>{
  const left=[100,156,100,156],right=[156,100,156,100];
  const features=tiles([0,0,left],[1,0,right]);
  const job={paths:[0,1],features,pixels:rgba([128]),quiet:85};
  assert.equal(make(1,1,{...job,detail:rgba(left)})[0][0],0);
  assert.equal(make(1,1,{...job,detail:rgba(right)})[0][0],1);
});
test("direction-specific material samples affect placement and merged colors",()=>{
  const dark=[25,25,25,25],light=[230,230,230,230];
  const features=tiles([0,0,dark],[0,1,dark],[0,2,dark]);
  for(const [p,m] of [[1,2],[2,8]])measureTile(rgba(light),0,8,2,features,tileIndex(0,p,m));
  const plan=make(2,1,{paths:[0],prints:[0,1,2],pixels:rgba([230,230]),features,quiet:85});
  assert.deepEqual(plan,[[0,1,1],[0,2,1]]);
  assert.equal(colorGroups(plan,2,{},features,85).apply(5).count,1);
});
test("full-cover prints use their own texture and keep blank cells empty",()=>{
  const features=tiles([-1,24,[70,70,70,70]],[-1,25,[0,140,0,140]]);
  const plan=make(3,1,{paths:[],prints:[0,25,24],pixels:[70,70,70,255,70,70,70,255,0,0,0,0],features,quiet:85});
  assert.deepEqual(plan,[[-1,24,0],[-1,24,0],null]);
  assert.equal(materialColor(-1,24,0,{},features),"#464646");
});
test("all versions respect zero strength, the classic algorithm ignores texture strength",()=>{
  const features=tiles([0,0,[0,255,255,0]],[1,0,[120,120,120,120]]);
  const job={paths:[0,1],features,pixels:rgba([128]),cal:{"0,0,0":"#808080","1,0,0":"#787878"}};
  const classic=make(1,1,job);
  assert.deepEqual(make(1,1,{...job,quiet:100,algorithm:"classic"}),classic);
  assert.deepEqual(make(1,1,{...job,quiet:85}),make(1,1,{...job,algorithm:"balanced",quiet:85}));
  for(const algorithm of Object.keys(algorithms)){
    assert.deepEqual(make(1,1,{...job,quiet:0,algorithm}),classic);
    assert.deepEqual(make(1,1,{...job,quiet:80,algorithm,pixels:[0,0,0,0]}),[null]);
  }
});
test("the five scoring rules generate distinct reproducible plans for the same palette",()=>{
  const paths=[0,1,2,3,4,5],prints=[0,1,2,24],features=tiles();
  let seed=42;
  const rand=()=>((seed=seed*16807%2147483647)%256);
  for(const r of [...paths,-1])for(const p of prints)if((r===-1)===opaque(p)){
    const color=[rand(),rand(),rand()];
    const tile=Uint8ClampedArray.from(Array.from({length:4},()=>[...color.map(x=>x+(rand()-128)/3),255]).flat());
    for(let m=0;m<16;m++)measureTile(tile,0,8,2,features,tileIndex(r,p,m));
  }
  const pixels=Uint8ClampedArray.from({length:4*16*16},(_,i)=>i%4===3?255:rand());
  const plans=new Set();
  for(const algorithm of Object.keys(algorithms)){
    const job={paths,prints,features,pixels,algorithm,quiet:85};
    const result=make(16,16,job);
    assert.deepEqual(make(16,16,job),result);
    result.forEach(([r,p,s],i)=>{
      assert.ok(prints.includes(p)&&(opaque(p)?r===-1:paths.includes(r)));
      assert.equal(s,shape[connection(result,16,i)]);
    });
    plans.add(JSON.stringify(result));
  }
  assert.equal(plans.size,5);
});
test("702 distinct choices, including six opaque prints",()=>{
  assert.equal(roads.length,29);assert.equal(stamps.length,30);
  for(let i=0;i<29;i++)for(let j=0;j<30;j++)for(let s=0;s<6;s++)assert.match(appearance(i,j,s,{}),/^#[a-f0-9]{6}$/);
  const choices=new Set(roads.flatMap((_,r)=>stamps.map((_,p)=>colorKey(r,p,0))));
  assert.equal(choices.size,702);
});
test("jump tiles ignore every road, connection, and base calibration",()=>{
  assert.deepEqual(stamps.flatMap((_,p)=>opaque(p)?[p]:[]),[24,25,26,27,28,29]);
  for(let p=24;p<=29;p++){
    const cal={ [colorKey(12,p,3)]:"#ff00f0","22,0,2":"#ff0000" };
    for(let r=0;r<29;r++)for(let s=0;s<6;s++){
      assert.equal(appearance(r,p,s,{}),"#"+stamps[p][1]);
      assert.equal(appearance(r,p,s,cal),"#ff00f0");
    }
    for(const paths of [[],[0],[23],[1,12,24]]){
      const plan=make(2,1,{paths,prints:[0,p],cal,pixels:[255,0,240,255,255,0,240,255]});
      assert.deepEqual(plan,[[-1,p,0],[-1,p,0]]);
      assert.deepEqual(colorGroups(plan,2,cal).apply(70).plan,plan);
    }
  }
  assert.notEqual(appearance(0,12,0,{}),appearance(23,12,0,{}));
});
test("bare jump tiles interrupt paving and have no connecting edges",()=>{
  const pixels=["#ffffff","#ff00ff","#ffffff"].flatMap(c=>[...rgb(c),255]);
  const plan=make(3,1,{pixels,prints:[0,24],cal:{"23,0,0":"#ffffff","0,24,0":"#ff00ff"}});
  assert.deepEqual(plan,[[23,0,0],[-1,24,0],[23,0,0]]);
  assert.deepEqual(plan.map((_,i)=>connection(plan,3,i)),[0,0,0]);
});
test("single, end, straight, corner, T and interior",()=>{
  assert.equal(make(1,1)[0][2],0);
  assert.deepEqual(make(3,1).map(x=>x[2]),[1,2,1]);
  assert.deepEqual(make(1,3).map(x=>x[2]),[1,2,1]);
  assert.deepEqual(make(3,3).map(x=>x[2]),[3,4,3,4,5,4,3,4,3]);
  assert.notEqual(appearance(23,0,0,{}),appearance(23,0,5,{}));
});
test("transparent hole breaks continuity",()=>{
  const pixels=new Uint8Array(12).fill(255);pixels[7]=127;
  assert.deepEqual(make(3,1,{pixels}),[[23,0,0],null,[23,0,0]]);
});
test("merge respects measured colors, blank cells, row boundaries and reset",()=>{
  const plan=[[0,0,0],[1,2,0],null,[1,2,0],[0,0,0],[2,0,0]];
  const cal={"0,0,0":"#feeedd","1,2,0":"#ffeedd","2,0,0":"#101020"};
  const groups=colorGroups(plan,3,cal);
  const merged=groups.apply(50);
  assert.equal(merged.count,2);
  assert.equal(merged.plan[2],null);
  assert.deepEqual(merged.plan.map(x=>x?.[2]),[3,3,undefined,3,3,0]);
  assert.deepEqual(merged.plan[5],[2,0,0]);
  assert.equal(groups.apply(0).plan,plan);
  assert.deepEqual(groups.apply(50),merged);
  assert.deepEqual(colorGroups([null],1,{}).apply(100),{count:0,plan:[null]});
});
test("one print per merged group, only original combinations, monotonically fewer groups",()=>{
  const plan=roads.flatMap((_,r)=>stamps.map((_,p)=>opaque(p)?[-1,p,0]:[r,p,5]));
  const groups=colorGroups(plan,stamps.length,{});
  let previous=plan.length;
  for(let v=0;v<=100;v++){
    const {count,plan:result}=groups.apply(v);
    assert.ok(count<=previous&&count>0);
    assert.equal(new Set(result.map(([r,p])=>r+","+p)).size,count);
    previous=count;
  }
  assert.ok(previous<10);
});
test("a gradient does not bridge unrelated colors and joining roads keeps the majority print",()=>{
  const plan=[[0,1,0],[1,0,0],[0,1,0],[2,0,0]];
  const groups=colorGroups(plan,4,{"0,1,0":"#808080","1,0,0":"#909090","2,0,0":"#a5a5a5"});
  const result=groups.apply(43);
  assert.equal(result.count,2);
  assert.deepEqual(result.plan,[[0,1,1],[0,1,2],[0,1,1],[2,0,0]]);
});
test("measured print wins, does not split the underlying road",()=>{
  const pixels=['#ff00ff','#ffffff','#ff00ff'].flatMap(c=>[...rgb(c),255]);
  const cal={"23,1,1":"#ff00ff","23,0,2":"#ffffff"};
  assert.deepEqual(make(3,1,{cal,pixels,prints:[0,1]}),[[23,1,1],[23,0,2],[23,1,1]]);
  assert.equal(make(3,1,{cal,pixels})[0][1],0);
  assert.notEqual(appearance(23,1,0,cal),cal["23,1,1"]);
});
test("re-evaluates a connected road when the target matches only the isolated color",()=>{
  const cal={"0,0,0":"#000000","0,0,1":"#ffffff","1,0,0":"#222222","1,0,1":"#222222"};
  const pixels=[0,0,0,255,0,0,0,255];
  const plan=make(2,1,{paths:[0,1],pixels,cal});
  assert.notEqual(plan[0][0],plan[1][0]);
  assert.equal(plan[0][2]+plan[1][2],0);
});
test("128 × 128 validates final neighbors after replacements",()=>{
  const w=128,pixels=Uint8Array.from({length:4*w*w},(_,i)=>i%4===3?255:Math.floor(Math.sin(i*17)*126)+128);
  const plan=make(w,w,{pixels,paths:roads.map((_,i)=>i),prints:stamps.map((_,i)=>i)});
  plan.forEach(([r,p,s],i)=>{
    if(opaque(p)){assert.equal(r,-1);assert.equal(s,0);return}
    const mask=[i-w,i%w===w-1?-1:i+1,i+w,i%w?i-1:-1].reduce((m,k,d)=>m+(plan[k]?.[0]===r?1<<d:0),0);
    assert.equal(s,shape[mask]);assert.ok(roads[r]&&stamps[p])
  });
});
