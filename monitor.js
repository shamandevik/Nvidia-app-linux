const {spawn}=require('node:child_process')
const path=require('node:path')
const {createInterface}=require('node:readline')
let current, pending
function stopMonitor(){
  if(current){current.stdin.end();current=null}
}
function readMetrics(){
  if(pending)return pending
  if(!current){
    current=spawn(path.join(__dirname,'runtime/monitor'),[],{stdio:['pipe','pipe','ignore']})
    const proc=current
    proc.lines=createInterface({input:proc.stdout})
    proc.stdin.on('error',()=>{})
    proc.on('error',()=>{if(current===proc)current=null})
    proc.on('close',()=>{if(current===proc)current=null})
  }
  const proc=current
  pending=new Promise((resolve,reject)=>{
    const done=line=>{
      clearTimeout(timer)
      proc.removeListener('close',done)
      proc.lines.removeListener('line',done)
      try{
        const data=JSON.parse(line)
        if(!Object.keys(data).length)throw Error('NVML')
        resolve(data)
      }catch(e){if(current===proc)stopMonitor();reject(e)}
    }
    const timer=setTimeout(()=>{proc.kill();done()},4500)
    proc.once('close',done)
    proc.lines.once('line',done)
    proc.stdin.write('read\n')
  }).finally(()=>{pending=null})
  return pending
}
module.exports={readMetrics,stopMonitor}
