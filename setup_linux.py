"""Per-user desktop installation and conservative driver selection for pacman."""
import argparse
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get('XDG_DATA_HOME') or Path.home()/'.local/share')
APP = DATA/'nvidia-app-linux'
SHORTCUT = DATA/'applications/nv-linux.desktop'
ELECTRON = ('electron44', 'electron43', 'electron', 'electron42', 'electron41', 'electron40')
PAC = '/usr/bin/pacman'
IDS = {i: k for k, ids in json.loads((ROOT/'gpu-ids.json').read_text()).items() for i in ids.split()}
MODULE = re.compile(r'(?:nvidia(?:-\d+xx)?(?:-open)?(?:-dkms|-lts)?|linux(?:-[a-z0-9+_.-]+)?-nvidia(?:-open|-\d+xx)?|nvidia(?:-\d+xx)?-utils)')
MARK = '.nv-linux-release'

def text(path):
    try:
        return Path(path).read_text().strip()
    except OSError:
        return ''

def read_command(command, timeout=15):
    result = subprocess.run(command, env={**os.environ,'LC_ALL':'C'}, text=True,
                            errors='replace', capture_output=True, timeout=timeout)
    if result.returncode:
        raise RuntimeError((result.stderr or result.stdout or command[0]).strip()[-650:])
    return result.stdout.strip()

def devices(root=Path('/sys/bus/pci/devices')):
    result = []
    for path in sorted(root.glob('*')):
        if text(path/'class').lower()[2:6] not in ('0300','0302','0380'):
            continue
        vendor,device,sv,sd = [text(path/k).removeprefix('0x').lower() for k in
                               ('vendor','device','subsystem_vendor','subsystem_device')]
        driver = (path/'driver').resolve().name if (path/'driver').is_symlink() else ''
        result.append((path.name,vendor,device,sv,sd,driver))
    return result

def identify(device,sv,sd):
    return IDS.get('_'.join([device,sv,sd]),IDS.get(device))

def recommendation(cards):
    families = {identify(c[2],c[3],c[4]) for c in cards if c[1]=='10de'}
    if not families:
        return None,'Видеокарта NVIDIA не обнаружена.'
    if None in families:
        return None,'PCI ID отсутствует в таблице поддержки. Автовыбор отключён.'
    if len(families)!=1:
        return None,'Видеокартам нужны разные варианты драйвера. Автозамена отключена.'
    family = families.pop()
    branch = family.split('-')[0]
    prefix = 'nvidia-'+branch+'xx'
    module = prefix+('-open' if family.endswith('-open') else '')+'-dkms'
    return (module,prefix+'-utils',prefix+'-settings'),f'Подходящая ветка {branch}xx · {module}'

def describe(cards):
    for slot,vendor,gpu,sv,sd,driver in cards:
        if vendor!='10de':continue
        model=''
        if shutil.which('lspci'):
            try:model=read_command(['lspci','-s',slot]).split(': ',1)[-1]
            except (OSError,RuntimeError,subprocess.TimeoutExpired):pass
        print(f'NVIDIA · 10DE:{gpu.upper()} · {model or slot}')
    targets,notice=recommendation(cards)
    print(notice)
    return targets

def decision(cards,targets,installed,version):
    if not targets:return []
    branch=targets[0].split('-')[1]
    if version and all(c[5]=='nvidia' for c in cards if c[1]=='10de'):
        print(f'Активен драйвер {version}. Сохраняю установленную версию.')
        return []
    existing=sorted(pkg for pkg in installed if MODULE.fullmatch(pkg.removeprefix('lib32-')))
    if existing or version:
        print('Обнаружен установленный драйвер или его компоненты. Замена и удаление отключены.')
        if existing:print(', '.join(existing))
        if not version:print('Модуль не активен. Проверьте DKMS и загрузку модуля для текущего ядра.')
        return []
    if any(c[5] not in ('','nouveau','nvidia') for c in cards if c[1]=='10de'):
        print('Видеокарта занята другим драйвером. Автоустановка пропущена.')
        return []
    if branch not in ('580xx','470xx','390xx'):raise ValueError('Неизвестная ветка')
    return list(targets)

