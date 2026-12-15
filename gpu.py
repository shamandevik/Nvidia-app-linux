#!/usr/bin/env python3
"""Read hardware state and apply validated, user-selected Linux settings."""
from pathlib import Path
import json, os, platform, re, select, shutil, subprocess, sys, tempfile, time

sys.dont_write_bytecode=True
import library as catalog, drivers, engines, tuning
HOME = Path.home()
CONFIG = Path(os.environ.get('XDG_CONFIG_HOME') or HOME/'.config')/'nv-linux'
GLFILE = HOME/'.nv/nvidia-application-profiles-rc.d/nv-linux' 
STEAM = [HOME/'.local/share/Steam', HOME/'.steam/steam', HOME/'.var/app/com.valvesoftware.Steam/.local/share/Steam']
KEYS = {'GLSyncToVblank': bool, 'GLShaderDiskCache': bool, 'GLThreadedOptimizations': bool,
        'GLLogMaxAniso': int, 'GLSharpenEnable': bool, 'GLSharpenValue': int, 'GLShowGraphicsOSD': bool}
ROT = {1:'none',2:'left',4:'inverted',8:'right',16:'flipped',32:'flipped90',64:'flipped180',128:'flipped270'}

def run(*cmd, optional=False,timeout=6):
    try:
        proc=subprocess.run(cmd,capture_output=True,text=True,timeout=timeout,env={**os.environ,'LC_ALL':'C.UTF-8'})
        if proc.returncode or 'ERROR:' in proc.stderr:
            raise RuntimeError((proc.stderr or proc.stdout or cmd[0]+' завершился с ошибкой').strip()[:450])
        return proc.stdout.strip()
    except (OSError,RuntimeError,subprocess.TimeoutExpired):
        if optional:return ''
        raise

def read(path):
    try:return Path(path).read_text(errors='replace').strip()
    except OSError:return ''

def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile('w',dir=path.parent,delete=False) as f:
        json.dump(data,f,ensure_ascii=False,indent=2)
    os.replace(f.name,path)

def require(cond,msg='Недопустимое значение параметра'):
    if not cond: raise ValueError(msg)

def metrics():
    fields='index,name,driver_version,pci.bus_id,temperature.gpu,utilization.gpu,utilization.memory,memory.used,memory.total,clocks.gr,clocks.mem,clocks.max.gr,clocks.max.mem,pstate,power.draw,fan.speed,compute_cap,vbios_version,pcie.link.gen.max,pcie.link.width.max'
    names='index name driver bus temp load bandwidth used total clock memClock maxClock maxMem state watts fan cuda bios gen lanes'.split()
    try:line=run('nvidia-smi','--query-gpu='+fields,'--format=csv,noheader,nounits').splitlines()[0]
    except (RuntimeError,IndexError):
        # Older drivers reject the entire query for one unsupported field (e.g. compute_cap).
        fields=','.join(fields.split(',')[:14])
        line=run('nvidia-smi','--query-gpu='+fields,'--format=csv,noheader,nounits').splitlines()[0]
    values=[v.strip() if 'N/A' not in v and 'Not Supported' not in v else None for v in line.split(',')]
    return dict(zip(names,values))

def nv(attr):return run('nvidia-settings','-t','-q','[gpu:0]/'+attr,optional=True)

def get_gl():
    if not GLFILE.exists():return {}
    data=json.loads(GLFILE.read_text())
    require(data['rules']==[{'pattern':[],'profile':'NVLinuxGlobal'}] and len(data['profiles'])==1 and data['profiles'][0]['name']=='NVLinuxGlobal','Файл профилей изменён другой программой')
    return {i['k']:i['v'] for i in data['profiles'][0]['settings']}

def set_gl(values):
    get_gl()
    for k,v in values.items():
        require(k in KEYS and type(v)==KEYS[k])
        if type(v)==int: require(0<=v<=(4 if k=='GLLogMaxAniso' else 100))
    if values:
        save(GLFILE,{'rules':[{'pattern':[],'profile':'NVLinuxGlobal'}],
              'profiles':[{'name':'NVLinuxGlobal','settings':[{'k':k,'v':v} for k,v in values.items()]}]})
    else:GLFILE.unlink(missing_ok=True)
    return get_gl()

