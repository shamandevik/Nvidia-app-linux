const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {randomUUID}=require('node:crypto')
function argsFor(cfg,wayland,folder,file,socket){
  const {width=0,height=0,codec='h264',kbps=0,timing='vfr'}=cfg
  if(![cfg.fps,width,height,kbps].every(Number.isInteger)||cfg.fps<1||cfg.fps>1000||
     !(width===0&&height===0||width>=320&&height>=180&&width<=7680&&height<=4320&&!(width%2||height%2))||
     !['h264','hevc','av1'].includes(codec)||!['cfr','vfr'].includes(timing)||
     !(kbps===0||kbps>=500&&kbps<=500000)||!['medium','high','very_high','ultra'].includes(cfg.quality)||
     !['gpu','cpu'].includes(cfg.encoder)||![0,15,30,60,120].includes(cfg.replay)||
     typeof cfg.sound!=='boolean'||typeof cfg.mic!=='boolean')throw Error('Invalid capture settings')
  if((width>4096||height>4096)&&codec==='h264')throw Error('8K · HEVC / AV1')
  if(cfg.encoder==='cpu'&&codec!=='h264')throw Error('CPU · H.264')
  const args=['-w',wayland?'portal':'screen','-f',String(cfg.fps),'-c','mp4','-k',codec,'-fm',timing,
    '-q',kbps?String(kbps):cfg.quality,'-encoder',cfg.encoder,'-fallback-cpu-encoding',codec==='h264'?'yes':'no','-ipc',socket]
  if(width)args.push('-s',width+'x'+height)
  if(kbps)args.push('-bm','cbr')
  const audio=[cfg.sound?'default_output':'',cfg.mic?'default_input':''].filter(Boolean)
  if(audio.length)args.push('-a',audio.join('|'))
  if(cfg.replay)args.push('-r',String(cfg.replay),'-replay-storage',kbps*cfg.replay>4000000||width>3840||cfg.fps>120?'disk':'ram')
  return [...args,'-o',cfg.replay?folder:file]
}
class Capture{
  constructor(folder,notify){
    this.folder=folder
    this.notify=notify
    this.state={phase:'idle'}
  }
  clips(){
    if(!fs.existsSync(this.folder))return []
    return fs.readdirSync(this.folder,{withFileTypes:true}).filter(f=>f.isFile()&&f.name.endsWith('.mp4'))
      .map(f=>{
        try{
          const file=path.join(this.folder,f.name)
          if(file===this.active)return
          const st=fs.statSync(file)
          if(st.size)return {name:f.name,size:st.size,time:st.mtimeMs}
        }catch{}
      }).filter(Boolean).sort((a,b)=>b.time-a.time).slice(0,40)
  }
  status(){return {...this.state,folder:this.folder,clips:this.clips()}}
  report(extra){
    this.state={...this.state,...extra}
    this.notify(this.status())
  }
  start(cfg){
    if(this.child)throw Error('Запись уже идёт')
    const file=path.join(this.folder,'NVIDIA '+new Date().toISOString().replaceAll(':','-')+'.mp4')
    const socket=path.join(process.env.XDG_RUNTIME_DIR||os.tmpdir(),'nv-'+randomUUID()+'.sock')
    const args=argsFor(cfg,!!process.env.WAYLAND_DISPLAY,this.folder,file,socket)
    fs.mkdirSync(this.folder,{recursive:true})
    const child=this.child=spawn('gpu-screen-recorder',args,{stdio:['ignore','ignore','pipe']})
    this.active=cfg.replay?null:file
    let errors='',ready=!process.env.WAYLAND_DISPLAY
    child.stderr.on('data',data=>{errors=(errors+data).slice(-2000)
      if(/pipewire negotiation finished|update fps:|new state: "streaming"/.test(errors))ready=true})
    child.on('error',e=>{errors=e.message})
    this.state={phase:'waiting',cfg}
    this.report({})
    const poll=setInterval(()=>{
      if(this.state.phase!=='waiting')return
      try{
        if(ready&&fs.statSync(socket).isSocket()){
          clearInterval(poll)
          this.report({phase:'active',start:Date.now(),pause:0})
        }
      }catch{}
    },300)
    child.on('close',(code,signal)=>{
      clearInterval(poll)
      const success=cfg.replay?this.state.phase==='stopping':this.active&&fs.existsSync(file)&&fs.statSync(file).size>0
      this.child=null;this.active=null
      this.state={phase:'idle'}
      const cancelled=signal==='SIGINT'&&!success
      const err=errors.split('\n').filter(l=>/error|fail|denied|cancel/i.test(l)).slice(-2).join(' ')
      this.report({saved:!!success&&!cfg.replay&&code===0,error:cancelled?'':code||!success?(err||errors.trim()||'Запись остановлена').slice(-400):''})
    })
  }
  control(action){
    if(!this.child)return
    if(action==='stop'){
      const child=this.child
      const waiting=this.state.phase==='waiting'
      this.report({phase:'stopping'})
      child.kill('SIGINT')
      if(waiting)setTimeout(()=>{if(child===this.child)child.kill('SIGKILL')},2500).unref()
      return
    }
    const s=this.state
    if(!['active','paused'].includes(s.phase))return
    if(action==='clip'&&s.cfg.replay){
      this.child.kill('SIGUSR1')
      setTimeout(()=>this.report({}),1500)
    }else if(action==='pause'&&!s.cfg.replay){
      if(!this.child.kill('SIGUSR2'))return
      const now=Date.now()
      this.report(s.phase==='paused'?{phase:'active',start:s.start+(now-s.pause),pause:0}:{phase:'paused',pause:now})
    }
  }
}
module.exports={Capture,argsFor}
