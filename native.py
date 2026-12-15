"""Private XWayland instance for native games. No changes to the host X server."""
import contextlib
import os
from pathlib import Path
import re
import secrets
import shutil
import signal
import subprocess
import tempfile
import time

RUNTIME = Path(__file__).resolve().parent/'runtime'

def host_env():
    env=os.environ.copy()
    # Do not load Steam's game overlay or Steam Runtime libraries in host utilities.
    for key in ('LD_PRELOAD','LD_LIBRARY_PATH','LD_AUDIT','WAYLAND_SOCKET',
                'NOTIFY_SOCKET','LISTEN_FDS','LISTEN_PID','LISTEN_FDNAMES'):
        env.pop(key,None)
    env['PATH']=str(RUNTIME)+':/usr/bin:/bin'
    env['LC_ALL']='C.UTF-8'
    return env

def display_number():
    for _ in range(32):
        n=100+secrets.randbelow(800)
        if not Path(f'/tmp/.X11-unix/X{n}').exists() and not Path(f'/tmp/.X{n}-lock').exists():
            return ':'+str(n)
    raise RuntimeError('Нет свободного номера X11')

@contextlib.contextmanager
def private_display(sizes):
    env=host_env()
    if not env.get('WAYLAND_DISPLAY') or not os.access(RUNTIME/'Xwayland',os.X_OK):
        raise RuntimeError('Для меню разрешений нужен Wayland и runtime/Xwayland')
    with tempfile.TemporaryDirectory(prefix='nv-game-',dir=env.get('XDG_RUNTIME_DIR')) as tmp:
        display=display_number()
        auth=Path(tmp)/'Xauthority'
        auth.touch(mode=0o600)
        env.update(XAUTHORITY=str(auth),NVLINUX_VIRTUAL_SIZES=','.join(sizes))
        subprocess.run(['xauth','-q'],env=env,check=True,timeout=4,text=True,
                       input=f'add {display} . {secrets.token_hex(16)}\n')
        local=Path.home()/'.local/bin/xwayland-satellite'
        satellite=str(local) if os.access(local,os.X_OK) else shutil.which('xwayland-satellite')
        if not satellite:raise RuntimeError('Не найден xwayland-satellite')
        bridge=subprocess.Popen([satellite,display,'-nolisten','tcp','-auth',str(auth)],
                                env=env,stdin=subprocess.DEVNULL,start_new_session=True)
        try:
            client={'DISPLAY':display,'XAUTHORITY':str(auth),'SDL_VIDEO_DRIVER':'x11'}
            deadline=time.monotonic()+7
            while bridge.poll() is None and time.monotonic()<deadline:
                time.sleep(.1)
                probe=subprocess.run(['xrandr','--query'],env={**env,**client},capture_output=True,
                                     timeout=3,text=True)
                if not probe.returncode and set(sizes)<=set(re.findall(r'^\s+(\d+x\d+)\s',probe.stdout,re.M)):
                    break
            else:
                raise RuntimeError('Не удалось получить запрошенные режимы XWayland')
            yield client
        finally:
            if bridge.poll() is None:
                with contextlib.suppress(ProcessLookupError):
                    os.killpg(bridge.pid,signal.SIGTERM)
                try:bridge.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    with contextlib.suppress(ProcessLookupError):
                        os.killpg(bridge.pid,signal.SIGKILL)
                    bridge.wait()

def play(args,env,sizes):
    with contextlib.ExitStack() as stack:
        try:client=stack.enter_context(private_display(sizes))
        except (RuntimeError,OSError,subprocess.SubprocessError) as err:
            print(f'NVIDIA App Linux: {err}. Запуск без дополнительных режимов.',file=os.sys.stderr)
            return os.execvpe(args[0],args,env)
        process=subprocess.Popen(args,env={**env,**client})
        def forward(sig,frame):
            if process.poll() is None:process.send_signal(sig)
        for sig in (signal.SIGTERM,signal.SIGHUP,signal.SIGINT):
            old=signal.signal(sig,forward)
            stack.callback(signal.signal,sig,old)
        status=process.wait()
    raise SystemExit(status if status>=0 else 128-status)