def custom_lists(text):
    # KScreen's JSON currently omits the separate indices for removeCustomMode.
    result={}
    name=None
    for raw in re.sub(r'\x1b\[[0-9;]*m','',text).splitlines():
        line=raw.strip()
        if line.startswith('Output:'):
            name=line.split()[2]
            continue
        if name and line.startswith('Custom modes:'):
            result[name]=[]
        elif name in result:
            m=re.fullmatch(r'(\d+):\s*(\d+)x(\d+)@([0-9.]+)(?: \(reduced blanking\))?',line)
            if not m:
                name=None
                continue
            i,w,h,hz=m.groups()
            result[name].append(dict(index=int(i),width=int(w),height=int(h),hz=float(hz)))
    return result

def screens():
    devices=[]
    report=run('kscreen-doctor','-o',optional=True)
    custom=custom_lists(report)
    vrr={}
    for block in re.split(r'Output:\s+\d+\s+',re.sub(r'\x1b\[[0-9;]*m','',report))[1:]:
        found=re.search(r'Vrr:\s+(automatic|always|never)\b',block,re.I)
        if found:vrr[block.split()[0]]=found.group(1).lower()
    for o in json.loads(run('kscreen-doctor','-j'))['outputs']:
        if not (o['connected'] and o['enabled']):continue
        name=o['name']
        if not re.fullmatch(r'[A-Za-z0-9_-]+',name):continue
        o['custom']=custom.get(name)
        o['vrrpolicy']=vrr.get(name)
        o['vendor']=''
        for conn in Path('/sys/class/drm').glob('card*-'+name):
            o['vendor']={'0x8086':'Intel','0x10de':'NVIDIA','0x1002':'AMD'}.get(read(conn/'device/vendor'),'')
            if not o['vendor']:o['vendor']={'0x8086':'Intel','0x10de':'NVIDIA','0x1002':'AMD'}.get(read(conn/'device/device/vendor'),'')
            try:
                edid=(conn/'edid').read_bytes()
                for pos in range(54,126,18):
                    if edid[pos:pos+4] in (b'\x00\x00\x00\xfc',b'\x00\x00\x00\xfe'):
                        s=edid[pos+5:pos+18].decode('ascii','ignore').strip()
                        if s:o['model']=s
            except OSError:pass
        devices.append(o)
    return devices

def dimensions(w,h):
    require(type(w) is int and 320<=w<=16384 and type(h) is int and 200<=h<=16384,
            'Введите целую ширину от 320 до 16384 и высоту от 200 до 16384 пикселей.')

def mode_matches(mode,custom):
    return (mode['size']['width']==custom['width'] and mode['size']['height']==custom['height']
            and abs(mode['refreshRate']-custom['hz'])<.006)

def screen_by_name(devices,name):
    o=next((dev for dev in devices if dev['name']==name),None)
    require(o,'Дисплей отключён. Обновите список.')
    return o

def change_custom(data,remove=False):
    before=screen_by_name(screens(),data['name'])
    modes=before['custom']
    require(modes is not None,'Эта версия KScreen не поддерживает пользовательские разрешения.')
    prefix=f"output.{before['name']}."
    if remove:
        target=next((c for c in modes if c==data['target']),None)
        require(target is not None,'Список режимов изменился. Обновите данные.')
        active=next(m for m in before['modes'] if m['id']==before['currentModeId'])
        require(not mode_matches(active,target),'Сначала переключитесь на другое разрешение.')
        arg=prefix+f"removeCustomMode.{target['index']}"
    else:
        w,h,mhz,blank=[data.get(k) for k in ('width','height','millihertz','blanking')]
        dimensions(w,h)
        require(type(mhz) is int and 10000<=mhz<=1000000,'Укажите частоту от 10 до 1000 Гц.')
        require(blank in ('reduced','full'))
        require(not any(mode_matches(m,dict(width=w,height=h,hz=mhz/1000)) for m in before['modes']),
                'Этот режим уже есть в списке разрешений.')
        arg=prefix+f'addCustomMode.{w}.{h}.{mhz}.{blank}'
    message=run('kscreen-doctor',arg)
    if 'applying config failed' in message.lower():
        raise ValueError('KDE отклонил изменение. '+message[:240])
    for attempt in range(3):
        time.sleep(.15)
        devices=screens()
        after=screen_by_name(devices,before['name'])
        updated=after['custom']
        if updated is None:continue
        if remove:
            expected=[(c['width'],c['height'],c['hz']) for c in modes if c!=target]
            if [(c['width'],c['height'],c['hz']) for c in updated]==expected:
                return {'displays':devices}
        else:
            # CVT can round both the pixel width and the actual refresh rate.
            added=[c for c in updated if not any((c['width'],c['height'],c['hz'])==
                    (old['width'],old['height'],old['hz']) for old in modes)]
            if len(added)==1 and len(updated)==len(modes)+1:
                found=next((m for m in after['modes'] if mode_matches(m,added[0])),None)
                if found:return {'displays':devices,'selected':found['id']}
    raise ValueError('KDE не подтвердил удаление режима.' if remove else
                     'Режим не появился в KScreen. Проверьте размеры, частоту и наличие такого режима. Для игры можно задать разрешение в «Графике».')

