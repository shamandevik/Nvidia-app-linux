let filter='all',draft,files=[],extraRunner,checked=null,installing=false,checking=false
let cap={phase:'idle',clips:[]},keysOn=false
const origins={steam:'Steam',epic:'Epic Games',local:'Мои игры'}
const sourceLabel=g=>g.source==='local'?(g.kind==='native'?(g.path.toLowerCase().endsWith('.appimage')?'AppImage':'Linux'):g.kind==='proton'?'Proton':'Wine'):origins[g.source]
const selectedGame=()=>d.games.find(g=>g.id===gameID)
function card(g){
  return `<div class="game" data-source="${g.source}">
  ${btn('game:'+g.id,`<div class="art">${cover(g)}</div><div class="caption" translate="no">${esc(g.name)}</div>`,'tile',`title="${esc(g.name)}"`)}
  <small class="badge">${esc(sourceLabel(g))}</small>
  ${btn('play:'+g.id,icon('play',16),'play','title="Запустить"')}</div>`
}
function libraryPage(){
  const list=d.games.filter(g=>filter==='all'||g.source===filter)
  return `<div class="pad">
    ${title('Библиотека','<div class="buttons"><label class="onlineArt">Обложки с сайта Epic '+toggle('epicArt',pref('epicArt')==='1')+'</label>'+btn('addGame','＋ Добавить игру','primary')+'</div>')}
    <div class="filters">${Object.entries({all:'Все игры',...origins}).map(([key,label])=>btn('filter:'+key,label+' <b>'+d.games.filter(g=>key==='all'||g.source===key).length+'</b>',filter===key?'active':'')).join('')}
    <div class="grow"></div><input id="findGame" type="search" placeholder="Поиск по названию"></div>
    <div class="collection">${list.map(card).join('')}</div>
    <div id="noGames" ${list.length?'hidden':''}>${info('Игры не найдены')}</div>
    </div>`
}
function profileBar(g){
  return `<div class="panel launchBar">${cover(g)}<h2 translate="no">${esc(g.name)}<small>${esc(sourceLabel(g))}</small></h2>
   ${g.source==='local'?btn('editLocal','Изменить','secondary'):''}
   ${btn('play:'+g.id,icon('play',14)+' Запустить','primary',g.source==='epic'&&!d.tools.EpicGamesLauncher?'disabled':'')}</div>`
}
function epicProfile(g){
  return profileBar(g)+title('Epic Games Launcher')+`<div class="panel prose">
  <p>Игра из библиотеки Epic. Установка и запуск выполняются через официальный лаунчер.</p>
  ${btn('epicInstall:'+g.id,'Открыть установку','secondary',d.tools.EpicGamesLauncher?'':'disabled')}</div>`+
  info('Для отдельного профиля с FSR выберите установленный файл игры. Играм с обязательным входом через Epic может потребоваться запуск из лаунчера.')+
  btn('addGame:epic','＋ Добавить файл игры','secondary')
}
function addWindow(g,name=''){
  draft={id:g?.id,name:g?.name||name,path:g?.path||'',prefix:g?.prefix||'',kind:g?.kind||'native',runner:g?.runner||''}
  files=g?[g.path]:[]
  extraRunner=g?.runner&&!d.runners.some(r=>r.path===g.runner)?{path:g.runner,kind:g.kind,name:g.runner}:null
  gameForm()
}
function gameForm(){
  const m=$('#gameModal')
  const runners=[...d.runners,...(extraRunner?[extraRunner]:[])]
  const isExe=/\.exe$/i.test(draft.path)
  const choices=Object.fromEntries(runners.map(r=>[r.path,(r.kind==='wine'?'Wine':'Proton')+' · '+r.name]))
  if(!isExe)choices.linux='Linux / AppImage'
  if(!draft.runner&&isExe)draft.runner=runners.find(r=>r.kind==='proton'&&d.tools['umu-run']||r.kind==='wine')?.path||''
  if(!draft.runner&&isExe)choices['']='Выберите Wine или Proton'
  const paths=Object.fromEntries(files.map(f=>[f,f]))
  m.innerHTML=`<div class="customHead">${icon('library',24)}<h2>${draft.id?'Изменить игру':'Добавить игру'}</h2>${btn('closeGame','✕','tool','aria-label="Закрыть"')}</div>
  <div class="customBody">
   <div class="pickers">${btn('browse:file','Выбрать файл','secondary')}${btn('browse:folder','Выбрать папку','secondary')}<small>Linux · EXE · AppImage</small></div>
   ${files.length?`<label>Файл игры${select('gamePath',paths,draft.path)}</label>`:''}
   <label>Название<input id="gameName" type="text" maxlength="150" value="${esc(draft.name)}"></label>
   <label>Запуск через<div class="inline">${select('runner',choices,draft.runner||'linux')}${btn('browse:runner','Свой Wine / Proton','secondary')}</div></label>
   <div id="prefixBox">
    <small>Для Proton выберите файл proton, для Wine — wine. Proton запускается через umu-run.</small>
    <label>Префикс<div class="inline"><code translate="no">${esc(draft.prefix)||'Отдельный для этой игры'}</code>${btn('browse:prefix','Выбрать','link')}${draft.prefix?btn('clearPrefix','Сбросить','link'):''}</div></label>
   </div>
   <div class="dialogError" role="alert"></div>
   <div class="buttons">${draft.id?btn('removeLocal','Убрать из списка','link')+'<div class="grow"></div>':''}${btn('closeGame','Отмена','secondary')}${btn('storeLocal',draft.id?'Сохранить':'Добавить','primary',files.length?'':'disabled')}</div>
  </div>`
  runnerChoice()
  if(!m.open)m.showModal()
}
function runnerChoice(){
  const value=$('#runner').value
  const runner=[...d.runners,extraRunner].find(r=>r?.path===value)
  draft.runner=runner?.path||''
  draft.kind=runner?.kind||'native'
  $('#prefixBox').hidden=value==='linux'
}
async function browse(kind){
  draft.name=$('#gameName').value
  const paths=await invoke('pick',kind)
  if(!paths)return
  if(!paths.length){if(kind==='folder')$('#gameModal .dialogError').textContent='Выберите файл игры вручную';return}
  if(kind==='prefix')draft.prefix=paths[0]
  else if(kind==='runner'){
    draft.runner=paths[0]
    extraRunner={path:paths[0],name:paths[0],kind:paths[0].endsWith('/proton')?'proton':'wine'}
  }else{
    files=paths
    chooseFile(paths[0])
  }
  gameForm()
}
function chooseFile(path){
  const basename=p=>p.split('/').pop().replace(/\.(exe|appimage|sh|x86_64|bin)$/i,'')
  if(!draft.name||draft.name===basename(draft.path))draft.name=basename(path)
  if(!/\.exe$/i.test(path))draft.runner=''
  draft.path=path
}
async function storeLocal(remove){
  if(remove){
    const b=$('[data-act=removeLocal]')
    if(!b.dataset.again){b.dataset.again='1';b.textContent='Подтвердить удаление';return}
  }
  draft.name=$('#gameName').value
  const id=await invoke('editGame',{...draft,remove})
  $('#gameModal').close()
  gameID=id
  filter='local'
  await refresh()
  if(id)go('graphics','programs')
  else go('library')
}
function scaling(opts){
  const up=opts.upscale,g=selectedGame()
  const out=current(d.displays[0])?.size||{width:screen.width,height:screen.height}
  const options={off:'Выкл.'}
  if(g.source==='steam'||g.kind!=='native')options['wine-fsr']='FSR 1 · Proton / Wine'
  if(d.vulkanFSR&&(g.source==='steam'||g.kind==='native'))options['vulkan-fsr']='FSR 1 · Vulkan 64-bit'
  const supported=up&&Object.hasOwn(options,up.filter)
  const hint=up&&!supported?'Старый фильтр отключён. Выберите новый режим.':'Фильтр включается только для этой игры'
  return row('Масштабирование в играх',select('filter',options,supported?up.filter:'off'),hint)+
    `<div id="scaleConfig" hidden data-width="${out.width}" data-height="${out.height}">
      ${row('Разрешение рендеринга',select('ratio',{[up?.percent??77]:'…'},up?.percent??77),'→ '+out.width+' × '+out.height)}
      ${row('Резкость',slider('sharp',up?.sharp??60))}
      <small id="scaleHelp"></small>
    </div>`+row('NVIDIA DLSS',/\bRTX\b/i.test(d.gpu.name)?'Включается в совместимой игре':'Требуется GeForce RTX')
}
function scalingValue(){
  if($('#filter').value==='off')return {}
  const box=$('#scaleConfig')
  return {upscale:{filter:$('#filter').value,percent:+$('#ratio').value,sharp:+$('#sharp').value,width:+box.dataset.width,height:+box.dataset.height}}
}
function updateScaling(t){
  if(!$('#filter'))return
  if(['gameCustom','nativeModes'].includes(t.id)&&t.checked)$('#filter').value='off'
  const mode=$('#filter').value,box=$('#scaleConfig')
  box.hidden=mode==='off'
  if(box.hidden)return
  $('#gameCustom').checked=$('#nativeModes').checked=false
  $('#gameSizing').hidden=true
  if(box.dataset.mode===mode)return
  box.dataset.mode=mode
  const wine=mode==='wine-fsr',step=wine?2:1,cur=$('#ratio').value
  $('#ratio').innerHTML=[85,77,67,59,50].map(p=>{
    const dims=[box.dataset.width,box.dataset.height].map(n=>Math.round(n*p/(100*step))*step).join(' × ')
    return `<option value="${p}" ${String(p)===cur?'selected':''}>${p}% · ${dims}</option>`
  }).join('')
  $('#scaleHelp').textContent=wine?
    'Выберите Proton-CachyOS или Wine-CachyOS. В полноэкранном режиме игры выберите указанный размер. Используется X11.':
    'Экспериментальный слой Radiant для нативных Vulkan-игр. Выберите полноэкранный режим. Для игр с античитом используйте встроенное масштабирование.'
}
function updatePanel(){
  if(installing)return info('Идёт установка драйвера. Дождитесь завершения.')
  if(checking)return info('Проверяем репозитории…')
  if(checked===null)return ''
  if(checked===true)return info('Драйвер обновлён. Перезагрузите компьютер.')
  if(!checked.length)return info('Новых версий установленных драйверов нет.')
  return `<div class="panel">${checked.map(([n,v,next])=>row(esc(n),esc(v)+' → '+esc(next))).join('')}</div>
   <div class="footer"><small>Пароль запросит системное окно Polkit.</small>${btn('installDialog','Обновить драйвер','primary',d.tools.pkexec?'':'disabled')}</div>`
}
async function driverAction(op){
  if(op==='installDialog'){
    const modal=$('#driverModal')
    modal.innerHTML='<h2>Обновить только эти пакеты?</h2><p>'+checked.map(([n,v,next])=>esc(n)+' · '+esc(v)+' → '+esc(next)).join('<br>')+'</p>'+
      info('В Arch Linux частичные обновления не поддерживаются. Даже при успешной проверке зависимостей возможна несовместимость.')+
      '<div class="buttons">'+btn('closeDriver','Отмена','secondary')+btn('install','Продолжить','primary')+'</div>'
    return modal.showModal()
  }
  if(installing||checking)return
  if(op==='install')$('#driverModal').close()
  installing=op==='install';checking=!installing;checked=null
  if(page==='drivers')render()
  try{
    const reply=await invoke(op)
    if(installing){
      checked=true
      if(/error|failed/i.test(reply)){
        checked=null
        say(reply.split('\n').filter(line=>/error|failed/i.test(line)).join(' ').slice(-540),true)
      }
      await refresh()
    }else checked=reply
  }finally{installing=checking=false;if(page==='drivers')render()}
}
const recordDefaults={width:0,height:0,codec:'h264',timing:'vfr',kbps:0,fps:60,quality:'high',encoder:'gpu',sound:true,mic:false,replay:0}
function recSettings(){
  try{return {...recordDefaults,...JSON.parse(pref('capture')||'{}')}}catch{return recordDefaults}
}
function recordPage(){
  const cfg=cap.cfg||recSettings()
  const active=cap.phase!=='idle'
  const started=cap.phase==='active'||cap.phase==='paused'
  const status={idle:'Готово к записи',waiting:'Выберите источник в системном окне',active:cfg.replay?'Мгновенный повтор включён':'Идёт запись',paused:'Пауза',stopping:'Завершение записи…'}
  const disabled=active?'disabled':''
  const actions=active?((started?(cfg.replay?btn('clip','Сохранить повтор','primary'):btn('pause',cap.phase==='paused'?'Продолжить':'Пауза','secondary')):'')+
    btn('stop',cap.phase==='waiting'?'Отмена':'Остановить','secondary',cap.phase==='stopping'?'disabled':'')):
    btn('record',icon('record',18)+(cfg.replay?' Включить повтор':' Начать запись'),'primary',d.tools['gpu-screen-recorder']?'':'disabled')
  return `<div class="pad recorder">
   ${title('Захват видео',btn('sidePanel',tr('Быстрая панель','Quick panel','Panel rápido','Швидка панель')+' · Ctrl + Shift + Tab','secondary')+btn('videos','Открыть папку '+icon('launch',15),'link'))}
   <section class="recordHero ${started?'live':''}">${icon('record',44)}<div><h2>${status[cap.phase]}</h2><small>MP4 · ${esc(cfg.codec.toUpperCase())} · ${cfg.width?esc(cfg.width)+' × '+esc(cfg.height)+' · ':''}${esc(cfg.fps)} FPS</small></div>
   <div class="grow"></div><strong id="elapsed">00:00:00</strong><div class="buttons">${actions}</div></section>
   ${!d.tools['gpu-screen-recorder']?info('Установите GPU Screen Recorder'):''}
   ${cap.error?info(esc(cap.error)):''}
   <div class="columns"><div>${title('Параметры записи')}<div class="panel">
    ${row('Мгновенный повтор',select('recReplay',{0:'Выкл.',15:'15 с',30:'30 с',60:'60 с',120:'120 с'},cfg.replay,disabled))}
    ${recordAdvanced(cfg,disabled)}
    ${row('Качество',select('recQuality',{medium:'Среднее',high:'Высокое',very_high:'Очень высокое',ultra:'Ультра'},cfg.quality,cfg.kbps?'disabled':disabled))}
    ${row('Кодировщик',select('recEncoder',{gpu:'GPU → CPU',cpu:'CPU'},cfg.encoder,disabled))}
    ${row('Системный звук',toggle('recSound',cfg.sound,active))+row('Микрофон',toggle('recMic',cfg.mic,active))}
    ${row('Горячие клавиши',toggle('shortcuts',keysOn),'Alt + F9 · Alt + F10')}
   </div></div>
   <div>${title('Галерея',tool('reloadClips','refresh','Обновить данные'))}
    <div class="panel clips">${cap.clips.length?cap.clips.map((f,i)=>row('<span translate="no">'+esc(f.name)+'</span>',tool('video:'+i,'play','Воспроизвести'),new Date(f.time).toLocaleString(document.documentElement.lang)+' · '+(f.size/1048576).toFixed(1)+' MB')).join(''):'<div class="emptyClips">'+icon('record',45)+'<p>Здесь появятся записи и повторы</p></div>'}</div>
    ${info(tr('В Wayland выберите окно или экран в системном диалоге. Для записи с закрытым окном включите фоновый режим в настройках.','On Wayland, select a window or screen in the system dialog. To keep recording with the window closed, enable background mode in Settings.','En Wayland, selecciona una ventana o pantalla. Activa el modo en segundo plano para seguir grabando al cerrar la ventana.','У Wayland виберіть вікно чи екран. Щоб запис тривав після закриття вікна, увімкніть фоновий режим.'))}
    <small class="location" translate="no">${esc(cap.folder)}</small>
   </div></div></div>`
}
function clockTick(){
  if(!$('#elapsed')||!cap.start)return
  const sec=Math.max(0,Math.floor(((cap.pause||Date.now())-cap.start)/1000))
  $('#elapsed').textContent=[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':')
}
let clockTimer
function updateClock(){
  clearInterval(clockTimer)
  if(page==='record'&&!document.hidden&&cap.phase==='active'){
    clockTick();clockTimer=setInterval(clockTick,1000)
  }
}
document.addEventListener('visibilitychange',updateClock)
function displayCap(state){
  cap=state
  if(page==='record'&&d){render();clockTick()}
  document.body.classList.toggle('recording',state.phase==='active')
  if(state.saved)say('Запись сохранена')
  if(state.error)say(state.error,true)
}
async function recAction(op){
  if(op==='reloadClips')return displayCap(await invoke('capture'))
  if(op==='record')return invoke('record',recSettings())
  if(op==='clip'&&(!cap.cfg?.replay||cap.phase!=='active'))return say('Сначала включите мгновенный повтор')
  await invoke(op)
}
window.nv.events((type,value)=>{
  if(type==='navigate'&&d)go(value)
  if(type==='notice')say(value,true)
  if(type==='capture')displayCap(value)
  if(type==='shortcut')recAction(value==='record'&&cap.phase!=='idle'?'stop':value).catch(failure)
})
document.addEventListener('input',e=>{
  if(e.target.id!=='findGame')return
  const term=e.target.value.toLocaleLowerCase().trim()
  for(const item of $$('.collection .game'))item.hidden=!item.querySelector('.caption').textContent.toLocaleLowerCase().includes(term)
  $('#noGames').hidden=!!$('.collection .game:not([hidden])')
})
document.addEventListener('change',async e=>{
  const t=e.target
  if(t.id==='epicArt'){localStorage.setItem('epicArt',t.checked?'1':'0');render()}
  if(t.id==='runner')runnerChoice()
  if(t.id==='gamePath'){draft.name=$('#gameName').value;chooseFile(t.value);gameForm()}
  if(t.id==='language'){
    localStorage.setItem('lang',t.value)
    changeLanguage(t.value)
    render()
  }
  if(t.id.startsWith('rec')){
    if(!readAdvancedRecording(t))return
    const cfg={...advancedRecording(),fps:+$('#recFPS').value,replay:+$('#recReplay').value,quality:$('#recQuality').value,
      encoder:$('#recEncoder').value,sound:$('#recSound').checked,mic:$('#recMic').checked}
    localStorage.setItem('capture',JSON.stringify(cfg))
    render()
  }
  if(t.id==='shortcuts'){
    try{
      keysOn=await invoke('shortcuts',t.checked)
      if(!keysOn&&t.checked)say('Не удалось зарегистрировать горячие клавиши',true)
    }catch(err){failure(err)}
    t.checked=keysOn;localStorage.setItem('keysOn',keysOn?'1':'0')
  }
})
