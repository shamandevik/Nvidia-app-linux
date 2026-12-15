"""NVIDIA controls are applied only in response to a user action."""
import os, re
from pathlib import Path
POWER='[gpu:0]/GPUPowerMizerMode'
CLOCK='[gpu:0]/GPUGraphicsClockOffsetAllPerformanceLevels'
FAN='[gpu:0]/GPUFanControlState'
TARGET='[fan:0]/GPUTargetFanSpeed'
ALLOWED={POWER:{'0','1','2'},CLOCK:{'0','15','30'},FAN:{'0','1'},TARGET:{'100'}}

def status(run):
    # Unsupported attributes can produce empty output. Keep queries separate.
    def get(attr):
        result=run('nvidia-settings','-t','-q',attr,optional=True)
        return int(result) if re.fullmatch(r'-?[0-9]+',result) else None
    clock=get(CLOCK)
    fan=get(FAN)
    if fan is not None and (get(TARGET) is None or get('[fan:1]/GPUTargetFanSpeed') is not None):fan=None
    return {'clock':clock,'fan':fan}

def assign(run,pairs,admin=False):
    args=[]
    for attr,value in pairs:
        if value not in ALLOWED[attr]:raise ValueError('NVIDIA')
        args.extend(['-a',attr+'='+value])
    if not admin:return run('nvidia-settings',*args)
    display=os.environ.get('DISPLAY','')
    auth=Path(os.environ.get('XAUTHORITY') or Path.home()/'.Xauthority')
    if not re.fullmatch(r':\d+(?:\.\d+)?',display) or not auth.is_absolute() or not auth.is_file() or auth.stat().st_uid!=os.getuid():
        raise ValueError('Нужны локальный X11 / XWayland и Xauthority текущего пользователя')
    # Polkit strips X11 credentials. Only pass the local display and cookie path to a fixed CLI.
    return run('/usr/bin/pkexec','--disable-internal-agent','/usr/bin/env','-i','PATH=/usr/bin',
               'LC_ALL=C','HOME=/root','DISPLAY='+display,'XAUTHORITY='+str(auth),
               '/usr/bin/nvidia-settings','--config=/dev/null',*args,timeout=110)

def adjust(run,data):
    if type(data.get('admin',False)) is not bool:raise ValueError('admin')
    admin=data.get('admin',False)
    value=str(data['value'])
    key=data['key']
    attr={'clock':CLOCK,'fan':FAN,'power':POWER}[key]
    if value not in ALLOWED[attr]:raise ValueError('NVIDIA')
    def get(name):return run('nvidia-settings','-t','-q',name,optional=True)
    before=get(attr)
    if not before:raise ValueError('Драйвер не поддерживает эту настройку')
    if key=='clock' and value!='0' and before!='0':
        raise ValueError('Сначала верните штатную частоту')
    if key=='fan' and value=='1':
        if before!='0' or status(run)['fan']!=0:raise ValueError('Автоматическое управление недоступно')
        # Never lower cooling, and never leave a partially configured manual mode.
        try:
            assign(run,[(FAN,'1'),(TARGET,'100')],admin)
            if get(TARGET)!='100' or get(FAN)!='1':raise ValueError('Fan speed rejected')
        except Exception:
            if get(FAN)=='1':assign(run,[(FAN,'0')],admin)
            raise
    else:assign(run,[(attr,value)],admin)
    if get(attr)!=value:raise ValueError('Драйвер отклонил изменение. Проверьте права и поддержку NV-CONTROL.')
    return value if key=='power' else int(value)

def game_options(opts,env):
    if type(opts)!=dict or set(opts)-{'queue','cache','api','vrr'}:raise ValueError('game options')
    latency=opts.get('queue',0)
    cache=opts.get('cache','auto')
    api=opts.get('api','auto')
    vrr=opts.get('vrr','auto')
    if type(latency)!=int or latency not in (0,1,2,3) or cache not in ('auto','off','1','4','10','32') or api not in ('auto','zink','proton','winegl') or vrr not in ('auto','1','0'):
        raise ValueError('game options')
    if latency:
        conf=os.getenv('DXVK_CONFIG','')
        env['DXVK_CONFIG']=(conf+';' if conf else '')+f'dxgi.maxFrameLatency = {latency}; d3d9.maxFrameLatency = {latency}'
        env['__GL_MaxFramesAllowed']=str(latency)
    if vrr!='auto':env.update(__GL_VRR_ALLOWED=vrr,__GL_GSYNC_ALLOWED=vrr)
    if cache=='off':env.update(__GL_SHADER_DISK_CACHE='0',MESA_SHADER_CACHE_DISABLE='true')
    elif cache!='auto':
        env.update(__GL_SHADER_DISK_CACHE='1',__GL_SHADER_DISK_CACHE_SIZE=str(int(cache)*1024**3),
                   MESA_SHADER_CACHE_DISABLE='false',MESA_SHADER_CACHE_MAX_SIZE=cache+'G')
    if api=='zink':
        env.update(MESA_LOADER_DRIVER_OVERRIDE='zink',GALLIUM_DRIVER='zink',__GLX_VENDOR_LIBRARY_NAME='mesa')
    if api in ('proton','winegl'):
        env.update(PROTON_USE_WINED3D='1' if api=='winegl' else '0',PROTON_USE_WINED3D11='1' if api=='winegl' else '0')
