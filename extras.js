const tr=(ru,en,es=en,uk=ru)=>({ru,en,es,uk}[document.documentElement.lang]||en)
function numeric(id,value,min,max,disabled,step=1){
  return `<input class="figure" type="number" aria-label="${id}" id="${id}" value="${Number(value)}" min="${min}" max="${max}" step="${step}" required ${disabled}>`
}
const sizesVideo={source:'Source', '1280x720':'720p','1920x1080':'1080p','2560x1440':'1440p','3840x2160':'4K UHD','7680x4320':'8K UHD',manual:'Custom'}
function recordAdvanced(c,disabled){
  const pair=c.width+'x'+c.height
  const size=c.manual?'manual':!c.width?'source':sizesVideo[pair]?pair:'manual'
  return row(tr('Предел разрешения','Resolution limit','Resolución máxima','Межа роздільності'),select('recSize',{...sizesVideo,source:tr('Исходное','Source','Original','Вихідна'),manual:tr('Вручную','Custom','Manual','Вручну')},size,disabled))+
    (size==='manual'?row('W × H',numeric('recW',c.width,320,7680,disabled,2)+' × '+numeric('recH',c.height,180,4320,disabled,2)):'')+
    row('FPS · 1–1000',numeric('recFPS',c.fps,1,1000,disabled)+select('recTiming',{vfr:'VFR',cfr:'CFR'},c.timing,disabled),
      tr('Фактические FPS и размер зависят от источника и кодировщика.','Actual size and FPS depend on the source and encoder.','Los FPS y el tamaño dependen de la fuente y el codificador.','FPS і розмір залежать від джерела та кодера.'))+
    row(tr('Кодек','Codec','Códec','Кодек'),select('recCodec',{h264:'H.264',hevc:'HEVC',av1:'AV1'},c.codec,disabled))+
    row('CBR · kbps',numeric('recBits',c.kbps,0,500000,disabled),tr('0 — авто или 500–500 000','0 for auto or 500–500,000','0 para auto o 500–500 000','0 — авто або 500–500 000'))
}
function advancedRecording(){
  const size=$('#recSize').value,manual=size==='manual'
  const [width,height]=manual?[+($('#recW')?.value??1920),+($('#recH')?.value??1080)]:size==='source'?[0,0]:size.split('x').map(Number)
  return {manual,width,height,codec:$('#recCodec').value,kbps:+$('#recBits').value,timing:$('#recTiming').value}
}
function readAdvancedRecording(t){
  if(t.type==='number'&&!t.reportValidity()){render();return false}
  const a=advancedRecording()
  if(a.kbps>0&&a.kbps<500){say('CBR · 500–500 000 kbps',true);render();return false}
  if(a.width>4096||a.height>4096){
    if(a.codec==='h264')$('#recCodec').value='hevc'
    $('#recEncoder').value='gpu'
  }else if(t.id==='recEncoder'&&t.value==='cpu')$('#recCodec').value='h264'
  else if(a.codec!=='h264')$('#recEncoder').value='gpu'
  return true
}
function gaming(opts,g){
  const advanced=opts.advanced||{}
  const api={auto:'Выбор системы'}
  if(d.zink)api.zink='OpenGL → Vulkan · Zink'
  if(g.source==='steam'||g.kind==='proton'){
    api.proton='D3D9–12 → Vulkan · Proton'
    api.winegl='D3D → OpenGL · WineD3D'
  }
  return row(tr('Графический API','Graphics API','API gráfica','Графічний API'),select('api',api,advanced.api||'auto'),
    tr('Proton использует DXVK для D3D9–11 и VKD3D-Proton для D3D12.','Proton uses DXVK for D3D9–11 and VKD3D-Proton for D3D12.'))+
    row(tr('Очередь кадров','Frame queue','Cola de fotogramas','Черга кадрів'),select('queue',{0:'Автоматический',1:'1',2:'2',3:'3'},advanced.queue||0),
      tr('DXVK и NVIDIA OpenGL. Короткая очередь может снизить задержку и FPS.','DXVK and NVIDIA OpenGL. Shorter queues may reduce latency and FPS.'))+
    row('Кэш шейдеров на диске',select('cache',{auto:'Выбор системы',off:'Выкл.',1:'1 GiB',4:'4 GiB',10:'10 GiB',32:'32 GiB'},advanced.cache||'auto'),'NVIDIA OpenGL · Mesa')+
    row('G-SYNC / VRR',select('profileVRR',{auto:'Выбор системы',0:'Выкл.',1:'Вкл.'},advanced.vrr||'auto'),
      tr('Для NVIDIA OpenGL на совместимом дисплее.','For NVIDIA OpenGL on compatible displays.'))
}
function gamingValue(){
  return {api:$('#api').value,queue:+$('#queue').value,cache:$('#cache').value,vrr:$('#profileVRR').value}
}
const upModes={fsr21:'FSR 2.1',fsr22:'FSR 2.2',fsr31:'FSR 3.1',xe13:'Intel XeSS 1.3.1',xe21:'Intel XeSS SDK 2.1.1',xe30:'Intel XeSS SDK 3.0.2'}
const fgModes={off:'Выкл.',fsr:'FSR Frame Generation',xe2:'XeFG 2×',xe3:'XeFG 3× · MFG',xe4:'XeFG 4× · MFG'}
function engineBox(g){
  if(g.id==='730'||g.kind==='native')return ''
  const installed=d.engines?.[g.id],modes={...upModes}
  if(/\bRTX\b/i.test(d.gpu.name||'')||installed?.mode.startsWith('dl')){
    modes.dl37='DLSS 3.7.20';modes.dl310='DLSS 310.9.16'
  }
  const lock=installed?'disabled':''
  const note=tr('Только одиночные игры Windows x64 без античита со встроенным DLSS 2+, FSR 2+ или XeSS. Закройте игру перед изменением.','Offline Windows x64 games with DLSS 2+, FSR 2+ or XeSS only. Close the game first. Never use with anti-cheat.')
  return title('OptiScaler 0.9.5',dot(!!d.enginesReady))+
   info(note)+(d.gpu.cuda&&+d.gpu.cuda<6.1?info(tr('На этой NVIDIA аппаратный DP4a недоступен. Для старых карт попробуйте FSR 1.','This NVIDIA GPU lacks hardware DP4a. Try FSR 1 on older GPUs.')):'')+(d.enginesReady||installed?`<div class="panel">
    ${row(tr('Масштабирование','Upscaler','Escalado','Масштабування'),select('upEngine',modes,installed?.mode||'fsr22',lock),
       tr('XeSS требует DP4a. SDK 2.1 и 3.0 используют одинаковый XeSS-SR.','XeSS requires DP4a. SDK 2.1 and 3.0 share the same XeSS-SR binary.'))}
    ${row(tr('Генерация кадров','Frame generation','Generación de fotogramas','Генерація кадрів'),select('fgEngine',fgModes,installed?.fg||'off',lock),
       tr('Экспериментально для DX12. MFG через XeFG зависит от GPU и драйвера.','Experimental DX12 support. XeFG multi-frame generation depends on the GPU and driver.'))}
    </div><div class="footer"><small>${installed?esc(installed.exe):'Proton / Wine · version.dll · OptiScaler.ini'}</small>
    ${installed?btn('engineRemove',tr('Отключить и убрать','Disable and remove','Desactivar y quitar','Вимкнути й прибрати'),'secondary'):btn('engineApply',tr('Выбрать EXE и подключить','Connect game EXE','Conectar EXE','Підключити EXE'),'primary')}</div>`:
    btn('engineInstall',tr('Скачать компоненты','Download components','Descargar componentes','Завантажити компоненти')+' · 360 MB','secondary'))
}
function tuneBox(){
  const {clock,fan}=d.tuning
  return title(tr('Частота и охлаждение','Clocks and cooling','Frecuencia y ventilación','Частота й охолодження'))+`<div class="panel">
    ${row(tr('Права администратора','Administrator privileges','Permisos de administrador','Права адміністратора'),toggle('useAdmin',true,!d.tools.pkexec),
      tr('PowerMizer, частота и кулер. Подтверждение через Polkit при применении.','PowerMizer, clock and fan controls. Polkit asks for authorization when applying.'))}
    ${row(tr('Смещение частоты ядра','GPU clock offset','Ajuste de frecuencia','Зміщення частоти ядра'),
      clock===null?'Недоступно':(clock===0?select('boostMHz',{15:'+15 MHz',30:'+30 MHz'},15)+btn('boost','Применить','secondary'):
      esc(clock)+' MHz '+btn('stock',tr('Сбросить','Reset','Restaurar','Скинути')+' · 0 MHz','secondary')),
      tr('Без изменения напряжения. Разгон может вызвать перегрев или сбой.','Voltage stays unchanged. Overclocking can cause overheating or crashes.'))}
    ${row(tr('Вентилятор GPU','GPU fan','Ventilador GPU','Вентилятор GPU'),fan===null?'Недоступно':
      btn('fan',fan===1?tr('Вернуть автоматический режим','Restore automatic','Restaurar automático','Автоматичний режим'):'100%','secondary'),
      tr('Для одного управляемого вентилятора NVIDIA. Верните автоматический режим после нагрузки.','For one controllable NVIDIA fan. Restore automatic mode after use.'))}
    </div>`
}
function quickPrefs(){
  return row(tr('Работать в фоне','Run in background','Ejecutar en segundo plano','Працювати у фоні'),toggle('background',pref('background')==='1'),
    tr('Закрытие окна сворачивает приложение в трей. Запись продолжается.','Closing the window hides the app in the system tray and keeps recording.'))+
    row(tr('Быстрая панель','Quick panel','Panel rápido','Швидка панель'),btn('sidePanel',tr('Открыть','Open','Abrir','Відкрити'),'secondary')+toggle('panelKey',pref('panelKey')!=='0'),'Ctrl + Shift + Tab')+
    row('OptiScaler · FSR / XeSS / DLSS',d.enginesReady?dot(true)+'567 MiB':btn('engineInstall',tr('Скачать','Download','Descargar','Завантажити')+' · 360 MB','secondary'),'0.9.5 · Windows x64 · Proton / Wine')+
    row('NVIDIA App Linux',btn('exit',tr('Выйти','Quit','Salir','Вийти'),'secondary'))
}
async function configurePanel(){
  const shortcut=pref('panelKey')!=='0'
  const ok=await invoke('preferences',{lang:document.documentElement.lang,record:recSettings(),background:pref('background')==='1',shortcut})
  if(shortcut&&!ok&&$('#panelKey')){$('#panelKey').checked=false;say('Не удалось зарегистрировать горячие клавиши',true)}
}
async function adjustHardware(action){
  const key=action==='power'?'power':action==='fan'?'fan':'clock'
  const value=key==='power'?$('#power').value:key==='fan'?1-d.tuning.fan:action==='boost'?+$('#boostMHz').value:0
  const result=await invoke('adjust',{key,value,admin:$('#useAdmin').checked})
  if(result==null)return
  if(key==='power')d.power=result
  else d.tuning[key]=result
  const pos=$('#main').scrollTop
  render();$('#main').scrollTop=pos
  say(tr('Параметр подтверждён драйвером','Confirmed by driver','Confirmado por el controlador','Параметр підтверджено драйвером'))
}
async function changeEngine(op){
  if(op==='engineApply'&&$('#filter').value!=='off')return say(tr('Сначала отключите FSR 1 и сохраните профиль','Turn off FSR 1 and save the profile first'),true)
  if(op==='engineInstall')say(tr('Загрузка и проверка компонентов…','Downloading and verifying components…'))
  const result=await invoke(op,op==='engineApply'?{id:gameID,mode:$('#upEngine').value,fg:$('#fgEngine').value}:gameID)
  if(!result)return
  if(op==='engineInstall')d.enginesReady=true
  else d.engines=result
  render()
  say(tr('Готово','Done','Listo','Готово'))
}
document.addEventListener('change',e=>{
  if(['background','panelKey'].includes(e.target.id))localStorage.setItem(e.target.id,e.target.checked?'1':'0')
  if(['background','panelKey','language'].includes(e.target.id)||e.target.id.startsWith('rec'))queueMicrotask(()=>configurePanel().catch(failure))
})
