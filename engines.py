"""Versioned OptiScaler components. No scripts from downloaded packages are run."""
from pathlib import Path
import configparser, hashlib, io, json, os, re, shutil, subprocess, tempfile
import urllib.request

DATA=Path(os.getenv('XDG_DATA_HOME') or Path.home()/'.local/share')/'nv-linux/engines'
ROOT=DATA/'opti-0.9.5-r1'
MANIFEST=json.loads(Path(__file__).with_name('engines.json').read_text())
FILES=MANIFEST['files']
MODES={'fsr21':'fsr21','fsr22':'fsr22','fsr31':'fsr31','xe13':'xess','xe21':'xess',
       'xe30':'xess','dl37':'dlss','dl310':'dlss'}
FG={'off':'nofg','fsr':'fsrfg','xe2':'xefg','xe3':'xefg','xe4':'xefg'}
DIR='NVLinux-Opti'
def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
    return h.hexdigest()

def verified(path,expected):
    return not path.is_symlink() and path.is_file() and path.stat().st_size==expected[1] and digest(path)==expected[0]

def ready():
    return all((ROOT/n).is_file() and (ROOT/n).stat().st_size==v[1] for n,v in FILES.items())

def install(cache=None):
    if ROOT.exists():
        if all(verified(ROOT/n,v) for n,v in FILES.items()):return True
        raise ValueError('Повреждены компоненты. Проверьте каталог '+str(ROOT))
    exe=shutil.which('7z') or shutil.which('7zz')
    if not exe:raise ValueError('Установите 7zip')
    DATA.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=DATA) as td:
        tmp=Path(td)
        stage=tmp/'release'
        stage.mkdir()
        for name,(url,sha,size) in MANIFEST['downloads'].items():
            dst=tmp/name if name.endswith('.7z') else stage/name
            if cache:shutil.copyfile(cache/name,dst)
            else:
                with urllib.request.urlopen(url,timeout=90) as r,dst.open('xb') as f:
                    if not r.url.startswith('https://'):raise ValueError('HTTPS required')
                    while chunk:=r.read(1024*1024):
                        if f.tell()+len(chunk)>size:raise ValueError(name)
                        f.write(chunk)
            if not verified(dst,[sha,size]):raise ValueError('SHA-256 · '+name)
        subprocess.run([exe,'x','-y','-o'+str(stage/'opti'),str(tmp/'opti.7z'),
                        *[name[5:] for name in FILES if name.startswith('opti/')]],
                       stdout=subprocess.DEVNULL,check=True,timeout=160)
        for name,v in FILES.items():
            if not verified(stage/name,v):raise ValueError('SHA-256 · '+name)
        stage.rename(ROOT)
    return True

def components(mode,fg):
    if mode not in MODES or fg not in FG:raise ValueError('OptiScaler')
    files={'version.dll':'opti/OptiScaler.dll'}
    def add(name,prefix='opti/'):files[DIR+'/'+name]=prefix+name
    if mode=='fsr31' or fg=='fsr':
        for name in FILES:
            if name.startswith('opti/amd_fidelityfx_'):add(name[5:])
    if mode.startswith('xe'):
        add('libxess.dll',{'xe13':'v1.3.1-','xe21':'v2.1.1-','xe30':'opti/'}[mode])
        if mode!='xe13':add('libxess_dx11.dll','v2.1.1-' if mode=='xe21' else 'opti/')
    if mode.startswith('dl'):add('nvngx_dlss.dll','v3.7.20-' if mode=='dl37' else 'v310.9.16-')
    if fg.startswith('xe'):
        for name in ['libxell.dll','libxess_fg.dll']:
            add(name,'v2.1.1-' if mode=='xe21' and fg=='xe2' else 'opti/')
        add('fakenvapi.dll')
        add('fakenvapi.ini')
    return files

