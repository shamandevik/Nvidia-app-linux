const el=id=>document.getElementById(id)
for(const b of document.querySelectorAll('button[id]'))b.onclick=()=>quick.action(b.id)
document.querySelector('form').onsubmit=e=>{e.preventDefault();quick.action('browse',el('address').value.trim())}
document.onkeydown=e=>{if(e.key==='Escape')quick.action(el('back').disabled?'close':'back')}
quick.listen(({phase,replay,locale,url,browser,error,options,keys})=>{
  const t=(ru,en,es,uk)=>({ru,en,es,uk}[locale]||en)
  const idle=phase==='idle',paused=phase==='paused'
  document.body.classList.toggle('live',!idle)
  document.querySelector('main').hidden=browser
  el('back').disabled=!browser
  if(document.activeElement!==el('address'))el('address').value=url
  el('address').placeholder=t('Открыть сайт · HTTPS','Open website · HTTPS','Abrir sitio · HTTPS','Відкрити сайт · HTTPS')
  el('status').textContent=error||(idle?t('Готово к записи','Ready to record','Listo para grabar','Готово до запису'):phase==='waiting'?t('Выберите источник','Choose a source','Elige la fuente','Виберіть джерело'):paused?t('Пауза','Paused','En pausa','Пауза'):replay?t('Повтор включён','Replay enabled','Repetición activa','Повтор увімкнено'):t('Идёт запись','Recording','Grabando','Запис'))
  el('detail').textContent=[options.codec?.toUpperCase(),options.width?options.width+' × '+options.height:null,options.fps+' FPS',options.replay?options.replay+' s':null].filter(Boolean).join('   ·   ')
  el('start').textContent=(idle?(replay?t('Включить повтор','Enable replay','Activar repetición','Увімкнути повтор'):t('Начать запись','Start recording','Grabar','Почати запис')):t('Остановить','Stop','Detener','Зупинити'))
  el('start').disabled=phase==='stopping'
  el('pause').hidden=replay||!['active','paused'].includes(phase)
  el('pause').textContent=paused?t('Продолжить','Resume','Continuar','Продовжити'):t('Пауза','Pause','Pausa','Пауза')
  el('clip').textContent=t('Сохранить повтор','Save replay','Guardar repetición','Зберегти повтор')
  el('clip').disabled=!replay||phase!=='active'
  el('record').textContent=t('Параметры записи','Recording settings','Ajustes de grabación','Параметри запису')
  el('settings').textContent=t('Настройки приложения','App settings','Ajustes de aplicación','Параметри програми')
  el('home').textContent=t('Главная','Home','Inicio','Головна')

  for(const [key,name] of Object.entries({start:'record',pause:'play',clip:'refresh',record:'graphics',settings:'settings',home:'home'})){
    el(key).insertAdjacentHTML('afterbegin',icon(name,20))
    if(keys&&['start','clip'].includes(key))el(key).insertAdjacentHTML('beforeend','<small>Alt + '+(key==='start'?'F9':'F10')+'</small>')
  }
})
