"use strict";
function example(){
  const c=create(40,32),g=c.getContext("2d");
  function rect(x,y,w,h,color){g.fillStyle="#"+color;g.fillRect(x,y,w,h)}
  const deep="305564",green="48b199",shadow="31848a",cream="fff1c7",gold="ffbf58",red="ee6752";
  rect(0,0,40,32,"7bd6dc");
  for(let i=0;i<8;i++){const pad=[2,1,0,0,0,0,1,2][i];rect(26+pad,3+i,8-pad*2,1,"ffda6b")}
  for(const [x,y] of [[3,5],[15,3],[32,8],[20,10]]){
    rect(x,y,7,1,cream);rect(x+2,y-1,4,1,cream);rect(x+3,y-2,2,1,cream)
  }
  for(let x=0;x<40;x++){
    const y=Math.round(9+Math.abs(x-6)*.7)%100;
    const a=Math.min(y,7+Math.abs(x-19),10+Math.abs(x-38));
    rect(x,a,1,21-a,"7599ad");if(a<10)rect(x,a,1,1,"e7f5e4");
    const b=Math.min(10+Math.abs(x-1),12+Math.abs(x-26),13+Math.abs(x-14),11+Math.abs(x-37));
    rect(x,b,1,22-b,shadow);
  }
  rect(0,20,40,12,"55c1bf");
  for(let i=0;i<35;i++)rect((i*23)%39,21+(i*7)%11,1+i%4,1,i%3?"a3e3cf":"3da8b4");
  for(let i=0;i<6;i++)rect(27+i%3,21+i*2,6-i%4,1,i%2?cream:gold);
  rect(0,20,23,4,deep);rect(0,19,22,4,green);rect(0,22,25,1,"c6d87a");
  function pine(x,y,h){
    rect(x,y-h,1,h+1,deep);
    for(let i=0;i<h-1;i++){
      const w=Math.floor((i+1)/3);
      rect(x-w,y-h+i,2*w+1,1,deep);rect(x-w,y-h+i,w,1,shadow);
    }
  }
  pine(2,20,13);pine(6,20,9);pine(21,20,7);
  rect(8,15,11,6,deep);rect(9,15,8,5,cream);rect(17,16,2,4,"ce7952");
  rect(15,10,2,4,deep);rect(15,9,3,1,red);
  for(let j=0;j<7;j++){
    rect(12-j,9+j,2+2*j,1,deep);rect(12-j,9+j,1+2*j,1,red);
    rect(12-j,9+j,1,1,"ffab67")
  }
  rect(12,17,2,4,deep);rect(10,17,1,2,gold);rect(15,17,1,2,gold);rect(12,13,2,2,cream);
  rect(12,21,3,1,"e0be80");rect(13,22,4,1,cream);
  for(let x=0;x<40;x++){
    const y=Math.min(24+Math.floor(x*.44),23+Math.floor((40-x)*.47));
    rect(x,y,1,10,deep);rect(x,y,1,2,green);
    if(x%3===1)rect(x,y+1,1,1,x%2?gold:"ff8c9b")
  }
  pine(38,27,12);pine(34,27,8);
  return c
}
