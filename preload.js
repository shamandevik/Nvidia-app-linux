const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('nv',{
  events:fn=>{for(const key of ['capture','notice','shortcut','navigate'])ipcRenderer.on(key,(_,data)=>fn(key,data))},
  call:(op,data)=>ipcRenderer.invoke('control',op,data),
  displayEnd:callback=>ipcRenderer.on('display-end',(_,value)=>callback(value))
})
