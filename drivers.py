"""Driver-only updates for pacman. Installation re-plans in a root-owned scratch directory."""
import base64, json, os, re, subprocess, sys, tempfile
from pathlib import Path

DRIVER=re.compile(r'(?:(?:lib32-)?(?:nvidia(?:-\d+xx)?(?:-utils|-settings|-dkms|-open(?:-dkms)?|-lts|-open-lts)?|opencl-nvidia(?:-\d+xx)?)|linux(?:-cachyos)?(?:-lts|-zen)?-nvidia(?:-open)?)')
PAC='/usr/bin/pacman'
def run(cmd,ok=(0,),**opts):
    p=subprocess.run(cmd,capture_output=True,text=True,errors='replace',stdin=subprocess.DEVNULL,
                     env={**os.environ,'LC_ALL':'C','PATH':'/usr/bin:/bin'},**opts)
    if p.returncode not in ok:
        raise RuntimeError((p.stderr.strip() or p.stdout.strip() or 'Driver check failed')[-1200:])
    return p.stdout+(p.stderr if '-U' in cmd and '--noconfirm' in cmd else '')

def installed():
    if not Path(PAC).exists():return []
    return [line.split() for line in run([PAC,'-Q'],timeout=20).splitlines()
            if DRIVER.fullmatch(line.split()[0])]

def candidates(rows,text):
    current=dict(rows)
    result=[]
    for line in text.splitlines():
        fields=line.split()
        if len(fields)!=4 or fields[2]!='->':continue
        name,old,_,new=fields
        # Generic pacman names can switch branches despite keeping the same package name.
        branch=lambda version:re.match(r'(?:[0-9]+:)?([0-9]{3})[.]',version)
        if branch(old) and branch(new) and branch(old)[1]!=branch(new)[1] and DRIVER.fullmatch(name):
            raise ValueError('Обнаружена смена ветки драйвера. Автообновление остановлено.')
        if DRIVER.fullmatch(name) and current.get(name)==old and old!=new:
            result.append([name,old,new])
    return sorted(result)

def check():
    rows=installed()
    if not rows:return []
    with tempfile.TemporaryDirectory(prefix='nv-check-') as tmp:
        # checkupdates uses a separate sync database, leaving /var/lib/pacman/sync intact.
        out=run(['/usr/bin/env','CHECKUPDATES_DB='+tmp,'/usr/bin/checkupdates','--nocolor'],
                ok=(0,2),timeout=150)
        return candidates(rows,out)

def verify(plan,rows):
    actual=sorted((r[0],r[1]) for r in rows)
    if not plan or actual!=sorted((n,v) for n,old,v in plan):
        raise ValueError('Transaction includes other packages or versions. Installation stopped.')

def install(expected):
    if os.geteuid()!=0 or not sys.flags.isolated:raise PermissionError('Use polkit')
    os.chdir('/')
    if run(['/usr/bin/pacman-conf','DBPath']).strip().rstrip('/')!='/var/lib/pacman':
        raise ValueError('Unsupported pacman DBPath')
    with tempfile.TemporaryDirectory(dir='/var/tmp',prefix='nv-driver-') as tmp:
        base=Path(tmp)
        base.chmod(0o711)
        db=base/'db'
        db.mkdir(mode=0o755)
        (db/'local').symlink_to('/var/lib/pacman/local')
        cache=base/'packages'
        cache.mkdir(mode=0o755)
        pac=[PAC,'--dbpath',str(db),'--cachedir',str(cache),'--color','never']
        run(pac+['-Sy','--noconfirm'])
        plan=candidates(installed(),run(pac+['-Qu'],ok=(0,1)))
        if not plan or plan!=expected:raise ValueError('Updates changed. Check again.')
        names=[row[0] for row in plan]
        rows=[l.split() for l in run(pac+['-Sp','--print-format','%n %v %f %g',*names]).splitlines()]
        verify(plan,rows)
        run(pac+['-Sw','--noconfirm',*names])
        files=[]
        for name,version,filename,signature in rows:
            if Path(filename).name!=filename or not filename.startswith(name+'-'):
                raise ValueError('Invalid package filename')
            package=cache/filename
            if package.is_symlink() or not package.is_file():raise ValueError('Missing driver archive')
            sig=base/(filename+'.sig')
            sig.write_bytes(base64.b64decode(signature,validate=True))
            target=base/filename
            package.rename(target)
            files.append(str(target))
        # No sync repositories for the commit. Unmet dependencies abort the transaction.
        options=run(['/usr/bin/pacman-conf']).splitlines()
        cfg=base/'pacman.conf'
        with cfg.open('w') as f:
            if options[0]!='[options]':raise ValueError('Unknown pacman configuration')
            for line in options:
                if line.startswith('[') and line!='[options]':break
                if not line.startswith('LocalFileSigLevel'):print(line,file=f)
            print('LocalFileSigLevel = Required TrustedOnly',file=f)
        command=[PAC,'--config',str(cfg),'--color','never','-U',*files]
        verify(plan,[l.split() for l in run(command+['--print-format','%n %v']).splitlines()])
        if candidates(installed(),'\n'.join(f'{n} {a} -> {b}' for n,a,b in plan))!=plan:
            raise ValueError('Installed drivers changed. Check again.')
        output=run(command+['--noconfirm'])
        versions=dict(installed())
        if any(versions.get(n)!=v for n,_,v in plan):raise ValueError('Check installed driver versions')
        return output

if __name__=='__main__':
    try:print(install(json.loads(sys.argv[1])))
    except Exception as exc:sys.exit(str(exc))
