const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const invoke=window.nv.call
const names={home:'Главная',library:'Игры',drivers:'Драйверы',graphics:'Графика',system:'Система',record:'Запись',physx:'PhysX',settings:'Настройки'}
const systemTabs={display:'Дисплеи',performance:'Производительность',rig:'Моя система'}
const graphicsTabs={programs:'Программные настройки',global:'Глобальные настройки'}
let d,page='home',tab='',slide=0,gameID,monitor=0,toastTimer,confirmTimer,pollTimer,history=[],busy=false,reading=false
const pref=k=>localStorage.getItem(k)
const btn=(id,label,style='',attrs='')=>`<button class="${style}" data-act="${id}" ${attrs}>${label}</button>`
const tool=(id,i,label)=>btn(id,icon(i),'tool',`title="${label}" aria-label="${label}"`)
const title=(s,extra='')=>`<div class="section"><h2>${s}</h2>${extra}</div>`
const row=(s,val,hint='')=>`<div class="row"><div>${s}${hint?`<small>${hint}</small>`:''}</div><div>${val}</div></div>`
const info=(s)=>`<div class="info">${icon('info',18)}<div>${s}</div></div>`
const select=(id,dict,cur,attrs='')=>`<select aria-label="${id}" id="${id}" ${attrs}>${Object.entries(dict).map(([v,s])=>`<option value="${esc(v)}" ${String(cur)===v?'selected':''}>${esc(s)}</option>`).join('')}</select>`
const toggle=(id,on,disabled=false)=>`<input type="checkbox" class="switch" aria-label="${id}" id="${id}" ${on?'checked':''} ${disabled?'disabled':''}>`
const tabs=map=>`<div class="tabs">${Object.entries(map).map(([k,s])=>btn('tab:'+k,s,k===tab?'active':'')).join('')}</div>`
const dot=ok=>`<span class="dot ${ok?'good':''}"></span>`
const avail=b=>dot(b)+(b?'Обнаружено':'Не найдено')
const freq=n=>Number(n).toFixed(2).replace('.',',')+' Гц'
const size=m=>m?m.size.width+' × '+m.size.height:'—'
const current=o=>o?.modes.find(m=>m.id===o.currentModeId)
const slider=(id,v,min=0)=>`<div class="range"><input id="${id}" aria-label="${id}" type="range" min="${min}" max="100" value="${v}"><output>${v}%</output></div>`
function say(msg,error=false){
  clearTimeout(toastTimer)
  $('#toast').textContent=msg
  $('#toast').className=error?'show error':'show'
  toastTimer=setTimeout(()=>$('#toast').className='',error?6500:3500)
}
function failure(e){
  const msg=e.message.replace(/^.*?Error: /,'')
  if($('#gameModal').open){$('#gameModal .dialogError').textContent=msg;return}
  if(!d)$('#main').innerHTML=`<div class="pad">${info(esc(msg))}${btn('refresh','Повторить','primary')}</div>`
  else say(msg,true)
}
function go(next,sub){
  page=next; tab=sub||(page==='system'?'display':page==='graphics'?'programs':'')
  render()
  $('#main').scrollTop=0
}
function render(){
  $('#nav').innerHTML=Object.entries(names).map(([k,s])=>btn('go:'+k,icon(k,22)+s,k===page?'active':'')).join('')
  $('#heading').textContent=names[page]
  $('#actions').innerHTML=tool('go:record','record','Запись')+tool('refresh','refresh','Обновить данные')+tool('go:system:performance','pulse','Производительность')+'<i></i>'+btn('go:system:rig',icon('chip',19)+esc(d.gpu.name?.replace(/^NVIDIA /,'')||'Моя система'),'device','title="Моя система"')
  $('#main').innerHTML=({home,library:libraryPage,record:recordPage,drivers,graphics,system,physx,settings})[page]()
  if(page==='system'&&tab==='display'&&d.displays.length)modeOptions()
  if(page==='graphics'&&tab==='global')sharpen()
  if($('#filter'))updateScaling($('#filter'))
  draw()
  updateClock()
  schedule()
}
async function refresh(){
  ;[d,cap]=await Promise.all([invoke('snapshot'),invoke('capture')])
  gameID=d.games.some(g=>g.id===gameID)?gameID:d.games[0]?.id
  monitor=Math.min(monitor,Math.max(d.displays.length-1,0))
  sample(d.gpu)
  render()
}
function hero(n,carousel=true){
  const g=d.gpu
  const items=[
   ['hero.webp',g.name||'NVIDIA для Linux',g.name?`Драйвер ${g.driver} &nbsp; • &nbsp; ${g.total} МБ видеопамяти`:'Нет связи с драйвером NVIDIA','go:system:performance','Производительность'],
   ['driver.jpg','Драйвер NVIDIA',g.driver?`Установлена версия ${g.driver} для Linux`:'Пакеты драйвера в системе','go:drivers','Подробнее'],
   ['tech.jpg','Настройки дисплея',d.displays[0]?`${size(current(d.displays[0]))} &nbsp; • &nbsp; ${freq(current(d.displays[0])?.refreshRate)}`:'Разрешение и масштаб экрана','go:system:display','Настроить']
  ]
  const [img,h,sub,link,label]=items[n]
  return `<section class="hero slide${n}" style="background-image:url(assets/${img})"><div class="lead">
   <h2>${esc(h)}</h2><p>${sub}</p>${carousel?btn(link,label,'primary'):btn('drivers','Сайт NVIDIA '+icon('launch',15),'primary')}</div>
   ${carousel?`<div class="dots">${items.map((it,i)=>btn('slide:'+i,'',n===i?'on':'',`aria-label="${it[1]}"`)).join('')}</div>${btn('prev',icon('left',26),'arrow prev','aria-label="Назад"')}${btn('next',icon('right',26),'arrow next','aria-label="Далее"')}`:''}</section>`
}
const measures=[
 ['load','Загрузка ГП','chip','%',100],['temp','Температура ГП','temp','°C',100],
 ['used','Видеопамять','memory','МБ','total'],['clock','Частота ГП','speed','МГц','maxClock'],
 ['memClock','Частота памяти','pulse','МГц','maxMem'],['bandwidth','Загрузка контроллера памяти','memory','%',100],
 ['watts','Энергопотребление','pulse','Вт',200],['fan','Вентилятор','speed','%',100]
]
function sample(g){
  if(g.name){history.push(g);history=history.slice(-90)}
}
function meters(full=false){
  if(!d.gpu.name)return info(esc(d.gpuError||'Драйвер NVIDIA не обнаружен'))
  return `<div class="meters ${full?'full':''}">${measures.slice(0,full?8:4).filter(([k])=>d.gpu[k]!=null).map(([k,label,i,unit])=>
    `<div class="meter" data-key="${k}"><div>${icon(i,19)}${label}</div><strong></strong><span> ${k==='used'?'/ '+d.gpu.total+' ':''}${unit}</span><canvas></canvas></div>`).join('')}</div>`
}
function draw(){
  for(const el of $$('.meter')){
    const k=el.dataset.key, m=measures.find(t=>t[0]===k)[4],max=Number(d.gpu[m]||m)
    el.querySelector('strong').textContent=d.gpu[k]??'—'
    const c=el.querySelector('canvas'),x=c.getContext('2d')
    const w=c.width=c.clientWidth*2,h=c.height=c.clientHeight*2
    const vals=history.slice(-60)
    if(!vals.length||!h)continue
    const grad=x.createLinearGradient(0,0,0,h)
    grad.addColorStop(0,'rgba(118,185,0,.4)');grad.addColorStop(1,'rgba(118,185,0,.05)')
    x.beginPath()
    const y=v=>Math.max(3,h-4-(h-8)*Number(v[k])/max)
    vals.forEach((v,i)=>x.lineTo(w*(i+60-vals.length)/59,y(v)))
    x.lineWidth=3;x.strokeStyle='#85c512';x.stroke()
    x.lineTo(w,h);x.lineTo(w*(60-vals.length)/59,h);x.fillStyle=grad;x.fill()
    x.beginPath();x.arc(w-5,y(vals.at(-1)),4,0,2*Math.PI);x.fillStyle='#92dc13';x.fill()
  }
  if($('#pstate'))$('#pstate').textContent=d.gpu.state||'—'
}
function schedule(){
  clearTimeout(pollTimer)
  if(document.hidden||!(page==='home'||page==='system'&&tab==='performance')||!d.gpu.name){invoke('stopMonitor').catch(()=>{});return}
  const sec=Number(pref('interval')??2)
  if(sec)pollTimer=setTimeout(tick,sec*1000)
  else invoke('stopMonitor').catch(()=>{})
}
async function tick(){
  if(!reading){
    reading=true
    try{d.gpu={...d.gpu,...await invoke('metrics')};sample(d.gpu);draw()}
    catch(e){say('Не удалось обновить показания NVIDIA',true)}
    finally{reading=false}
  }
  schedule()
}
function cover(g){
  const src=g.cover||(pref('epicArt')==='1'&&g.art)
  const letters=g.name.split(/\s+/).filter(p=>/[\p{L}\p{N}]/u.test(p)).slice(0,2).map(p=>p.charAt(0)).join('').toUpperCase()
  const hue=[...g.name].reduce((x,c)=>x+c.charCodeAt(0),0)%360
  const mark=`<span class="gameLogo" style="--hue:${hue}" translate="no">${esc(letters)}</span>`
  return src?`<img loading="lazy" referrerpolicy="no-referrer" src="${esc(src)}" alt="">`+mark:mark
}
document.addEventListener('error',e=>{if(e.target.matches?.('img + span, .art img, aside img, .launchBar img'))e.target.remove()},true)
function home(){
  return hero(slide)+`<div class="homebody">
    ${title('Библиотека','<div class="buttons">'+btn('addGame','＋ Добавить игру','link')+btn('go:library','Все игры '+icon('right',15),'link')+'</div>')}
    <div class="shelf">${d.games.map(card).join('')||info('Игры не найдены')}</div>
    ${title('Мониторинг',btn('go:system:performance','Подробнее '+icon('right',15),'link'))}
    ${meters()}</div>`
}
function drivers(){
  return `<div class="pad">${title(dot(!!d.gpu.name)+(d.gpu.name?'Драйвер загружен':'Драйвер недоступен'),btn('updates',icon('refresh',16)+' Проверить обновления','link',d.packages.length&&d.tools.checkupdates&&!checking&&!installing?'':'disabled'))}
    <div id="updateResult">${updatePanel()}</div>${hero(1,false)}
    ${title('Установленные пакеты')}
    <div class="panel">${d.packages.map(([k,v])=>row(esc(k),esc(v))).join('')||row('Версия драйвера',esc(d.gpu.driver||'—'))}</div>
    ${info('Обновляются только установленные пакеты драйвера NVIDIA. Если потребуются другие пакеты, установка остановится.')}
    ${!d.tools.checkupdates||!d.tools.pkexec?info('Требуются checkupdates и pkexec'):''}
    ${btn('nvsettings','NVIDIA Settings '+icon('launch',15),'secondary',d.tools['nvidia-settings']?'':'disabled')}</div>`
}
function system(){
  return tabs(systemTabs)+`<div class="pad">${({display,performance:performanceTab,rig})[tab]()}</div>`
}
const rotations={1:'none',2:'left',4:'inverted',8:'right',16:'flipped',32:'flipped90',64:'flipped180',128:'flipped270'}
function display(){
  const o=d.displays[monitor]
  const top=title('Настройки дисплея',d.tools.kcmshell6?btn('kde','Параметры KDE '+icon('launch',14),'link'):'')
  if(!o)return top+info('Нет активных экранов KScreen. '+esc(d.displaysError))
  const m=current(o)
  const sizes=[...new Set(o.modes.map(size))]
  const native=size(o.modes.find(x=>o.preferredModes.includes(x.id)))
  const scales=[...new Set([.75,.8,.9,1,1.1,1.15,1.2,1.25,1.3,1.4,1.5,1.6,1.75,2,o.scale])].sort((a,b)=>a-b)
  return top+`<div class="displays">${d.displays.map((s,i)=>btn('monitor:'+i,`<div class="displayIcon">${icon('screen',68)}<b>${i+1}</b></div>${esc(s.model||s.name)}<small>${size(current(s))} · ${freq(current(s)?.refreshRate)}</small>`,monitor===i?'active':'')).join('')}</div>
    ${title('Свойства дисплея','<div class="buttons">'+btn('resetDisplay','Сбросить изменения','link')+btn('custom','＋ Своё разрешение','secondary')+'</div>')}
    <div class="panel properties">
    <div class="fields">
    <label>Разрешение${select('resolution',Object.fromEntries(sizes.map(v=>[v,v+(v===native?' (родное)':'')])),size(m))}</label>
    <label>Частота обновления<select id="rate"></select></label>
    <label>Масштаб${select('scale',Object.fromEntries(scales.map(v=>[v,Math.round(v*100)+'%'])),o.scale)}</label>
    <label>Подключение<strong>${esc(o.name)} ${o.vendor?' · '+esc(o.vendor):''}</strong></label>
    </div>
    <div class="orient">Ориентация<div>${Object.entries({none:'Альбомная',left:'Влево',right:'Вправо',inverted:'Перевёрнутая'}).map(([v,t])=>`<label><input type="radio" name="rot" value="${v}" ${rotations[o.rotation]===v?'checked':''}><span><i class="${v}"></i>${t}</span></label>`).join('')}</div></div>
    ${row('Adaptive Sync · VRR',o.vrrpolicy?select('vrrpolicy',{automatic:'Автоматический',always:tr('Всегда','Always','Siempre','Завжди'),never:tr('Никогда','Never','Nunca','Ніколи')},o.vrrpolicy):'Недоступно',
         tr('KDE · Требуется совместимый дисплей.','KDE · Requires a compatible display.'))}
    ${o.brightness!=null?row('Яркость',slider('brightness',Math.round(o.brightness*100),10)):''}
    </div>
    <div class="footer"><small>Без подтверждения экран вернётся к прежним настройкам через 15 секунд.</small>${btn('applyDisplay','Применить','primary','id="applyDisplay" disabled')}</div>`
}
function modeOptions(){
  const o=d.displays[monitor],m=current(o)
  const rates=new Map()
  for(const x of o.modes.filter(v=>size(v)===$('#resolution').value)){
    const key=freq(x.refreshRate)
    if(!rates.has(key)||x===m)rates.set(key,x.id)
  }
  $('#rate').innerHTML=[...rates].map(([t,id])=>`<option value="${esc(id)}" ${id===m?.id?'selected':''}>${t}</option>`).join('')
}
function displaySettings(){
  const o=d.displays[monitor]
  const now={mode:o.currentModeId,scale:o.scale,rotation:rotations[o.rotation],brightness:Math.round(o.brightness*100)}
  const next={mode:$('#rate').value,scale:+$('#scale').value,rotation:$('input[name=rot]:checked')?.value||now.rotation}
  if($('#vrrpolicy')){now.vrrpolicy=o.vrrpolicy;next.vrrpolicy=$('#vrrpolicy').value}
  if($('#brightness'))next.brightness=+$('#brightness').value
  return {name:o.name,settings:Object.fromEntries(Object.entries(next).filter(([k,v])=>v!==now[k]))}
}
async function applyDisplay(){
  const data=displaySettings()
  if(data.settings.mode)data.expected=d.displays[monitor].modes.find(m=>m.id===data.settings.mode)
  await invoke('preview',data)
  let remaining=15
  $('#modal').innerHTML=`<h2>Сохранить настройки?</h2><p>Возврат через <b id="seconds">15</b> с</p><div class="buttons">${btn('undo','Вернуть','secondary')}${btn('keep','Сохранить','primary')}</div>`
  $('#modal').showModal()
  confirmTimer=setInterval(()=>$('#seconds').textContent=Math.max(0,--remaining),1000)
}
window.nv.displayEnd(async msg=>{
  clearInterval(confirmTimer)
  $('#modal').close()
  try{const name=d.displays[monitor]?.name;d.displays=await invoke('screens');monitor=Math.max(0,d.displays.findIndex(o=>o.name===name));render()}catch(e){failure(e)}
  say(msg.error||(msg.result?.kept?'Настройки сохранены':'Прежние настройки восстановлены'),!!msg.error)
})
$('#modal').oncancel=e=>{e.preventDefault();invoke('undo')}