def display_args(o,change):
    fields={'mode':str(o['currentModeId']),'scale':o['scale'],'rotation':ROT[o['rotation']]}
    if 'brightness' in o:fields['brightness']=round(o['brightness']*100)
    allowed={'mode':[str(m['id']) for m in o['modes']], 'scale':[i/100 for i in range(75,201,5)],
             'rotation':list(ROT.values())[:4], 'brightness':range(10,101)}
    if o.get('vrrpolicy'):
        fields['vrrpolicy']=o['vrrpolicy']
        allowed['vrrpolicy']=['automatic','always','never']
    apply,undo=[],[]
    for k,v in change.items():
        require(k in fields)
        if v==fields[k]:continue
        require(v in allowed[k] and type(v)!=bool)
        prefix=f"output.{o['name']}.{k}."
        apply.append(prefix+str(v))
        undo.append(prefix+str(fields[k]))
    require(apply,'Параметры экрана не изменились')
    return apply,undo

def emit(data):print(json.dumps(data,ensure_ascii=False),flush=True)

def display_guard(data):
    # A separate process restores the display even if Electron quits or crashes.
    def current():
        return screen_by_name(screens(),data['name'])
    before=current()
    if 'mode' in data['settings'] and 'expected' in data:
        require(any(m['id']==data['settings']['mode'] and m==data['expected'] for m in before['modes']),
                'Список режимов изменился. Обновите данные.')
    apply,undo=display_args(before,data['settings'])
    keep=False
    try:
        run('kscreen-doctor',*apply)
        time.sleep(.45)
        o=current()
        actual={'mode':str(o['currentModeId']),'scale':o['scale'],'rotation':ROT[o['rotation']],'brightness':round(o.get('brightness',1)*100)}
        actual['vrrpolicy']=o.get('vrrpolicy')
        for k,v in data['settings'].items():
            if k=='scale':require(abs(actual[k]-v)<.02,'KDE не применил масштаб')
            else:require(actual[k]==v,'KDE не применил параметр '+k)
        emit({'preview':True})
        if select.select([sys.stdin],[],[],15)[0]:
            keep=sys.stdin.readline().strip()=='keep'
    finally:
        if not keep:run('kscreen-doctor',*undo)
    return {'kept':keep}

def library():
    games={}
    for root in STEAM:
        if not root.is_dir():continue
        libs=[root]+[Path(p) for p in re.findall(r'"path"\s+"([^"]+)"',read(root/'steamapps/libraryfolders.vdf'))]
        for lib in set(libs):
            for manifest in (lib/'steamapps').glob('appmanifest_*.acf'):
                vals=dict(re.findall(r'"(appid|name|installdir|LastPlayed|StateFlags)"\s+"([^"]+)"',read(manifest)))
                appid=vals.get('appid','')
                name=vals.get('name','')
                if name=='appid_'+appid:name=vals.get('installdir',name)
                if not appid.isdigit() or not name or not int(vals.get('StateFlags',0))&4:continue
                if re.match(r'Proton( |$)|Steam Linux Runtime|Steamworks Common|SteamVR|Steam Runtime',name):continue
                folder=root/'appcache/librarycache'/appid
                cover=next((str(p) for pat in ('library_header.jpg','header.jpg','*/header.jpg','library_hero.jpg','library_600x900.jpg')
                            for p in folder.glob(pat) if p.is_file()),'')
                games[appid]={'folder':str(lib/'steamapps/common'/vals.get('installdir','')),'id':appid,'name':name,'cover':cover,'time':int(vals.get('LastPlayed',0))}
        break
    for g in games.values():g['source']='steam'
    epic=Path(os.environ.get('XDG_DATA_HOME') or HOME/'.local/share')/'com.epicgames.eglv2/cache/prod'
    return catalog.local_games(CONFIG)+sorted(games.values(),key=lambda g:-g['time'])+catalog.epic_games(epic)

def mode_name(mode):
    require(isinstance(mode,dict))
    w,h=mode.get('width'),mode.get('height')
    dimensions(w,h)
    require(max(w,h)<=8192,'Для игр максимальный размер стороны — 8192 пикселя.')
    return f'{w}x{h}'

