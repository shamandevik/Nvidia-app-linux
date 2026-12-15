const {app,BrowserWindow,ipcMain,clipboard,shell,screen,dialog,globalShortcut}=require('electron')
const {spawn,execFile}=require('node:child_process')
const path=require('node:path')
const {createInterface}=require('node:readline')
const {pathToFileURL}=require('node:url')
const {Capture}=require('./capture')
const monitor=require('./monitor')
let side,quitting=false,changing=false
function quit(){quitting=true;win.close()}
async function exclusive(fn){
  if(changing)throw Error('Дождитесь завершения операции')
  changing=true
  try{return await fn()}finally{changing=false}
}
async function confirmAction(message,detail){
  const answer=await dialog.showMessageBox(win,{type:'warning',message,detail,buttons:['Cancel / Отмена','OK'],defaultId:0,cancelId:0,noLink:true})
  return answer.response===1
}
function clearRecordingKeys(){
  for(const key of ['Alt+F9','Alt+F10'])if(globalShortcut.isRegistered(key))globalShortcut.unregister(key)
}

const fs=require('node:fs')
let capture,closing=false,updating=false,plan=null,hotkeys=false
const picked=new Set(),games=new Map()
function send(channel,msg){if(win&&!win.isDestroyed())win.webContents.send(channel,msg)}
function install(){
  if(!plan?.length||updating)throw Error('Сначала проверьте обновления')
  const approved=plan
  plan=null
  updating=true
  return new Promise((resolve,reject)=>{
    const source=fs.readFileSync(path.join(__dirname,'drivers.py'),'utf8')
    const child=spawn('/usr/bin/pkexec',['--disable-internal-agent','/usr/bin/python3','-I','-S','-',JSON.stringify(approved)],{stdio:['pipe','pipe','pipe']})
    child.stdin.on('error',()=>{})
    child.stdin.end(source)
    let message=''
    for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{message=(message+chunk).slice(-3000)})
    child.on('error',reject)
    child.on('close',code=>{
      if(code===0)resolve(message.trim())
      else reject(Error(code===126?'Установка отменена':message.trim()||'Установка не выполнена'))
    })
  }).finally(()=>{updating=false})
}
async function pick(kind){
  if(!['file','folder','prefix','runner'].includes(kind))throw Error('Invalid file picker')
  const result=await dialog.showOpenDialog(win,{properties:[['folder','prefix'].includes(kind)?'openDirectory':'openFile','showHiddenFiles']})
  if(result.canceled)return null
  const file=result.filePaths[0]
  const list=kind==='folder'?await call('scan',file):[file]
  for(const name of list)picked.add(name)
  return list
}
function launchGame(id,installer=false){
  const g=games.get(id)
  if(!g)throw Error('Игра не найдена')
  if(g.source==='steam')return shell.openExternal('steam://rungameid/'+id)
  if(g.source==='epic')return external('EpicGamesLauncher',[installer?g.uri.replace('action=launch','action=installer'):g.uri])
  const child=spawn('/usr/bin/python3',[backend,'local',id],{detached:true,stdio:['ignore','ignore','pipe']})
  let error=''
  child.stderr.on('data',chunk=>{error=(error+chunk).slice(-600)})
  child.on('error',e=>send('notice',e.message))
  child.on('close',code=>{if(code)send('notice',error.trim()||'Ошибка запуска')})
  child.unref()
}
function shortcuts(on){
  clearRecordingKeys()
  hotkeys=false
  if(on){
    try{
      hotkeys=globalShortcut.register('Alt+F9',()=>send('shortcut','record')) &&
        globalShortcut.register('Alt+F10',()=>send('shortcut','clip'))
    }catch{}
    if(!hotkeys)clearRecordingKeys()
  }
  return hotkeys
}
const backend=path.join(__dirname,'gpu.py')
const page=pathToFileURL(path.join(__dirname,'index.html')).href
let win,guard
function call(op,data){
  return new Promise((resolve,reject)=>{
    execFile('python3',[backend,op,JSON.stringify(data??null)],{timeout:({updates:160000,adjust:130000,engineInstall:1500000,engineApply:240000,engineRemove:240000,snapshot:45000})[op]||22000,maxBuffer:4*1024*1024},(err,out)=>{
      try{
        if(err)throw err
        const msg=JSON.parse(out)
        if(msg.error)throw Error(msg.error)
        resolve(msg.result)
      }catch(e){reject(e)}
    })
  })
}
function preview(data){
  return new Promise((resolve,reject)=>{
    if(guard)return reject(Error('Сначала подтвердите настройки экрана'))
    const child=guard=spawn('python3',[backend,'display',JSON.stringify(data)],{detached:true,stdio:['pipe','pipe','inherit']})
    let started=false,done=false
    function finish(msg){
      if(done)return
      done=true
      guard=null
      if(!started)reject(Error(msg.error||'Ошибка KScreen'))
      else if(win&&!win.isDestroyed()){
        win.webContents.send('display-end',msg)
        fit()
      }
    }
    child.stdin.on('error',()=>{})
    child.on('error',e=>finish({error:e.message}))
    child.on('close',()=>finish({error:'Связь с KScreen прервалась. Проверьте экран.'}))
    createInterface({input:child.stdout}).on('line',line=>{
      try{
        const msg=JSON.parse(line)
        if(msg.preview){started=true; fit(); resolve(true)}
        else finish(msg)
      }catch(e){finish({error:e.message})}
    })
  })
}
function fit(){
  if(!win||win.isDestroyed())return
  const {width,height}=screen.getDisplayMatching(win.getBounds()).workAreaSize
  win.setMinimumSize(Math.min(780,width),Math.min(510,height))
  if(!win.isMaximized()&&(win.getSize()[0]>width||win.getSize()[1]>height))win.maximize()
}
function external(cmd,args){
  return new Promise((res,rej)=>{
    const child=spawn(cmd,args,{detached:true,stdio:'ignore'})
    child.once('error',rej)
    child.once('spawn',()=>{child.unref();res(true)})
  })
}
ipcMain.handle('control',async(e,op,data)=>{
  if(e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==page)throw Error('Доступ запрещён')
  switch(op){
    case 'snapshot':{
      const info=await call(op)
      games.clear()
      for(const game of info.games){
        games.set(game.id,game)
        if(game.source!=='steam')continue
        if(game.cover)game.cover=pathToFileURL(game.cover).href
        game.command="'"+backend.replaceAll("'","'\\''")+"' launch "+game.id+" %command%"
      }
      return info
    }
    case 'stopMonitor':return monitor.stopMonitor()
    case 'metrics':return monitor.readMetrics().catch(()=>call('metrics'))
    case 'sidePanel':return side.toggle()
    case 'preferences':return side.configure(data)
    case 'exit':return quit()
    case 'adjust':return exclusive(async()=>{
      if(data.key==='clock'&&Number(data.value)>0&&!await confirmAction('GPU +'+Number(data.value)+' MHz',
         'Разгон может вызвать перегрев или сбой. Сохраните работу. Для сброса выберите 0 MHz.\nOverclocking can cause overheating or crashes. Save your work. Select 0 MHz to reset.'))return null
      return call(op,data)
    })
    case 'engineInstall':return exclusive(async()=>{
      if(!await confirmAction('OptiScaler 0.9.5 · Intel XeSS · NVIDIA DLSS',
        'GitHub · ~360 MB / 567 MiB · 7zip\nУстановить в каталог пользователя? Игры не изменятся.\nInstall locally? Game files will stay unchanged.'))return false
      return call(op)
    })
    case 'engineApply':return exclusive(async()=>{
      const g=games.get(data.id)
      if(!g||g.id==='730'||g.source==='epic'||g.kind==='native')throw Error('Windows x64 only')
      let exe=g.path
      if(g.source==='steam'){
        const pick=await dialog.showOpenDialog(win,{title:'Windows x64 · EXE',defaultPath:g.folder,properties:['openFile'],filters:[{name:'Windows',extensions:['exe']}]})
        if(pick.canceled)return null
        exe=pick.filePaths[0]
      }
      if(!await confirmAction('OptiScaler · '+g.name,'Закройте игру. Только для одиночных игр без античита. Добавить файлы рядом с EXE?\nClose the game. Offline single-player only, no anti-cheat. Add files next to this EXE?\n'+exe))return null
      return call(op,{id:g.id,exe,mode:data.mode,fg:data.fg})
    })
    case 'engineRemove':return exclusive(async()=>await confirmAction('OptiScaler','Закройте игру. Убрать добавленные файлы?\nClose the game. Remove managed files?')?call(op,data):null)
    case 'screens':case 'prime':return call(op)
    case 'updates':{
      plan=null
      const result=await call('updates')
      plan=result
      return result
    }
    case 'install':return install()
    case 'pick':return pick(data)
    case 'editGame':{
      const old=games.get(data.id)
      if(!data.remove){
        for(const key of ['path','prefix','runner']){
          if(data[key]&&data[key]!==old?.[key]&&!picked.has(data[key])&&
             !(key==='runner'&&(await call('runners')).some(r=>r.path===data[key])))throw Error('Выберите файл в диалоге')
        }
      }
      return call('editGame',data)
    }
    case 'capture':return capture.status()
    case 'record':return capture.start(data)
    case 'stop':case 'pause':case 'clip':return capture.control(op)
    case 'shortcuts':{const ok=shortcuts(data===true);side.state();return ok}
    case 'videos':fs.mkdirSync(capture.folder,{recursive:true});return shell.openPath(capture.folder)
    case 'video':if(capture.clips().some(f=>f.name===data))return shell.openPath(path.join(capture.folder,data));break
    case 'play':return launchGame(data)
    case 'epicInstall':return launchGame(data,true)
    case 'editModes':case 'addMode':case 'removeMode':case 'power':case 'systemPower':case 'profile':case 'gl':return call(op,data)
    case 'preview':return preview(data)
    case 'keep':case 'undo':if(guard)guard.stdin.end(op+'\n');return
    case 'nvsettings':return external('nvidia-settings',[])
    case 'kde':return external('kcmshell6',['kcm_kscreen'])
    case 'copy':if(typeof data==='string'&&data.length<8000)clipboard.writeText(data);return
    case 'min':return win.minimize()
    case 'max':return win.isMaximized()?win.unmaximize():win.maximize()
    case 'close':return win.close()
    case 'readme':return shell.openPath(path.join(__dirname,data==='en'?'README.md':'README.ru.md'))
    case 'documentation':return shell.openExternal('https://github.com/CachyOS/proton-cachyos/blob/cachyos_main/README.md')
    case 'drivers':return shell.openExternal('https://www.nvidia.com/en-us/drivers/unix/')
  }
  throw Error('Действие недоступно')
})
app.commandLine.appendSwitch('enable-features','GlobalShortcutsPortal')
app.setName('NVIDIA App Linux')
app.setDesktopName('nv-linux.desktop')
if(!app.requestSingleInstanceLock())app.quit()
else{
  app.on('second-instance',()=>{if(win){win.restore();win.show();win.focus()}})
  app.whenReady().then(()=>{
    const {width,height}=screen.getPrimaryDisplay().workAreaSize
    win=new BrowserWindow({width:Math.min(1440,width),height:Math.min(890,height),frame:false,show:false,
      title:'NVIDIA App Linux',icon:path.join(__dirname,'assets/icon.png'),backgroundColor:'#191919',
      webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
    capture=new Capture(path.join(app.getPath('videos'),'NVIDIA App Linux'),state=>{
      send('capture',state);side?.state(state.error)
      if(closing&&state.phase==='idle')win.close()
    })
    side=require('./sidebar')(win,capture,send,quit)
    win.on('hide',monitor.stopMonitor)
    win.on('minimize',monitor.stopMonitor)
    app.on('before-quit',()=>{quitting=true})
    win.on('closed',()=>{monitor.stopMonitor();side.dispose()})
    fit()
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    win.webContents.on('will-navigate',e=>e.preventDefault())
    win.webContents.session.setPermissionRequestHandler((wc,p,cb)=>cb(false))
    win.webContents.on('render-process-gone',()=>{guard?.stdin.end('undo\n');app.quit()})
    win.on('close',e=>{
      guard?.stdin.end('undo\n')
      if(side.background()&&!quitting){e.preventDefault();win.hide();return}
      if(updating||changing){e.preventDefault();send('notice','Дождитесь окончания установки');return}
      if(capture.child){
        e.preventDefault()
        if(!closing){closing=true;capture.control('stop')}
      }else globalShortcut.unregisterAll()
    })
    win.once('ready-to-show',()=>{
      if(width<=1440||height<800)win.maximize()
      win.show()
    })
    win.loadFile(path.join(__dirname,'index.html'))
  })
  app.on('window-all-closed',()=>app.quit())
}