def ini(mode,fg):
    src=ROOT/'opti/OptiScaler.ini'
    if not verified(src,FILES['opti/OptiScaler.ini']):raise ValueError('OptiScaler.ini')
    cfg=configparser.ConfigParser(interpolation=None,strict=False)
    cfg.optionxform=str
    cfg.read(src,encoding='utf-8-sig')
    engine=MODES[mode]
    cfg['Upscalers'].update(Dx11Upscaler=engine+('_12' if engine in ('fsr21','xess') else ''),
                            Dx12Upscaler=engine,VulkanUpscaler=engine)
    cfg['FrameGen'].update(Enabled='false' if fg=='off' else 'true',
                          FGInput='nofg' if fg=='off' else 'upscaler',FGOutput=FG[fg])
    cfg['XeFG']['InterpolationCount']=str(int(fg[-1])-1) if fg.startswith('xe') else 'auto'
    cfg['Libraries']['OptiDllPath']='.\\'+DIR
    cfg['Menu']['OverlayMenu']='false' if fg=='off' else 'true'
    out=io.StringIO()
    cfg.write(out,space_around_delimiters=False)
    return out.getvalue().encode()

def database(config):
    path=config/'engines.json'
    return json.loads(path.read_text()) if path.exists() else {}

def deploy(game,exe,mode,fg,config,save,gpu):
    ident=game['id']
    records=database(config)
    if ident in records:raise ValueError('Сначала отключите прежнюю версию')
    if ident=='730' or game.get('source')=='epic':raise ValueError('Игра не поддерживается')
    exe=Path(exe).resolve(strict=True)
    base=exe.parent
    if not exe.is_relative_to(Path(game['folder']).resolve()) or exe.suffix.lower()!='.exe':
        raise ValueError('Выберите EXE внутри каталога выбранной игры')
    if game.get('source')=='local' and exe!=Path(game['path']).resolve():raise ValueError('EXE')
    with exe.open('rb') as f:
        if f.read(2)!=b'MZ':raise ValueError('Windows x64 EXE')
        f.seek(60)
        f.seek(int.from_bytes(f.read(4),'little'))
        if f.read(6)!=b'PE\x00\x00\x64\x86':raise ValueError('Windows x64 EXE')
    if mode.startswith('dl') and not re.search(r'\bRTX\b',gpu,re.I):raise ValueError('DLSS требует RTX')
    files=components(mode,fg)
    conflict={'version.dll','optiscaler.ini','optiscaler.dll',DIR.lower(),'easyanticheat','battleye'}
    if any(p.name.lower() in conflict or p.name.lower().startswith(('easyanticheat','battleye','beservice'))
           for directory in {base,Path(game['folder']).resolve()} for p in directory.iterdir()):
        raise ValueError('Конфликт файлов или античит. Изменений нет.')
    with tempfile.TemporaryDirectory(dir=base) as temp:
        stage=Path(temp)
        (stage/DIR).mkdir()
        settings=ini(mode,fg)
        (stage/'OptiScaler.ini').write_bytes(settings)
        for name,src in files.items():
            shutil.copyfile(ROOT/src,stage/name)
            if not verified(stage/name,FILES[src]):raise ValueError('SHA-256 · '+src)
        created=[]
        try:
            for name in [DIR,'OptiScaler.ini','version.dll']:
                dst=base/name
                if dst.exists() or dst.is_symlink():raise FileExistsError(name)
                (stage/name).rename(dst)
                created.append(dst)
            records[ident]=dict(exe=str(exe),mode=mode,fg=fg,ini=hashlib.sha256(settings).hexdigest())
            save(config/'engines.json',records)
        except BaseException:
            for path in reversed(created):path.rename(stage/path.name)
            raise
    return records

def remove(ident,config,save):
    records=database(config)
    item=records[ident]
    base=Path(item['exe']).parent
    if base.resolve()!=base or (base/DIR).is_symlink():raise ValueError(DIR)
    files=components(item['mode'],item['fg'])
    paths=[base/name for name in files]
    for path,src in zip(paths,files.values()):
        if path.is_symlink() or path.exists() and not verified(path,FILES[src]):
            raise ValueError('Файл изменён, удаление отменено · '+str(path))
    cfg=base/'OptiScaler.ini'
    if cfg.is_symlink():raise ValueError(str(cfg))
    if cfg.exists():
        if digest(cfg)==item['ini']:paths.append(cfg)
        else:
            with tempfile.NamedTemporaryFile(dir=base,prefix='OptiScaler.saved-',suffix='.ini',delete=False) as copy:
                copy.write(cfg.read_bytes())
            paths.append(cfg)
    for path in paths:path.unlink(missing_ok=True)
    try:(base/DIR).rmdir()
    except OSError:pass
    del records[ident]
    save(config/'engines.json',records)
    return records
