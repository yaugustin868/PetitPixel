const fs=require("node:fs"),path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,"..","src",name),"utf8");
const html=read("index.html")
  .replace('<link rel="stylesheet" href="style.css">',()=>"<style>\n"+read("style.css")+"\n</style>")
  .replace(/<script src="([a-z-]+)\.js"><\/script>/g,(_,name)=>"<script>\n"+read(name+".js")+"\n</script>");
const out=path.join(__dirname,"..","dist");
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,"谷地绘铺.html"),html);
