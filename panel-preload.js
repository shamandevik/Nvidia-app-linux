const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('quick',{
  action:(op,value)=>ipcRenderer.send('quick',op,value),
  listen:fn=>ipcRenderer.on('status',(_,data)=>fn(data))
})