def virtual_modes():
    entries=json.loads(read(CONFIG/'native-modes.json') or '[]')
    require(type(entries) is list and len(entries)<=32)
    for entry in entries:mode_name(entry)
    return entries

def edit_modes(data):
    entries=virtual_modes()
    name=mode_name(data)
    if data.get('remove') is True:
        entries=[m for m in entries if mode_name(m)!=name]
    else:
        require(not any(mode_name(m)==name for m in entries),'Такое разрешение уже добавлено.')
        require(len(entries)<32,'Можно добавить до 32 разрешений.')
        entries.append(dict(width=data['width'],height=data['height']))
    save(CONFIG/'native-modes.json',entries)
    return entries

def game_env(values):
    env={}
    require(set(values)<=set(['prime','hud','physx','fps','vsync','resolution','nativeModes','upscale','advanced']))
    require(not (values.get('nativeModes') and 'resolution' in values),'Выберите один способ настройки разрешения.')
    if 'upscale' in values:
        require('resolution' not in values and not values.get('nativeModes'),'Выберите один способ настройки разрешения.')
    if 'resolution' in values:mode_name(values['resolution'])
    if 'upscale' in values:env.update(scaling_env(values['upscale']))
    for k in ('prime','hud','physx','nativeModes'):require(type(values.get(k,False))==bool)
    fps=values.get('fps',0)
    require(fps in [0,30,40,45,50,60,75,90,120,144,165,240])
    if fps:env.update(DXVK_FRAME_RATE=str(fps),VKD3D_FRAME_RATE=str(fps))
    vs=values.get('vsync','auto')
    require(vs in ['auto','0','1'])
    if vs!='auto':env['__GL_SYNC_TO_VBLANK']=vs
    if values.get('prime') or values.get('physx'):
        env.update(__NV_PRIME_RENDER_OFFLOAD='1',__VK_LAYER_NV_optimus='NVIDIA_only',__GLX_VENDOR_LIBRARY_NAME='nvidia')
    if values.get('physx'):env['PROTON_NVIDIA_LIBS']='1'
    tuning.game_options(values.get('advanced',{}),env)
    if values.get('hud'):env['MANGOHUD']='1'
    return env

LAYER=Path(__file__).resolve().parent/'runtime/fsr'
def vulkan_fsr_available():
    return (LAYER/'libradiant_layer.so').is_file() and (LAYER/'radiant.json').is_file()