def headers(kernel,installed,modules=Path('/usr/lib/modules')):
    directory=modules/kernel
    if (directory/'build/Makefile').is_file():return []
    pkgbase=text(directory/'pkgbase')
    if not re.fullmatch(r'linux(?:-[a-z0-9._+-]+)?',pkgbase):
        raise ValueError('Не удалось подобрать заголовки для ядра '+kernel)
    package=pkgbase+'-headers'
    if package in installed or pkgbase not in installed:
        raise ValueError('Не найдены заголовки работающего ядра '+kernel)
    return [package]

def rows(output):
    return dict(line.split() for line in output.splitlines() if len(line.split())==2)

def validate_plan(targets,installed,plan):
    if not plan.keys()>=set(targets):
        raise ValueError('Не все выбранные пакеты доступны в репозиториях.')
    versions=set()
    for pkg,version in plan.items():
        if pkg in installed:
            raise ValueError('Требуется изменение уже установленного пакета '+pkg)
        if MODULE.fullmatch(pkg.removeprefix('lib32-')) and pkg not in targets:
            raise ValueError('Обнаружен другой драйвер в списке зависимостей.')
        m=re.fullmatch(r'(?:lib32-)?nvidia-(\d+)xx-(?:open-)?(?:dkms|utils|settings)',pkg)
        if m and not version.split(':')[-1].startswith(m[1]+'.'):
            raise ValueError('Версия драйвера не соответствует выбранной ветке.')
        if m and not pkg.endswith('-settings'):
            versions.add(version.split(':')[-1].split('-')[0])
        if pkg.endswith('-headers') and pkg[:-8] in installed and installed[pkg[:-8]]!=version:
            raise ValueError('Версия заголовков отличается от версии установленного ядра.')
        if re.fullmatch(r'linux(?:-[a-z0-9+_.-]+)?',pkg) and pkg not in targets and not pkg.startswith(('linux-firmware','linux-api-headers')):
            raise ValueError('Остановлено добавление системного пакета '+pkg)
    if len(versions)>1:
        raise ValueError('Версии модуля и библиотек NVIDIA различаются.')

def plan_for(targets,installed):
    output=read_command([PAC,'-Sp','--needed','--noconfirm','--color','never',
                         '--print-format','%n %v',*targets],timeout=55)
    plan=rows(output)
    validate_plan(targets,installed,plan)
    return plan

def graphical():
    return bool(os.getenv('DISPLAY') or os.getenv('WAYLAND_DISPLAY'))

def ask(message):
    if not sys.stdin.isatty() and graphical() and shutil.which('kdialog') and not os.getenv('NV_INSTALL_CONSOLE'):
        return subprocess.run(['kdialog','--title','NVIDIA App Linux','--yesno',message]).returncode==0
    if not sys.stdin.isatty():return False
    return input('Установить перечисленные пакеты? [да/Нет] ').strip().lower() in ('д','да','y','yes')

def authorize(targets):
    if graphical() and Path('/usr/bin/pkexec').is_file():
        auth=['/usr/bin/pkexec','--disable-internal-agent']
    elif sys.stdin.isatty() and Path('/usr/bin/sudo').is_file():
        auth=['/usr/bin/sudo','--']
    else:
        raise ValueError('Нет доступного способа авторизации для pacman.')
    cmd=auth+[PAC,'-S','--needed','--noconfirm',*targets]
    if subprocess.run(cmd).returncode:
        raise RuntimeError('Установка пакетов отменена или pacman вернул ошибку.')

def driver_variant(selected,choice,available,kernel):
    if choice=='auto':return selected
    if selected[0]!='nvidia-580xx-open-dkms':
        raise ValueError('Этот PCI ID не подтверждён для выбранной ветки. Сохраните автоматический выбор.')
    module='nvidia-open-dkms' if choice=='open' else 'nvidia-610xx-dkms'
    if module in available:
        prefix='nvidia' if choice=='open' else 'nvidia-610xx'
        return [module,prefix+'-utils',prefix+'-settings']
    if choice=='610' and 'nvidia-dkms' in available and not ('nvidia' in available and kernel=='linux'):
        return ['nvidia-dkms','nvidia-utils','nvidia-settings']
    if kernel!='linux':raise ValueError('Для этого ядра нужен пакет DKMS')
    return ['nvidia-open' if choice=='open' else 'nvidia','nvidia-utils','nvidia-settings']

