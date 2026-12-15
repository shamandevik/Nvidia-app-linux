"""Local games, runner discovery and the offline Linux Epic Launcher library."""
from pathlib import Path
import hashlib, json, os, re, shutil, uuid
from urllib.parse import quote

def epic_games(root):
    games={}
    covers={}
    try:
        catalog=json.loads((root/'catalog-cache.json').read_text())['items']
        for k,entry in catalog.items():
            for image in entry['item']['keyImages']:
                url=image.get('url','')
                if image.get('type')=='DieselGameBox' and re.fullmatch(r'https://cdn1[.]epicgames[.]com/[A-Za-z0-9._%/-]+',url):
                    covers[k]=url+'?h=270&w=480&resize=1'
                    break
    except (OSError,ValueError,TypeError,KeyError,AttributeError):pass
    for path in root.glob('account/*/library-cache.json'):
        try:
            if path.stat().st_size>64*1024*1024:continue
            entries=json.loads(path.read_text())['items']
            for record in entries:
                if not isinstance(record,dict) or not record.get('owned') or record.get('recordType')!='APPLICATION':continue
                app=record.get('appId')
                if not isinstance(app,dict):continue
                keys=[app.get(k) for k in ('namespaceId','itemId','appName')]
                if not all(isinstance(s,str) and re.fullmatch(r'[a-zA-Z0-9._-]{1,200}',s) for s in keys):continue
                name=record.get('title') or keys[-1]
                if not isinstance(name,str):continue
                key=':'.join(keys)
                ident='epic-'+hashlib.sha256(key.encode()).hexdigest()[:20]
                games[ident]=dict(id=ident,source='epic',name=name[:180],cover='',art=covers.get(keys[1],''),
                    uri='com.epicgames.launcher://apps/'+quote(key,safe='')+'?action=launch')
        except (OSError,ValueError,TypeError,KeyError):continue
    return sorted(games.values(),key=lambda g:g['name'].casefold())

def executable(p):
    return p.is_file() and os.access(p,os.X_OK)

def runners(steam):
    found={}
    home=Path.home()
    def add(kind,path,label):
        if executable(path):
            found.setdefault(str(path.resolve()),dict(kind=kind,path=str(path),name=label))
    for root in [home/'.local/share/Steam/compatibilitytools.d',Path('/usr/share/steam/compatibilitytools.d'),
                 home/'.local/share/compatibilitytools.d',home/'.local/share/umu',home/'.config/heroic/tools/proton',
                 *[p/'compatibilitytools.d' for p in steam],*[p/'steamapps/common' for p in steam]]:
        for p in sorted(root.glob('*/proton')):
            add('proton',p,p.parent.name)
    add('wine',Path('/usr/bin/wine'),'Wine')
    for root in (Path('/opt'),home/'.local/share/lutris/runners/wine',home/'.config/heroic/tools/wine'):
        for p in sorted(root.glob('*/bin/wine')):
            add('wine',p,p.parent.parent.name)
    return list(found.values())

def scan(folder):
    root=Path(folder)
    if not root.is_dir():raise ValueError('Папка не найдена')
    found=[]
    for i,(base,dirs,files) in enumerate(os.walk(root,followlinks=False)):
        if i>=1500 or len(found)>=300:break
        path=Path(base)
        dirs[:]=sorted(d for d in dirs if not d.startswith('.') and
                       len(path.relative_to(root).parts)<6)
        for f in files:
            p=path/f
            if f.startswith('.') or p.is_symlink():continue
            if p.suffix.lower() in ('.exe','.appimage') or (p.suffix.lower() in ('','.bin','.sh','.x86_64','.x86','.run') and executable(p)):
                found.append(str(p))
                if len(found)>=300:break
    return sorted(found,key=lambda f:(bool(re.search('unins|redist|crash|setup|installer',Path(f).name,re.I)),
                                      -int(Path(f).stem.casefold()==root.name.casefold()),len(f),f.lower()))

def local_games(cfg):
    path=cfg/'library.json'
    if not path.exists():return []
    items=json.loads(path.read_text())
    if not isinstance(items,list):raise ValueError('Invalid library')
    return [g for g in items if isinstance(g,dict) and re.fullmatch(r'local-[a-f0-9]{32}',str(g.get('id')))
            and g.get('source')=='local' and isinstance(g.get('name'),str) and isinstance(g.get('path'),str)]

def validate(data):
    path=Path(data['path'])
    if not path.is_absolute() or not path.is_file():raise ValueError('Файл игры не найден')
    kind=data['kind']
    if kind=='native':
        if path.suffix.lower()=='.exe':raise ValueError('Выберите Wine или Proton')
        if not executable(path):raise ValueError('Разрешите запуск файла в его свойствах')
        return
    if kind not in ('wine','proton'):raise ValueError('Выберите Wine или Proton')
    runner=Path(data['runner'])
    if not runner.is_absolute() or not executable(runner):raise ValueError('Проверьте путь к Wine или Proton')
    if kind=='proton' and (runner.name!='proton' or not shutil.which('umu-run')):
        raise ValueError('Для Proton нужны файл proton и umu-run')
    if data.get('prefix') and not (Path(data['prefix']).is_absolute() and Path(data['prefix']).is_dir()):
        raise ValueError('Проверьте папку префикса')

def edit(cfg,save,data):
    items=local_games(cfg)
    ident=data.get('id')
    if ident and not any(g['id']==ident for g in items):raise ValueError('Игра не найдена')
    if data.get('remove') is True:
        if not ident:raise ValueError('Игра не найдена')
        save(cfg/'library.json',[g for g in items if g['id']!=ident])
        return None
    validate(data)
    if any(g['path']==data['path'] and g['id']!=ident for g in items):raise ValueError('Игра уже добавлена')
    name=data['name'].strip()
    if not name or len(name)>150:raise ValueError('Укажите название игры')
    entry=dict(id=ident or 'local-'+uuid.uuid4().hex,name=name,source='local',cover='',
               path=data['path'],kind=data['kind'],runner=data.get('runner',''),prefix=data.get('prefix',''))
    save(cfg/'library.json',[entry]+[g for g in items if g['id']!=ident])
    return entry['id']

def local_command(game,cfg):
    validate(game)
    kind=game['kind']
    if kind=='native':return [game['path']],{}
    prefix=Path(game.get('prefix') or cfg/'prefixes'/game['id']/kind)
    env={'WINEPREFIX':str(prefix)}
    if kind=='wine':return [game['runner'],game['path']],env
    env.update(PROTONPATH=str(Path(game['runner']).parent),GAMEID='umu-default')
    return [shutil.which('umu-run'),game['path']],env
