function createRoom(names,mode,code,options){
  return {mode,code:code||"",names,wins:names.map(()=>0),
  cfg:{lv:options.lv,dir:options.dir,sec:45,art:false}};
}
export { createRoom };
