const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('seyn',{
 command:(name,arg)=>ipcRenderer.invoke('seyn:command',name,arg),
 onState:(fn)=>ipcRenderer.on('state',(_e,value)=>fn(value)),
 onNotice:(fn)=>ipcRenderer.on('notice',(_e,value)=>fn(value)),
 onFocusAddress:(fn)=>ipcRenderer.on('focus-address',()=>fn())
});