const powers={'0':'Адаптивный','1':'Максимальная производительность','2':'Автоматический'}
const systems={'performance':'Производительность','balanced':'Сбалансированный','power-saver':'Энергосбережение'}
function performanceTab(){
  return title(esc(d.gpu.name||'Видеокарта'),`<span class="muted">Состояние питания &nbsp; <b id="pstate"></b></span>`)+meters(true)+
   title('Управление питанием')+`<div class="panel">
   ${row('Режим PowerMizer',d.power!==''?select('power',powers,d.power)+btn('power','Применить','secondary','disabled'):'Недоступно','Параметр драйвера NVIDIA для текущего сеанса')}
   ${row('Профиль питания Linux',d.powerList.length?select('systemPower',Object.fromEntries(d.powerList.map(k=>[k,systems[k]])),d.systemPower)+btn('systemPower','Применить','secondary','disabled'):'Недоступно','Влияет на энергопотребление всей системы')}
   </div>${tuneBox()}${info('Графики строятся по последним 60 замерам. Частоту опроса можно изменить в настройках приложения.')}`
}
const details=items=>`<div class="panel">${items.filter(([,v])=>v).map(([k,v])=>row(k,esc(v))).join('')}</div>`
function rig(){
  const g=d.gpu
  return title('Информация о системе',btn('copyRig',icon('copy',16)+' Скопировать','link'))+`<div class="columns"><div>
    ${title('Видеокарта NVIDIA')+details([['Модель',g.name],['Драйвер',g.driver],['PCI Bus ID',g.bus],['NVML',d.module],['P-State',g.state],['Zink',d.zink?'Mesa · OpenGL → Vulkan':'—'],['Выделенная видеопамять',g.total&&g.total+' МБ'],['Ядра CUDA',d.cores],['Вычислительная возможность CUDA',g.cuda],['Макс. частота ГП',g.maxClock&&g.maxClock+' МГц'],['Шина',g.gen&&'PCIe '+g.gen+'.0 ×'+g.lanes],['Версия VBIOS',g.bios]])}
    </div><div>${title('Компьютер')+details([['Модель',d.device],['ОС',d.os],['Графическая сессия',d.session],['Ядро',d.kernel],['Процессор',d.cpu],['Оперативная память',d.ram+' ГиБ'],...d.video.map((v,i)=>['Адаптер '+(i+1),v])])}</div></div>`
}
const glOptions={GLSyncToVblank:'Вертикальная синхронизация',GLLogMaxAniso:'Анизотропная фильтрация',GLThreadedOptimizations:'Потоковая оптимизация',GLShaderDiskCache:'Кэш шейдеров на диске',GLSharpenEnable:'Повышение резкости',GLShowGraphicsOSD:'Индикатор графики NVIDIA'}
function globalSettings(){
  const bool={'default':'По умолчанию',true:'Вкл.',false:'Выкл.'}
  return title('Параметры драйвера OpenGL',btn('resetGL','По умолчанию','link'))+
    (d.glError?info(esc(d.glError)):'')+`<div class="panel">
    ${Object.entries(glOptions).map(([k,v])=>row(v,select(k,k==='GLLogMaxAniso'?{'default':'По умолчанию',0:'Выкл.',1:'2×',2:'4×',3:'8×',4:'16×'}:bool,d.gl[k]??'default'))+(k==='GLSharpenEnable'?`<div id="amount">${row('Степень резкости',slider('GLSharpenValue',d.gl.GLSharpenValue??50))}</div>`:'')).join('')}</div>
    <div class="footer"><small>Профиль NVIDIA действует на вновь запущенные приложения OpenGL текущего пользователя.</small>
    ${btn('saveGL','Применить','primary',d.glError||!d.gpu.name?'disabled':'')}</div>`
}
function sharpen(){$('#amount').hidden=$('#GLSharpenEnable').value!=='true'}
function glValues(){
  const result={}
  for(const key in glOptions){
    const val=$('#'+key).value
    if(val!=='default')result[key]=JSON.parse(val)
  }
  if(result.GLSharpenEnable)result.GLSharpenValue=+$('#GLSharpenValue').value
  return result
}
function graphics(){
  const head=tabs(graphicsTabs)
  if(tab==='global')return head+'<div class="pad">'+globalSettings()+'</div>'
  if(!gameID)return head+'<div class="pad">'+btn('addGame','＋ Добавить игру','primary')+'</div>'
  const g=d.games.find(g=>g.id===gameID),opts=d.profiles[gameID]||{}
  const sidebar=head+`<div class="programs"><aside>${title('Игры ('+d.games.length+')',btn('addGame','＋','tool','title="Добавить игру"'))}
   ${d.games.map(s=>btn('game:'+s.id,cover(s)+`<span translate="no">${esc(s.name)}<small>${esc(sourceLabel(s))}</small></span>`,s.id===gameID?'active':'',`title="${esc(s.name)}"`)).join('')}</aside>
   <div class="gameProfile">
`
   if(g.source==='epic')return sidebar+epicProfile(g)+'</div></div>'
   return sidebar+`${profileBar(g)}
   ${title('Профиль запуска',btn('resetGame','По умолчанию','link'))}
   <div class="panel">
   ${row('Видеокарта',select('prime',{'auto':'Выбор системы','on':d.gpu.name||'NVIDIA PRIME'},opts.prime||opts.physx?'on':'auto',opts.physx?'disabled':''),'PRIME Render Offload')}
   ${scaling(opts)+gameResolution(opts)+gaming(opts,g)}
   ${row('Аппаратное ускорение PhysX',toggle('physx',opts.physx),'Для совместимых игр через Proton-CachyOS. Включает PRIME.')}
   ${row('Максимальная частота кадров',select('fps',Object.fromEntries([0,30,40,45,50,60,75,90,120,144,165,240].map(n=>[n,n?n+' кадр/с':'Без ограничения'])),opts.fps||0),'DXVK · VKD3D-Proton')}
   ${row('Вертикальная синхронизация',select('vsync',{auto:'Настройки приложения',0:'Выкл.',1:'Вкл.'},opts.vsync??'auto'),'Для OpenGL на NVIDIA')}
   ${row('Оверлей MangoHud',toggle('hud',opts.hud,!d.tools.mangohud),d.tools.mangohud?'Статистика в играх Vulkan':'MangoHud не установлен')}
   </div>
   <div class="footer"><small id="saveNote">${d.profiles[g.id]?'Профиль сохранён':'Настройки по умолчанию'}</small>${btn('saveGame','Сохранить профиль','primary')}</div>
   ${g.source==="steam"?`<div class="panel command"><h3>Подключение профиля к Steam</h3>
   <p>В Steam откройте «Свойства → Общие → Параметры запуска» игры и один раз вставьте строку целиком. В терминале %command% не работает.</p>
   <div class="cmd"><code>${esc(g.command)}</code>${tool('copyGame','copy','Скопировать команду')}</div></div>`:info('Профиль применяется при запуске игры из приложения.')}
   ${engineBox(g)}</div></div>`
}
function physx(){
  return `<div class="pad">
  ${title('Настройка PhysX')}
  <div class="physBanner"><div><h2>NVIDIA PhysX</h2><p>Аппаратное ускорение физики в совместимых играх через Proton-CachyOS</p>
  ${btn('go:graphics:programs','Выбрать игру','primary')}</div></div>
  <div class="columns"><div>${title('Компоненты')}<div class="panel">
   ${row('Графический процессор',esc(d.gpu.name||'Не найден'))+row('Библиотека CUDA',avail(d.cudaLib))+row('Proton-CachyOS · NVIDIA Libs',avail(d.proton))+row('PRIME Render Offload',btn('prime','Проверить GPU','secondary',d.tools['prime-run']?'':'disabled'))}
   <div id="primeResult"></div></div></div>
   <div>${title('Как включить ускорение')}<div class="panel prose"><ol>
   <li>В Steam выберите Proton-CachyOS в разделе совместимости игры.</li>
   <li>В «Графике» выберите игру, включите PhysX и сохраните профиль.</li>
   <li>Скопируйте команду профиля в параметры запуска Steam. В самой игре включите PhysX, если такая настройка есть.</li></ol>
   ${btn('documentation','Документация Proton-CachyOS '+icon('launch',14),'link')}</div></div></div>
   ${info('Linux-драйвер не предоставляет общего переключателя CPU / GPU для PhysX. Профиль включает PRIME и PROTON_NVIDIA_LIBS=1. Фактическое ускорение зависит от игры, версии PhysX и Proton. Проверка PRIME показывает только адаптер OpenGL.')}
   </div>`
}
function settings(){
  return `<div class="pad">${title('Настройки приложения')}<div class="panel">
   ${quickPrefs()}
   ${row('Язык интерфейса',select('language',languages,pref('lang')||'ru'))}
   ${row('Обновление показаний',select('interval',{0:'Вручную',1:'Каждую секунду',2:'Каждые 2 секунды',5:'Каждые 5 секунд',10:'Каждые 10 секунд'},pref('interval')??2),'При сворачивании окна опрос приостанавливается.')}
   ${row('Открывать при запуске',select('startPage',names,pref('startPage')||'home'))}
   ${row('Панель управления драйвером',btn('nvsettings','NVIDIA Settings '+icon('launch',16),'secondary',d.tools['nvidia-settings']?'':'disabled'))}
   ${row('Настройки дисплея KDE',btn('kde','Открыть '+icon('launch',16),'secondary',d.tools.kcmshell6?'':'disabled'))}
   </div>${title('О приложении')}<div class="panel prose"><h3>NVIDIA App Linux &nbsp; 1.5</h3>
   <p>Неофициальное приложение для Linux и KDE Plasma. Интерфейс создан по образцу NVIDIA App. NVIDIA и GeForce — товарные знаки NVIDIA Corporation.</p>
   ${btn('readme','Руководство '+icon('launch',14),'link')}</div></div>`
}
async function runAction(action){
  const [op,v,sub]=action.split(':')
  switch(op){
    case 'go':return go(v,sub)
    case 'tab':return go(page,v)
    case 'readme':return invoke(op,document.documentElement.lang)
    case 'refresh':await refresh();return say('Данные обновлены')
    case 'slide':case 'prev':case 'next':
      slide=op==='slide'?+v:(slide+(op==='prev'?2:1))%3
      $('.hero').outerHTML=hero(slide);return
    case 'game':gameID=v;return go('graphics','programs')
    case 'play':case 'epicInstall':return invoke(op,v)
    case 'filter':filter=v;return render()
    case 'addGame':return addWindow(null,v==='epic'?selectedGame().name:'')
    case 'editLocal':return addWindow(selectedGame())
    case 'browse':return browse(v)
    case 'clearPrefix':draft.name=$('#gameName').value;draft.prefix='';return gameForm()
    case 'storeLocal':case 'removeLocal':return storeLocal(op==='removeLocal')
    case 'closeGame':return $('#gameModal').close()
    case 'updates':case 'installDialog':case 'install':return driverAction(op)
    case 'closeDriver':return $('#driverModal').close()
    case 'record':case 'stop':case 'clip':case 'pause':case 'reloadClips':return recAction(op)
    case 'video':case 'videos':{const error=await invoke(op,op==='video'?cap.clips[+v].name:null);if(error)say(error,true);return}
    case 'monitor':monitor=+v;render();return
    case 'custom':return customDialog(v)
    case 'virtualAdd':case 'virtualRemove':return virtualAction(op,+v)
    case 'dismissCustom':return $('#customModal').close()
    case 'preset':{
      const [width,height]=v.split('×')
      $('#customW').value=width;$('#customH').value=height
      $('#customError').textContent=''
      return
    }
    case 'addMode':case 'removeMode':return customAction(op,+v)
    case 'resetDisplay':return render()
    case 'applyDisplay':return applyDisplay()
    case 'engineInstall':case 'engineApply':case 'engineRemove':return changeEngine(op)
    case 'boost':case 'stock':case 'fan':case 'power':return adjustHardware(op)
    case 'systemPower':
      d[op]=await invoke(op,$('#'+op).value)
      render();return say('Режим питания применён')
    case 'saveGL':
      d.gl=await invoke('gl',glValues());render();return say('Профиль OpenGL применён')
    case 'resetGL':
      for(const k in glOptions)$('#'+k).value='default'
      $('#GLSharpenValue').value=50;$('#GLSharpenValue + output').textContent='50%';sharpen();return
    case 'resetGame':
      for(const field of ['api','queue','cache','profileVRR'])$('#'+field).selectedIndex=0
      $('#filter').value='off';$('#ratio').value=77;$('#sharp').value=60;$('#sharp').dispatchEvent(new Event('input',{bubbles:true}));updateScaling($('#filter'));
      $('#nativeModes').checked=false;$('#gameCustom').checked=false;$('#gameSizing').hidden=true
      $('#physx').checked=false;$('#hud').checked=false;$('#fps').value='0';$('#vsync').value='auto';$('#prime').disabled=false;$('#prime').value='auto';$('#saveNote').textContent='Изменения не сохранены';return
    case 'saveGame':
      d.profiles=await invoke('profile',{id:gameID,values:{...scalingValue(),advanced:gamingValue(),nativeModes:$('#nativeModes').checked,...($('#gameCustom').checked?{resolution:getPixels('game')}:{}),prime:$('#prime').value==='on',physx:$('#physx').checked,hud:$('#hud').checked,fps:+$('#fps').value,vsync:$('#vsync').value}})
      render();$('.command')?.scrollIntoView({block:'nearest'});return say(selectedGame().source==='steam'?'Профиль сохранён. Проверьте параметры запуска Steam.':'Профиль сохранён')
    case 'copyGame':
      await invoke('copy',d.games.find(g=>g.id===gameID).command);return say('Вставьте в Steam → Свойства игры → Параметры запуска')
    case 'copyRig':await invoke('copy',$('.columns').innerText);return say('Сведения скопированы')
    case 'prime':{
      const gpu=await invoke('prime')
      if($('#primeResult'))$('#primeResult').innerHTML=info('OpenGL · '+esc(gpu))
      return
    }
    default:return invoke(op)
  }
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-act]')
  if(!b||b.disabled)return
  const op=b.dataset.act
  if(['close','min','max','undo','keep'].includes(op)){invoke(op).catch(failure);return}
  if(busy)return
  if(['prime','updates','install'].includes(op)){
    if(b.classList.contains('waiting'))return
    b.classList.add('waiting')
    try{await runAction(op)}catch(e){failure(e)}
    finally{b.classList.remove('waiting')}
    return
  }
  busy=true;b.classList.add('waiting')
  try{await runAction(op)}catch(e){failure(e)}
  finally{busy=false;b.classList.remove('waiting')}
})
document.addEventListener('input',e=>{
  if(e.target.type==='range')e.target.nextElementSibling.textContent=e.target.value+'%'
})
document.addEventListener('change',e=>{
  const t=e.target
  if(t.id==='resolution')modeOptions()
  updateScaling(t)
  if(t.id==='gameCustom'){$('#gameSizing').hidden=!t.checked;if(t.checked)$('#nativeModes').checked=false}
  if(t.id==='nativeModes'&&t.checked){$('#gameCustom').checked=false;$('#gameSizing').hidden=true}
  if($('#applyDisplay'))$('#applyDisplay').disabled=!Object.keys(displaySettings().settings).length
  if(t.id==='GLSharpenEnable')sharpen()
  if(t.id==='power'||t.id==='systemPower')$(`[data-act="${t.id}"]`).disabled=t.value===d[t.id]
  if(t.id==='physx'){
    if(t.checked){
      $('#prime').dataset.previous=$('#prime').value
      $('#prime').value='on'
    }else if($('#prime').dataset.previous)$('#prime').value=$('#prime').dataset.previous
    $('#prime').disabled=t.checked
  }
  if($('#saveNote')&&t.closest('.gameProfile'))$('#saveNote').textContent='Изменения не сохранены'
  if(['interval','startPage'].includes(t.id)){localStorage.setItem(t.id,t.value);schedule();say('Настройки сохранены')}
})
document.addEventListener('visibilitychange',()=>{if(d)schedule()})
window.addEventListener('resize',()=>{if(d)draw()})
page=Object.hasOwn(names,pref('startPage'))?pref('startPage'):'home'
tab=page==='system'?'display':page==='graphics'?'programs':''
configurePanel().catch(failure)
if(pref('keysOn')==='1')invoke('shortcuts',true).then(value=>{keysOn=value}).catch(failure)
refresh().catch(failure)

