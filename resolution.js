// User-defined display timings and per-game virtual resolutions.
function pixels(id,label,value,min){
  return `<label>${label}<span class="inputWrap"><input id="${id}" type="number" step="1" min="${min}" max="16384" required value="${value}"><span>пикс.</span></span></label>`
}
function customDialog(scope='games'){
  if(scope==='games')return virtualDialog()
  const o=d.displays[monitor],m=current(o)
  const list=(o.custom||[]).map((v,i)=>{
    const active=m.size.width===v.width&&m.size.height===v.height&&Math.abs(m.refreshRate-v.hz)<.006
    return row(`${v.width} × ${v.height} &nbsp; · &nbsp; ${freq(v.hz)}`,active?'<small>Используется</small>':btn('removeMode:'+i,'Удалить','link'))
  }).join('')
  const modal=$('#customModal')
  modal.innerHTML=`<div class="customHead">${icon('screen',24)}<h2>Своё разрешение</h2>${btn('dismissCustom','✕','tool','aria-label="Закрыть"')}</div>
    ${modeTabs('desktop')}<div class="customBody">
    <small>${esc(o.model||o.name)} &nbsp; · &nbsp; Сейчас ${size(m)} при ${freq(m.refreshRate)}</small>
    <div class="customGrid">
    ${pixels('customW','Ширина',m.size.width,320)}${pixels('customH','Высота',m.size.height,200)}
    <label>Частота обновления<span class="inputWrap"><input id="customHz" type="text" inputmode="decimal" value="${Math.round(m.refreshRate)}"><span>Гц</span></span></label>
    <label>Тайминги${select('blanking',{reduced:'CVT с уменьшенным гашением',full:'Стандартные CVT'},'reduced')}</label>
    </div>
    <div class="quickModes"><small>Шаблоны</small>${['1024×768','1152×720','1280×960','1280×720'].map(s=>btn('preset:'+s,s,'secondary')).join('')}</div>
    ${info('KDE добавит режим в список. Чтобы переключить экран, нажмите «Применить» и подтвердите выбор за 15 секунд.')}
    ${list?'<h3>Добавленные режимы</h3>'+list:''}
    <div id="customError" role="alert"></div>
    <div class="buttons">${btn('dismissCustom','Отмена','secondary')}${btn('addMode','Добавить','primary')}</div></div>`
  if(!modal.open)modal.showModal()
  $('#customW').select()
}
function getPixels(prefix){
  const w=$('#'+prefix+'W'),h=$('#'+prefix+'H')
  if(!w.checkValidity()||!h.checkValidity()){
    const item=!w.checkValidity()?w:h
    item.focus()
    throw Error(`Введите целое число от ${item.min} до 16384 в поле «${item===w?'Ширина':'Высота'}».`)
  }
  return {width:+w.value,height:+h.value}
}
async function customAction(op,index){
  const modal=$('#customModal')
  const o=d.displays[monitor]
  const data={name:o.name}
  const pending=displaySettings().settings
  const oldMode=o.modes.find(x=>x.id===pending.mode)
  $('#customError').textContent=''
  try{
    if(op==='addMode'){
      Object.assign(data,getPixels('custom'))
      const hz=$('#customHz').value.trim().replace(',','.')
      if(!/^\d{1,4}(\.\d{1,3})?$/.test(hz)||+hz<10||+hz>1000){
        $('#customHz').focus()
        throw Error('Введите частоту от 10 до 1000 Гц, например 59,94.')
      }
      data.millihertz=Math.round(+hz*1000)
      data.blanking=$('#blanking').value
    }else{
      data.target=o.custom[index]
      const b=modal.querySelector(`[data-act="removeMode:${index}"]`)
      if(!b.dataset.confirm){
        b.dataset.confirm='yes'
        b.textContent='Подтвердить удаление'
        return
      }
    }
    const result=await invoke(op,data)
    d.displays=result.displays
    monitor=d.displays.findIndex(dev=>dev.name===o.name)
    const fresh=d.displays[monitor]
    const chosen=result.selected?fresh.modes.find(m=>m.id===result.selected):
      fresh.modes.find(m=>oldMode&&size(m)===size(oldMode)&&freq(m.refreshRate)===freq(oldMode.refreshRate))
    render()
    if(chosen){
      $('#resolution').value=size(chosen)
      modeOptions()
      $('#rate').value=chosen.id
    }
    if(pending.scale)$('#scale').value=pending.scale
    if(pending.rotation)$(`input[name=rot][value="${pending.rotation}"]`).checked=true
    if(pending.brightness!=null&&$('#brightness')){
      $('#brightness').value=pending.brightness
      $('#brightness').dispatchEvent(new Event('input',{bubbles:true}))
    }
    $('#applyDisplay').disabled=!Object.keys(displaySettings().settings).length
    if(op==='removeMode'){
      if(modal.open)customDialog('desktop')
    }else{
      modal.close()
      $('#applyDisplay').scrollIntoView({block:'nearest'})
      say(`Добавлено ${size(chosen)} · ${freq(chosen.refreshRate)}. Нажмите «Применить».`)
    }
  }catch(e){
    if(!modal.open)throw e
    $('#customError').textContent=e.message.replace(/^.*?Error: /,'')
  }
}
function gameResolution(opts){
  const res=opts.resolution
  const enabled=d.nativeAvailable
  return row('Разрешения в меню игры',btn('custom', 'Изменить список', 'link')+toggle('nativeModes',opts.nativeModes,!d.nativeAvailable&&!opts.nativeModes),d.nativeAvailable?'<span id="modeListHint">'+menuSummary()+'</span>':'Нужны Wayland, xwayland-satellite, xauth и xrandr')+row('Разрешение для одной игры',toggle('gameCustom',!!res,!enabled&&!res),
    enabled?'Добавляет один размер в меню игры вместо общего списка':'Нужны Wayland, xwayland-satellite, xauth и xrandr')+
    `<div id="gameSizing" ${res?'':'hidden'}><div class="customGrid">
      ${pixels('gameW','Ширина',res?.width??1280,320)}${pixels('gameH','Высота',res?.height??720,200)}
    </div></div>`
}


