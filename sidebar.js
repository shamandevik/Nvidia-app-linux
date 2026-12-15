const {app,BrowserWindow,WebContentsView,ipcMain,Menu,Tray,globalShortcut,screen,session}=require('electron')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
function sidebar(win,capture,send,exit){
  let panel,view,tray,privateSession,enabled=false,locale='ru',defaults={}
  const file=path.join(__dirname,'panel.html')
  const key='Control+Shift+Tab'
  const text=(ru,en)=>locale==='ru'||locale==='uk'?ru:en
  function restore(page){
    if(win.isMinimized())win.restore()
    win.show();win.focus()
    if(page)send('navigate',page)
  }
  function destroyBrowser(){
    if(!view)return
    if(panel&&!panel.isDestroyed())panel.contentView.removeChildView(view)
    view.webContents.close({waitForBeforeUnload:false})
    view=null
    privateSession.clearStorageData().catch(()=>{})
  }
  function resize(){
    if(!view||!panel)return
    const [width,height]=panel.getContentSize()
    view.setBounds({x:0,y:110,width,height:Math.max(1,height-110)})
  }
  function allowed(url){
    try{const u=new URL(url);return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password}catch{return false}
  }
  function browse(address){
    if(typeof address!=='string'||address.length>2048)return
    const url=/^[a-z]+:/i.test(address)?address:'https://'+address
    if(!allowed(url))return state('HTTPS only')
    if(!view){
      if(!privateSession){
        privateSession=session.fromPartition('nv-panel-private',{cache:false})
        privateSession.setPermissionRequestHandler((wc,p,cb)=>cb(false))
        privateSession.setPermissionCheckHandler(()=>false)
        privateSession.on('will-download',e=>e.preventDefault())
        privateSession.webRequest.onBeforeRequest((request,done)=>{
          done({cancel:!allowed(request.url)&&!request.url.startsWith('data:')&&!request.url.startsWith('blob:')})
        })
      }
      view=new WebContentsView({webPreferences:{session:privateSession,sandbox:true,contextIsolation:true,nodeIntegration:false,
        webSecurity:true,backgroundThrottling:true,autoplayPolicy:'document-user-activation-required',devTools:false}})
      panel.contentView.addChildView(view)
      resize()
      const wc=view.webContents
      wc.setWindowOpenHandler(()=>({action:'deny'}))
      for(const event of ['will-navigate','will-redirect'])wc.on(event,(e,url)=>{if(!allowed(url))e.preventDefault()})
      wc.on('did-navigate',()=>state())
      wc.on('did-fail-load',(_,code,msg,url,main)=>{if(main&&code!==-3)state(msg)})
      wc.on('before-input-event',(e,k)=>{
        if(k.type==='keyDown'&&k.key==='Escape'){e.preventDefault();destroyBrowser();state()}
      })
    }
    view.webContents.loadURL(url).catch(()=>{})
    state()
  }
  function state(error=''){
    if(!panel||panel.isDestroyed())return
    const {phase,cfg}=capture.state
    const options=cfg||defaults
    panel.webContents.send('status',{phase,replay:!!options.replay,options,keys:globalShortcut.isRegistered('Alt+F9'),locale,url:view?.webContents.getURL()||'',browser:!!view,error})
  }
  function toggle(){
    if(panel){panel.close();return}
    const area=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
    const width=Math.min(410,area.width),height=Math.min(area.height,790)
    panel=new BrowserWindow({title:'NVIDIA App Linux',x:area.x+area.width-width,y:area.y,width,height,
      show:false,frame:false,resizable:false,backgroundColor:'#161616',
      webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'panel-preload.js')}})
    const p=panel
    p.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    p.webContents.on('will-navigate',e=>e.preventDefault())
    p.webContents.on('did-finish-load',()=>state())
    p.on('close',destroyBrowser)
    p.on('closed',()=>{if(panel===p)panel=null})
    p.on('resize',resize)
    p.once('ready-to-show',()=>{if(!p.isDestroyed()){state();p.show();p.focus()}})
    p.loadFile(file)
  }
  ipcMain.on('quick',(e,op,value)=>{
    if(!panel||e.sender!==panel.webContents||e.senderFrame!==panel.webContents.mainFrame||e.senderFrame.url!==pathToFileURL(file).href)return
    if(op==='close')panel.close()
    if(op==='back'){destroyBrowser();state()}
    if(op==='browse')browse(value)
    if(op==='start'){
      if(capture.child)capture.control('stop')
      else {try{capture.start(defaults)}catch(error){state(error.message)}}
    }
    if(['pause','clip'].includes(op))capture.control(op)
    if(['settings','record','home'].includes(op)){panel.close();restore(op)}
  })
  function configure(opts){
    locale=opts.lang;defaults=opts.record||{}
    enabled=opts.background===true
    if(enabled&&!tray){
      tray=new Tray(path.join(__dirname,'assets/icon.png'))
      tray.setToolTip('NVIDIA App Linux')
      tray.on('click',()=>restore())
    }
    if(!enabled&&tray){tray.destroy();tray=null}
    if(tray)tray.setContextMenu(Menu.buildFromTemplate([
      {label:'NVIDIA App Linux',click:()=>restore()},
      {label:text('Быстрая панель','Quick panel'),click:toggle},
      {label:text('Запись','Recording'),click:()=>restore('record')},
      {type:'separator'},{label:text('Выйти','Quit'),click:exit}
    ]))
    if(opts.shortcut&&!globalShortcut.isRegistered(key)){
      try{globalShortcut.register(key,toggle)}catch{}
    }else if(!opts.shortcut&&globalShortcut.isRegistered(key))globalShortcut.unregister(key)
    state()
    return globalShortcut.isRegistered(key)
  }
  function dispose(){
    panel?.close();tray?.destroy();tray=null
    ipcMain.removeAllListeners('quick')
  }
  return {toggle,configure,state,restore,dispose,background:()=>enabled}
}
module.exports=sidebar