def scaling_env(up):
    require(isinstance(up,dict))
    w,h,percent,sharp,mode=[up.get(k) for k in ('width','height','percent','sharp','filter')]
    dimensions(w,h)
    require(type(percent) is int and percent in (50,59,67,77,85) and type(sharp) is int and 0<=sharp<=100)
    # Do not silently enable a new Vulkan layer when opening profiles from 1.3.
    if mode in ('fsr','nis'):return {}
    require(mode in ('wine-fsr','vulkan-fsr'))
    if mode=='wine-fsr':
        x,y=[((v*percent+100)//200)*2 for v in (w,h)]
        require(320<=x<w and 200<=y<h)
        return dict(WINE_FULLSCREEN_FSR='1',WINE_FULLSCREEN_FSR_CUSTOM_MODE=f'{x}x{y}',
                    WINE_FULLSCREEN_FSR_STRENGTH=str(5-(sharp+10)//20),
                    PROTON_ENABLE_WAYLAND='0',PROTON_USE_WAYLAND='0')
    if not vulkan_fsr_available():return {}
    # Scope the explicit Vulkan layer to this one child. Leave other layers intact.
    key='VK_LAYER_PATH' if os.environ.get('VK_LAYER_PATH') else 'VK_ADD_LAYER_PATH'
    def add(key,entry):
        return os.pathsep.join(dict.fromkeys([entry]+[s for s in os.getenv(key,'').split(os.pathsep) if s]))
    return {key:add(key,str(LAYER)),'VK_INSTANCE_LAYERS':add('VK_INSTANCE_LAYERS','VK_LAYER_RADIANT_upscale'),
            'NVLINUX_FSR':'1','RADIANT_SCALE':f'{percent/100:.2f}','RADIANT_MODE':'scale',
            'RADIANT_BACKEND':'fsr1','RADIANT_SHARPNESS':f'{(100-sharp)/50:.2f}',
            'RADIANT_DISPLAY':f'{w}x{h}'}

def game_command(args,env):
    # The Steam container sets its own layer search paths on entry.
    if env.get('NVLINUX_FSR')=='1':
        for i,arg in enumerate(args):
            tool=Path(arg)
            if tool.name not in ('_v2-entry-point','run','run-in-sniper') or not tool.parent.name.startswith('SteamLinuxRuntime'):
                continue
            if '--' not in args[i+1:]:break
            boundary=args.index('--',i+1)+1
            if boundary>=len(args):break
            keys=[key for key in env if key.startswith(('VK_ADD_LAYER_PATH','VK_LAYER_PATH','VK_INSTANCE_LAYERS','RADIANT_','NVLINUX_'))]
            inner=['/usr/bin/env']+[key+'='+env.pop(key) for key in keys]
            return args[:boundary]+inner+args[boundary:]
    return args

def games_config():return json.loads(read(CONFIG/'games.json') or '{}')

def game_save(data):
    games=games_config()
    appid=data['id']
    require(appid in [g['id'] for g in library() if g.get('source')!='epic'])
    settings=data['values']
    env=game_env(settings)
    if 'upscale' in settings:
        require(appid not in engines.database(CONFIG),'Сначала отключите OptiScaler')
        require(settings['upscale'].get('filter') in ('wine-fsr','vulkan-fsr'))
        if settings['upscale']['filter']=='vulkan-fsr':require(vulkan_fsr_available(),'FSR Vulkan недоступен')
    if env or 'upscale' in settings or 'resolution' in settings or settings.get('nativeModes'):games[appid]=settings
    else:games.pop(appid,None)
    save(CONFIG/'games.json',games)
    return games

def edit_game(data):
    require(data.get('id') not in engines.database(CONFIG),'Сначала отключите OptiScaler в профиле')
    ident=catalog.edit(CONFIG,save,data)
    if ident is None:
        games=games_config()
        if games.pop(data['id'],None)!=None:save(CONFIG/'games.json',games)
    return ident

def local_run(ident):
    game=next((g for g in catalog.local_games(CONFIG) if g['id']==ident),None)
    require(game,'Игра не найдена')
    cmd,env=catalog.local_command(game,CONFIG)
    if 'WINEPREFIX' in env:Path(env['WINEPREFIX']).mkdir(parents=True,exist_ok=True)
    os.chdir(Path(game['path']).parent)
    os.environ.update(env)
    engine_env(ident)
    return execute(cmd,games_config().get(ident,{}))

def snapshot():
    info={'engines':engines.database(CONFIG),'enginesReady':engines.ready(),
        'tuning':tuning.status(run),'module':read('/proc/driver/nvidia/version').split('\n')[0],
        'zink':Path('/usr/lib/dri/zink_dri.so').exists(),
        'virtualModes':virtual_modes(),'vulkanFSR':vulkan_fsr_available(),'nativeAvailable':bool(os.environ.get('WAYLAND_DISPLAY') and
          all(shutil.which(x) for x in ('xwayland-satellite','xauth','xrandr')) and
          os.access(Path(__file__).resolve().parent/'runtime/Xwayland',os.X_OK)),
        'games':library(),'profiles':games_config(),'runners':catalog.runners(STEAM),'packages':drivers.installed(),'kernel':platform.release(),
        'cpu':next((s.split(':')[-1].strip() for s in read('/proc/cpuinfo').splitlines() if s.startswith('model name')),''),
        'ram':round(int(read('/proc/meminfo').split()[1])/1048576,1),
        'os':platform.freedesktop_os_release().get('PRETTY_NAME','Linux'),
        'session':' · '.join(filter(None,[os.getenv('XDG_CURRENT_DESKTOP'),os.getenv('XDG_SESSION_TYPE','').capitalize()])),
        'device':read('/sys/class/dmi/id/product_name'),'cores':nv('CUDACores'),'power':nv('GPUPowerMizerMode'),
        'systemPower':run('powerprofilesctl','get',optional=True),
        'powerList':re.findall(r'^\s*\*?\s*(performance|balanced|power-saver):',run('powerprofilesctl','list',optional=True),re.M),
        'tools':{t:bool(shutil.which(t)) for t in ['nvidia-settings','mangohud','kcmshell6','steam','prime-run','checkupdates','pkexec','gpu-screen-recorder','umu-run','EpicGamesLauncher']},
        'cudaLib':any(Path('/usr/lib').glob('libcuda.so*')),
        'proton':any(p.is_dir() for p in [Path('/usr/share/steam/compatibilitytools.d/proton-cachyos-slr/files/lib/wine/nvidia-libs/nvcuda'),
        *[d for root in STEAM for d in root.glob('compatibilitytools.d/*Cachy*/files/lib/wine/nvidia-libs/nvcuda')]]),
        'video':[s.split(': ',1)[-1].split(' (rev')[0] for s in run('lspci',optional=True).splitlines() if re.search('VGA compatible controller|3D controller|Display controller',s)]}
    for key,fn,default in [('gpu',metrics,{}),('displays',screens,[]),('gl',get_gl,{})]:
        try:info[key]=fn()
        except Exception as e:info[key]=default;info[key+'Error']=str(e)
    return info

def gpu_power(value):
    require(value in ('0','1','2'))
    run('nvidia-settings','-a','[gpu:0]/GPUPowerMizerMode='+value)
    require(nv('GPUPowerMizerMode')==value,'Драйвер отклонил режим PowerMizer')
    return value

def system_power(value):
    require(value in ('performance','balanced','power-saver'))
    run('powerprofilesctl','set',value)
    return run('powerprofilesctl','get')

def test_prime():
    out=run('prime-run','glxinfo','-B',timeout=12)
    return next(s.split(': ',1)[-1] for s in out.splitlines() if s.startswith('OpenGL renderer string'))

def engine_apply(data):
    ident=data['id']
    game=next((x for x in library() if x['id']==ident),None)
    require(game and game['source'] in ('local','steam'))
    if game['source']=='local':
        require(game['kind'] in ('wine','proton'))
        game['folder']=str(Path(game['path']).parent)
    require(game.get('folder') and not games_config().get(ident,{}).get('upscale'),'Сначала отключите FSR 1 и сохраните профиль')
    return engines.deploy(game,data['exe'],data['mode'],data['fg'],CONFIG,save,metrics().get('name','') if data['mode'].startswith('dl') else '')

def engine_env(ident):
    record=engines.database(CONFIG).get(ident)
    if record and (Path(record['exe']).parent/'version.dll').is_file():
        old=os.environ.get('WINEDLLOVERRIDES','')
        os.environ['WINEDLLOVERRIDES']=';'.join(filter(None,[old,'version=n,b']))

def launch(args):
    require(args and args[0].isdigit(),'Нужен числовой идентификатор игры Steam.')
    appid=args[0]
    require(len(args)>1 and '%command%' not in args[1:],
            f'Строка с %command% предназначена для Steam. Вставьте её в «Свойства игры → Общие → Параметры запуска». Для запуска из терминала используйте steam -applaunch {appid}')
    engine_env(appid)
    return execute(args[1:],games_config().get(appid,{}))

def execute(command_args,values):
    env=game_env(values)
    if values.get('nativeModes') or 'resolution' in values:
        sizes=([mode_name(values['resolution'])] if 'resolution' in values else
               [mode_name(mode) for mode in virtual_modes()])
        if sizes:
            from native import play
            return play(command_args,{**os.environ,**env},sizes)
    command=game_command(command_args,env)
    os.execvpe(command[0],command,{**os.environ,**env})

if __name__=='__main__':
    if sys.argv[1:2]==['local']:
        try:local_run(sys.argv[2])
        except (ValueError,OSError) as exc:sys.exit(str(exc))
    if sys.argv[1:2]==['launch']:
        try:launch(sys.argv[2:])
        except (ValueError,OSError) as exc:
            print(exc,file=sys.stderr)
            sys.exit(2)
    try:
        op=sys.argv[1]
        args=json.loads(sys.argv[2]) if len(sys.argv)>2 else None
        result={'snapshot':snapshot,'metrics':metrics,'screens':screens,'prime':test_prime,'updates':drivers.check,
                'engineInstall':engines.install,'engineApply':lambda:engine_apply(args),
                'engineRemove':lambda:engines.remove(args,CONFIG,save),'adjust':lambda:tuning.adjust(run,args),
                'runners':lambda:catalog.runners(STEAM),'scan':lambda:catalog.scan(args),'editGame':lambda:edit_game(args),
                'editModes':lambda:edit_modes(args),'addMode':lambda:change_custom(args),'removeMode':lambda:change_custom(args,True),
                'display':lambda:display_guard(args),'gl':lambda:set_gl(args),'power':lambda:gpu_power(args),
                'systemPower':lambda:system_power(args),'profile':lambda:game_save(args)}[op]()
        emit({'result':result})
    except Exception as e:emit({'error':str(e) or 'Устройство недоступно'})