function modeTabs(scope){
  return `<div class="tabs modeTabs">${btn('custom:games','В меню игр',scope==='games'?'active':'')}${btn('custom:desktop','Рабочий стол KDE',scope==='desktop'?'active':'',d.displays[monitor]?.custom&&page==='system'?'':'hidden style="display:none"')}</div>`
}
const virtualLabel=mode=>`${mode.width} × ${mode.height}`
function menuSummary(){
  const labels=d.virtualModes.map(virtualLabel)
  return labels.length?labels.slice(0,3).join(' · ')+(labels.length>3?' и ещё '+(labels.length-3):''):'Список пока пуст'
}
function virtualDialog(message=''){
  const modal=$('#customModal')
  const labels=d.virtualModes.map(virtualLabel)
  const list=d.virtualModes.map((m,i)=>{
    const ratio=m.width/m.height
    const aspect=Math.abs(ratio-4/3)<0.001?'4:3':Math.abs(ratio-16/9)<0.002?'16:9':Math.abs(ratio-1.6)<.002?'16:10':ratio.toFixed(3).replace('.',',')+':1'
    return row(virtualLabel(m),`<small>${aspect}</small>`+btn('virtualRemove:'+i,'Удалить','link'))
  }).join('')
  const profiles=d.games.filter(g=>d.profiles[g.id]?.nativeModes).map(g=>esc(g.name))
  const presets=['1366×1024','1368×1026','1280×960','1152×864']
  const next=presets.find(s=>!labels.includes(s.replace('×',' × ')))||'1024×768'
  const [w,h]=next.split('×')
  modal.innerHTML=`<div class="customHead">${icon('screen',24)}<h2>Своё разрешение</h2>${btn('dismissCustom','✕','tool','aria-label="Закрыть"')}</div>
    ${modeTabs('games')}<div class="customBody">
    <small>${profiles.length?'Игровые профили · '+profiles.join(', '):'Подключите профиль в разделе «Графика → Разрешения в меню игры».'}</small>
    <div class="customGrid">${pixels('customW','Ширина',w,320)}${pixels('customH','Высота',h,200)}</div>
    <div class="quickModes"><small>Шаблоны</small>${presets.map(s=>btn('preset:'+s,s,'secondary')).join('')}</div>
    ${info('После перезапуска игры выберите разрешение в полноэкранном режиме. Рабочий стол и текущие настройки игры сохранятся.')}
    <h3>Дополнительные разрешения</h3>
    <div class="modeChoices">${list||'<small>Пока нет добавленных разрешений</small>'}</div>
    <div id="customError" role="alert"></div>
    <div class="buttons"><small class="savedMode" role="status">${esc(message)}</small>${btn('dismissCustom','Готово','secondary')}${btn('virtualAdd','Добавить','primary')}</div>
    </div>`
  if(!modal.open)modal.showModal()
  $('#customW').select()
}
async function virtualAction(op,index){
  try{
    const remove=op==='virtualRemove'
    const target=remove?d.virtualModes[index]:getPixels('custom')
    if(remove){
      const b=$(`[data-act="virtualRemove:${index}"]`)
      if(!b.dataset.confirm){
        b.dataset.confirm='yes'
        b.textContent='Подтвердить удаление'
        return
      }
    }
    d.virtualModes=await invoke('editModes',{...target,remove})
    if($('#modeListHint'))$('#modeListHint').textContent=menuSummary()
    if($('#customModal').open)virtualDialog((remove?'Удалено ':'Добавлено ')+virtualLabel(target))
  }catch(e){
    $('#customError').textContent=e.message.replace(/^.*?Error: /,'')
  }
}

