"use strict";
// 项目只保存输入和选材参数。校色、实拍和预览缓存归本机所有。
const projectLimit = 96 * 1024 * 1024;
function readProject(text, catalog) {
  function check(ok) { if (!ok) throw new Error("项目数据不完整或版本不兼容"); }
  const data = JSON.parse(text);
  check(data?.format === "PetitPixel" && data.version === 1);
  check(typeof data.name === "string" && data.name.length <= 512);
  check(typeof data.image === "string" && data.image.startsWith("data:image/png;base64,iVBORw0KGgo"));
  const {settings:s, edit:e, paths, prints} = data;
  const within = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  const validIds = (a,n) => Array.isArray(a) && a.length <= n &&
    a.every((v,i) => within(v,0,n-1) && (!i || a[i-1] < v));
  check(validIds(paths,catalog.roads.length) && validIds(prints,catalog.stamps.length) && prints[0]===0);
  check(["all","jump","roads"].includes(s.inkMode));
  check(paths.length || (s.inkMode!=="roads" && prints.some(p=>catalog.stamps[p][2]===1)));
  check(Object.hasOwn(catalog.algorithms,s.algorithm) && typeof s.algorithm==="string");
  check(["angle","balanced","detail"].includes(s.angleMode));
  for (const id of ["cols","rows"]) check(within(s[id],1,128));
  for (const id of ["autoTurn","flatFill","lessSeams","snow","grid"]) check(typeof s[id]==="boolean");
  check(within(s.fit,0,2) && within(s.quiet,1,100) && within(s.penalty,0,10));
  check(within(s.gap,0,24) && s.gap%2===0 && within(s.merge,0,100));
  check(within(s.flatStrength,0,100) && s.flatStrength%5===0);
  for (const id of ["flipX","flipY","invert"]) check(typeof e[id]==="boolean");
  for (const id of ["brightness","contrast","saturation"]) check(within(e[id],-100,100));
  check(within(e.turn,0,3) && within(e.hue,-45,45));
  return data;
}
if (typeof module !== "undefined") module.exports={readProject};