def check_versions(plan,selected,choice):
    if not selected:return
    versions={plan[p].split(':')[-1].split('-')[0] for p in (selected[0],selected[1],'lib32-'+selected[1]) if p in plan}
    if len(versions)!=1:raise ValueError('Версии модуля и библиотек NVIDIA различаются')
    if choice=='610' and not next(iter(versions)).startswith('610.'):
        raise ValueError('Репозиторий не предлагает ветку 610 для этого пакета')

def packages(cards,targets,check,choice='auto'):
    version=text('/sys/module/nvidia/version')
    need_electron=not any(shutil.which(exe) for exe in ELECTRON)
    if not Path(PAC).is_file():
        decision(cards,targets,{},version)
        print('Автоустановка пакетов доступна на CachyOS и Arch Linux с pacman.')
        return False
    installed=rows(read_command([PAC,'-Q'],35))
    selected=decision(cards,targets,installed,version)
    if not need_electron and not selected:return False
    available=set(read_command([PAC,'-Slq'],35).splitlines())
    wanted=[]
    if need_electron:
        electron=next((pkg for pkg in ELECTRON if pkg in available),None)
        if not electron:raise ValueError('В репозиториях не найден Electron.')
        wanted.append(electron)
    if selected:
        selected=driver_variant(selected,choice,available,text(Path('/usr/lib/modules')/platform.release()/'pkgbase'))
        extra=['dkms',*headers(platform.release(),installed)] if selected[0].endswith('-dkms') else []
        if '390xx' not in selected[0] and 'nvidia-prime' in available and any(c[1] in ('8086','1002') for c in cards):extra.append('nvidia-prime')
        if 'lib32-'+selected[1] in available:extra.append('lib32-'+selected[1])
        wanted.extend(selected+[pkg for pkg in extra if pkg not in installed])
    missing=set(wanted)-available
    if missing:
        raise ValueError('В репозиториях отсутствуют пакеты ' + ', '.join(sorted(missing)))
    plan=plan_for(wanted,installed)
    check_versions(plan,selected,choice)
    summary='Пакеты для установки и их зависимости\n'+'\n'.join(f'{k}  {v}' for k,v in sorted(plan.items()))
    print(summary)
    if check:return False
    if not ask(summary+'\n\nПродолжить установку?'):
        print('Системные пакеты оставлены без изменений.')
        return False
    if plan_for(wanted,rows(read_command([PAC,'-Q'])))!=plan:
        raise ValueError('Список пакетов изменился. Запустите проверку повторно.')
    authorize([f'{pkg}={plan[pkg]}' for pkg in wanted])
    if selected:
        try:built=read_command(['modinfo','-k',platform.release(),'-F','version','nvidia'])
        except (RuntimeError,OSError,subprocess.TimeoutExpired):built=''
        if not built or built!=plan[selected[0]].split(':')[-1].split('-')[0]:
            raise RuntimeError('Пакеты установлены, но модуль для текущего ядра не подтверждён. Проверьте dkms status.')
        print('Модуль NVIDIA '+built+' собран для текущего ядра.')
        return True
    return False

def desktop_check(shortcut):
    if shortcut.is_symlink() or (shortcut.exists() and 'X-NV-Linux-Launcher=true' not in text(shortcut).splitlines()):
        raise ValueError('Уже существует чужой ярлык '+str(shortcut))

def check_destination(app,shortcut):
    desktop_check(shortcut)
    if not app.is_absolute() or any(c in str(app) for c in '\n\r'):
        raise ValueError('Недопустимый путь установки')
    if app.is_symlink() or (app.exists() and text(app/MARK)!='nv-linux'):
        raise ValueError('Каталог занят другой программой. Файлы сохранены. '+str(app))

def preserve_extra_files(old,stage):
    for src in old.iterdir():
        dest=stage/src.name
        if src.name=='__pycache__':continue
        if not dest.exists():
            if src.is_symlink():dest.symlink_to(os.readlink(src))
            elif src.is_dir():shutil.copytree(src,dest,symlinks=True)
            else:shutil.copy2(src,dest)
        elif dest.is_dir() and src.is_dir() and not src.is_symlink():
            preserve_extra_files(src,dest)

