const {argsFor}=require('./capture')
const assert=require('node:assert/strict')
const defaults={fps:60,quality:'high',encoder:'gpu',sound:true,mic:false,replay:0}
const make=c=>argsFor({...defaults,...c},true,'folder','file','socket')
const value=(args,opt)=>args[args.indexOf(opt)+1]
assert.equal(value(make({}),'-w'),'portal')
assert.equal(value(make({}),'-k'),'h264')
assert.ok(!make({}).includes('-s'))
const max=make({fps:1000,width:7680,height:4320,codec:'hevc',kbps:250000,timing:'cfr',replay:120})
for(const [key,v] of Object.entries({'-s':'7680x4320','-f':'1000','-k':'hevc','-q':'250000','-bm':'cbr','-fm':'cfr','-replay-storage':'disk','-o':'folder'}))assert.equal(value(max,key),v)
for(const cfg of [{fps:0},{fps:1001},{fps:1.2},{codec:'mpeg'},{kbps:1},{width:1,height:8},{width:7680,height:4320},{encoder:'cpu',codec:'av1'},{width:9952,height:4320}])assert.throws(()=>make(cfg))
console.log('Capture options OK')
