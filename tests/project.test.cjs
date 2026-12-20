const {test}=require("node:test");
const assert=require("node:assert/strict");
const catalog=require("../src/engine.js");
const {initialEdit}=require("../src/editing.js");
const {readProject}=require("../src/project.js");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
function fixture(){
  return {format:"PetitPixel",version:1,name:"测试.png",
    image:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4////fwAJ+wP9KobjigAAAABJRU5ErkJggg==",
    paths:[1,7,16],prints:[0,24],edit:initialEdit(),settings:{
      algorithm:"balanced",quiet:85,inkMode:"jump",angleMode:"balanced",fit:0,gap:14,snow:true,grid:false,
      cols:52,rows:52,merge:35,flatStrength:50,penalty:2,autoTurn:true,flatFill:true,lessSeams:true}};
}
const open=p=>readProject(JSON.stringify(p),catalog);
test("项目保留调色、材料和地表设置，也支持仅飞跃格",()=>{
  const data=fixture();
  data.edit.hue=21;data.edit.flipY=true;
  assert.deepEqual(open(data),data);
  data.paths=[];
  assert.deepEqual(open(data),data);
  data.settings.inkMode="roads";
  assert.throws(()=>open(data));
});
test("无效材料、脚本地址、未知项目版本和越界参数均在应用前拒绝",()=>{
  for(const patch of [{paths:[29]},{paths:[1,1]},{prints:[-1]},{prints:[0,30]},{paths:[],prints:[0]},
    {image:"https://example.com/photo.png"},{image:"data:image/svg+xml,abc"},{version:2},{name:null}]){
    assert.throws(()=>open({...fixture(),...patch}));
  }
  for(const patch of [{algorithm:"__proto__"},{angleMode:"x"},{cols:129},{rows:0},{gap:7},{merge:-1},{inkMode:"x"},{grid:1}]){
    const data=fixture();Object.assign(data.settings,patch);assert.throws(()=>open(data));
  }
});
test("同一份入口清单可以在独立窗口和离线文件中加载，所有脚本可解析",()=>{
  const dir=path.join(__dirname,"..","src"),html=fs.readFileSync(path.join(dir,"index.html"),"utf8");
  const ids=Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  const scripts=Array.from(html.matchAll(/<script src="([a-z-]+\.js)"><\/script>/g),m=>m[1]);
  assert.equal(scripts.at(-1),"workspace.js");
  assert.deepEqual([...scripts].sort(),fs.readdirSync(dir).filter(f=>f.endsWith(".js")).sort());
  new vm.Script(scripts.map(s=>fs.readFileSync(path.join(dir,s),"utf8")).join("\n"));
});