def install_app(root=ROOT,app=APP,shortcut=SHORTCUT):
    check_destination(app,shortcut)
    app.parent.mkdir(parents=True,exist_ok=True)
    if root.resolve()!=app.resolve():
        with tempfile.TemporaryDirectory(dir=app.parent,prefix='.nv-install-') as tmp:
            stage=Path(tmp)/'new'
            stage.mkdir()
            for item in root.iterdir():
                if item.name in ('assets','runtime'):
                    shutil.copytree(item,stage/item.name)
                elif item.name in ('menu','start','install.sh','README.md','README.ru.md','index.html','panel.html','package.json','gpu-ids.json','engines.json') or item.suffix in ('.js','.py','.css'):
                    shutil.copy2(item,stage/item.name)
            for name in ('start','menu','install.sh','gpu.py','runtime/Xwayland','runtime/monitor'):
                (stage/name).chmod(0o755)
            (stage/MARK).write_text('nv-linux\n')
            old=Path(tmp)/'old'
            if app.exists():
                preserve_extra_files(app,stage)
                app.rename(old)
            try:
                stage.rename(app)
                subprocess.run([str(app/'menu')],check=True)
            except BaseException:
                if app.exists():app.rename(stage)
                if old.exists():old.rename(app)
                raise
    else:subprocess.run([str(app/'menu')],check=True)
    if not shortcut.is_file():raise RuntimeError('Не удалось создать ярлык.')
    if graphical() and os.environ.get('XDG_CURRENT_DESKTOP','').upper().startswith('KDE') and shutil.which('kbuildsycoca6'):
        try:subprocess.run(['kbuildsycoca6'],timeout=25,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        except (OSError,subprocess.TimeoutExpired):pass
    print('Приложение установлено в '+str(app))
    print('Ярлык в меню приложений · '+str(shortcut))

def notify(message,error=False):
    print(message,file=sys.stderr if error else sys.stdout)
    if not sys.stdout.isatty() and graphical() and shutil.which('kdialog') and not os.getenv('NV_INSTALL_CONSOLE'):
        subprocess.run(['kdialog','--title','NVIDIA App Linux','--error' if error else '--msgbox',message])

def main():
    parser=argparse.ArgumentParser(description='Установка NVIDIA App Linux и подбор драйвера по PCI ID')
    parser.add_argument('--check',action='store_true',help='показать план без установки')
    parser.add_argument('--app-only',action='store_true',help='установить приложение и ярлык без изменения системных пакетов')
    parser.add_argument('--driver',choices=['auto','open','610'],default='auto',help='только для новой установки на совместимую карту')
    args=parser.parse_args()
    if os.geteuid()==0 and not args.check:raise ValueError('Запустите установщик от обычного пользователя без sudo.')
    if sys.version_info<(3,10) or platform.machine()!='x86_64':raise ValueError('Требуются Linux x86-64 и Python 3.10+')
    print('NVIDIA App Linux · '+json.loads((ROOT/'package.json').read_text())['version'])
    check_destination(APP,SHORTCUT)
    cards=devices()
    targets=describe(cards)
    if args.check:
        print('Каталог · '+str(APP))
        print('Ярлык · '+str(SHORTCUT))
    reboot=False
    warning=''
    if not args.app_only:
        try:reboot=packages(cards,targets,args.check,args.driver)
        except (ValueError,RuntimeError,subprocess.SubprocessError,OSError) as exc:
            warning=str(exc)
    if args.check:
        if warning:raise ValueError(warning)
        print('Проверка завершена. Изменений нет.')
        return 0
    install_app()
    message='NVIDIA App Linux добавлено в меню приложений.'
    if not any(shutil.which(exe) for exe in ELECTRON):warning+='\nДля запуска нужен Electron.'
    if reboot:message+='\nДля загрузки нового драйвера перезагрузите компьютер.'
    elif not args.app_only and not text('/sys/module/nvidia/version'):
        message+='\nДрайвер NVIDIA не активен.'
    notify(message+('\n'+warning if warning else ''),bool(warning))
    return 1 if warning else 0

if __name__=='__main__':
    try:sys.exit(main())
    except (ValueError,RuntimeError,subprocess.SubprocessError,OSError,EOFError) as exc:
        notify(str(exc),True)
        sys.exit(1)
