const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {randomUUID}=require('node:crypto')
function argsFor(cfg,wayland,folder,file,socket){
  if(![30,60,90,120].includes(cfg.fps)||!['medium','high','very_high','ultra'].includes(cfg.quality)||
     !['gpu','cpu'].includes(cfg.encoder)||![0,15,30,60,120].includes(cfg.replay)||
     typeof cfg.sound!=='boolean'||typeof cfg.mic!=='boolean')throw Error('Invalid capture settings')
  const args=['-w',wayland?'portal':'screen','-f',String(cfg.fps),'-c','mp4','-k','h264',
    '-q',cfg.quality,'-encoder',cfg.encoder,'-fallback-cpu-encoding','yes','-ipc',socket]
  const audio=[cfg.sound?'default_output':'',cfg.mic?'default_input':''].filter(Boolean)
  if(audio.length)args.push('-a',audio.join('|'))
  if(cfg.replay)args.push('-r',String(cfg.replay),'-replay-storage','ram')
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
