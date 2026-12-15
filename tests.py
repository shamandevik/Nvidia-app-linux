"""Run with python3 -B tests.py. Never uses the real display or driver for writes."""
import contextlib, io, json, os, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import gpu

class Tests(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)
        for key,value in dict(CONFIG=self.root/'nv-linux',GLFILE=self.root/'rc.d/nv-linux').items():
            m=patch.object(gpu,key,value)
            m.start()
            self.addCleanup(m.stop)
        self.display={'name':'eDP-1','currentModeId':'1','modes':[{'id':'1'},{'id':'4'}],
                      'scale':1,'brightness':1,'rotation':1}

    def test_bad_values(self):
        for k,v in [('mode','3'),('rotation','oops'),('scale',5),('brightness',0),('foo','bar')]:
            with self.assertRaises(ValueError):gpu.display_args(self.display,{k:v})
        with self.assertRaises(ValueError):gpu.game_env({'fps':-9})
        with self.assertRaises(ValueError):gpu.game_env({'LD_PRELOAD':'test'})
        with self.assertRaises(ValueError):gpu.gpu_power('9')
        with self.assertRaises(ValueError):gpu.set_gl({'GLLogMaxAniso':7})

    def test_display(self):
        args,undo=gpu.display_args(self.display,dict(mode='4',rotation='right',scale=1.25,brightness=75))
        self.assertEqual(args,['output.eDP-1.mode.4','output.eDP-1.rotation.right','output.eDP-1.scale.1.25','output.eDP-1.brightness.75'])
        self.assertEqual(undo,['output.eDP-1.mode.1','output.eDP-1.rotation.none','output.eDP-1.scale.1','output.eDP-1.brightness.100'])

    def test_confirmation(self):
        for response,kept in [('keep',True),('undo',False),('',False),('timeout',False)]:
            out=io.StringIO()
            calls=[]
            screens=[[self.display],[{**self.display,'currentModeId':'4'}]]
            with patch.object(gpu,'screens',side_effect=screens),patch.object(gpu,'run',side_effect=lambda *v:calls.append(v)),patch('time.sleep'),patch('sys.stdin',io.StringIO(response)),patch('select.select',return_value=([] if response=='timeout' else [1],[],[])),contextlib.redirect_stdout(out):
                self.assertEqual(gpu.display_guard({'name':'eDP-1','settings':{'mode':'4'}}),{'kept':kept})
            self.assertEqual(len(calls),1 if kept else 2)
            self.assertEqual(calls[-1][-1],'output.eDP-1.mode.'+('4' if kept else '1'))
            self.assertTrue(json.loads(out.getvalue())['preview'])

    def test_failed_display(self):
        with patch.object(gpu,'screens',return_value=[self.display]),patch.object(gpu,'run') as command,patch('time.sleep'):
            with self.assertRaises(ValueError):gpu.display_guard({'name':'eDP-1','settings':{'mode':'4'}})
            self.assertEqual(command.call_args.args,('kscreen-doctor','output.eDP-1.mode.1'))

    def test_game(self):
        profile=dict(prime=True,hud=True,physx=True,fps=60,vsync='0')
        with patch.object(gpu,'library',return_value=[{'id':'123'}]):
            self.assertEqual(gpu.game_save(dict(id='123',values=profile)),{'123':profile})
        env={**os.environ,'XDG_CONFIG_HOME':str(self.root)}
        result=subprocess.check_output([sys.executable,gpu.__file__,'launch','123',sys.executable,'-c',
                 'import os,sys; print(os.environ["__GLX_VENDOR_LIBRARY_NAME"],os.environ["PROTON_NVIDIA_LIBS"],os.environ["DXVK_FRAME_RATE"],os.environ["MANGOHUD"],sys.argv[1])','two words'],text=True,env=env)
        self.assertEqual(result.strip(),'nvidia 1 60 1 two words')
        self.assertEqual(gpu.game_env({}),{})

    def test_custom_lists(self):
        output='\x1b[01;32mOutput: \x1b[0m1 eDP-1 uuid\nCustom modes: None\nOutput: 2 HDMI-A-1 uuid\nCustom modes:\n  0: 1152x720@59.92 (reduced blanking)\n  1: 1024x768@75.00\nGeometry: 0,0'
        modes=gpu.custom_lists(output)
        self.assertEqual(modes['eDP-1'],[])
        self.assertEqual(modes['HDMI-A-1'][1],dict(index=1,width=1024,height=768,hz=75))

    def test_custom_add_delete(self):
        old={**self.display,'custom':[],'modes':[dict(id='1',size=dict(width=1366,height=768),refreshRate=60)]}
        new=dict(id='6',size=dict(width=1152,height=720),refreshRate=59.916)
        entry=dict(index=0,width=1152,height=720,hz=59.92)
        after={**old,'custom':[entry],'modes':old['modes']+[new]}
        query=dict(name='eDP-1',width=1152,height=720,millihertz=59940,blanking='reduced')
        with patch.object(gpu,'screens',side_effect=[[old],[after],[after],[old]]),patch.object(gpu,'run',return_value='') as cmd,patch('time.sleep'):
            self.assertEqual(gpu.change_custom(query)['selected'],'6')
            cmd.assert_called_with('kscreen-doctor','output.eDP-1.addCustomMode.1152.720.59940.reduced')
            gpu.change_custom(dict(name='eDP-1',target=entry),True)
            cmd.assert_called_with('kscreen-doctor','output.eDP-1.removeCustomMode.0')
        with patch.object(gpu,'screens',return_value=[{**after,'currentModeId':'6'}]),patch.object(gpu,'run') as cmd:
            with self.assertRaises(ValueError):gpu.change_custom(dict(name='eDP-1',target=entry),True)
            for change in (dict(width=0),dict(height=True),dict(millihertz=60),dict(blanking='invalid')):
                with self.assertRaises(ValueError):gpu.change_custom({**query,**change})
            cmd.assert_not_called()

    def test_steam_placeholder(self):
        proc=subprocess.run([sys.executable,gpu.__file__,'launch','730','%command%'],text=True,capture_output=True)
        self.assertEqual(proc.returncode,2)
        self.assertIn('steam -applaunch 730',proc.stderr)
        self.assertNotIn('Traceback',proc.stderr)

    def test_profile_only_mode(self):
        for res in [dict(width=1280,height=960),dict(width=1280,height=960,scale='stretch')]:
            with patch('native.play') as play,patch('os.execvpe') as run:
                gpu.execute(['/path with spaces/game','-dev'],{'resolution':res})
                self.assertEqual(play.call_args.args[0],['/path with spaces/game','-dev'])
                self.assertEqual(play.call_args.args[2],['1280x960'])
                run.assert_not_called()
        with self.assertRaises(ValueError):gpu.game_env({'resolution':dict(width=100,height=100)})

    def test_native_list(self):
        size={'width':1366,'height':1024}
        self.assertEqual(gpu.edit_modes(size),[size])
        for invalid in [size,dict(width=9999,height=900),dict(width='1',height=10),dict(width=0,height=768)]:
            with self.assertRaises(ValueError):gpu.edit_modes(invalid)
        self.assertEqual(gpu.edit_modes(dict(width=1280,height=960))[0],size)
        self.assertEqual(gpu.edit_modes(dict(**size,remove=True)),[dict(width=1280,height=960)])

    def test_native_launch(self):
        with patch.object(gpu,'library',return_value=[{'id':'730'}]):
            gpu.game_save(dict(id='730',values={'nativeModes':True}))
        with patch('native.play') as play,patch('os.execvpe') as run:
            gpu.launch(['730','game'])
            run.assert_called_once()
            play.assert_not_called()
            gpu.edit_modes(dict(width=1366,height=1024))
            gpu.launch(['730','game','-novid'])
            self.assertEqual(play.call_args.args[0],['game','-novid'])
            self.assertEqual(play.call_args.args[2],['1366x1024'])
            self.assertEqual(run.call_count,1)
        with self.assertRaises(ValueError):
            gpu.game_env({'nativeModes':True,'resolution':dict(width=1280,height=960,scale='stretch')})

    def test_native_fallback(self):
        import native
        with patch.object(native,'private_display',side_effect=RuntimeError('test')),patch('os.execvpe') as run,contextlib.redirect_stderr(io.StringIO()):
            native.play(['game','argument'],{},['1366x1024'])
            run.assert_called_once_with('game',['game','argument'],{})

    def test_profile(self):
        values={'GLLogMaxAniso':4,'GLSyncToVblank':False}
        self.assertEqual(gpu.set_gl(values),values)
        self.assertEqual(gpu.set_gl({}),{})
        self.assertFalse(gpu.GLFILE.exists())
        gpu.GLFILE.write_text('{"rules":[]}')
        with self.assertRaises(ValueError):gpu.set_gl(values)
        self.assertEqual(gpu.GLFILE.read_text(),'{"rules":[]}')

    def test_power(self):
        with patch.object(gpu,'run') as cmd, patch.object(gpu,'nv',return_value='1'):
            self.assertEqual(gpu.gpu_power('1'),'1')
            cmd.assert_called_once_with('nvidia-settings','-a','[gpu:0]/GPUPowerMizerMode=1')
            with self.assertRaises(ValueError):gpu.gpu_power('2')

    def test_driver_filter(self):
        import drivers
        names=['nvidia-580xx-dkms','lib32-nvidia-580xx-utils','opencl-nvidia-580xx',
               'nvidia-580xx-settings','linux','glibc','nvidia-prime','linux-firmware-nvidia']
        installed=[[k,'1'] for k in names]
        output='\n'.join(k+' 1 -> 2' for k in names+['nvidia-open','nvidia-utils'])
        plan=drivers.candidates(installed,output)
        self.assertEqual({name for name,_,_ in plan},set(names[:4]))
        expected=[[n,v] for n,_,v in plan]
        drivers.verify(plan,expected)
        for invalid in [expected[:-1],expected+[['linux','2']],expected+[['nvidia-open','2']],[[n,'3'] for n,v in expected]]:
            with self.assertRaises(ValueError):drivers.verify(plan,invalid)

    def test_upscale(self):
        for mode in ('wine-fsr','vulkan-fsr'):
            up=dict(filter=mode,width=1366,height=768,percent=77,sharp=60)
            opts=dict(upscale=up)
            with self.assertRaises(ValueError):gpu.game_env(dict(**opts,nativeModes=True))
            for invalid in [dict(percent=100),dict(sharp=101),dict(filter='dlss'),dict(width=1)]:
                with self.assertRaises(ValueError):gpu.game_env(dict(upscale={**up,**invalid}))
            args=['/path with spaces/game','--','--flag']
            with patch('os.execvpe') as run,patch.dict(os.environ,{},clear=True):
                gpu.execute(args,opts)
                self.assertEqual(run.call_args.args[:2],(args[0],args))
                env=run.call_args.args[2]
                if mode=='wine-fsr':
                    self.assertEqual(env['WINE_FULLSCREEN_FSR'],'1')
                    self.assertEqual(env['WINE_FULLSCREEN_FSR_CUSTOM_MODE'],'1052x592')
                    self.assertEqual(env['WINE_FULLSCREEN_FSR_STRENGTH'],'2')
                    self.assertNotIn('VK_INSTANCE_LAYERS',env)
                else:
                    self.assertEqual(env['RADIANT_SCALE'],'0.77')
                    self.assertEqual(env['RADIANT_SHARPNESS'],'0.80')
                    self.assertEqual(env['RADIANT_BACKEND'],'fsr1')
                    self.assertEqual(env['VK_INSTANCE_LAYERS'],'VK_LAYER_RADIANT_upscale')
                    self.assertNotIn('WINE_FULLSCREEN_FSR',env)

    def test_legacy_scaling(self):
        for mode in ('fsr','nis'):
            up=dict(filter=mode,width=1366,height=768,percent=77,sharp=60)
            with patch('os.execvpe') as run,patch.dict(os.environ,{},clear=True):
                gpu.execute(['game','flag'],dict(upscale=up,fps=60))
                run.assert_called_once_with('game',['game','flag'],{'DXVK_FRAME_RATE':'60','VKD3D_FRAME_RATE':'60'})
            with patch.object(gpu,'library',return_value=[dict(id='100')]):
                with self.assertRaises(ValueError):gpu.game_save(dict(id='100',values={'upscale':up}))

    def test_runtime_layer(self):
        up=dict(filter='vulkan-fsr',width=1366,height=768,percent=77,sharp=60)
        cmd=['/Steam folder/SteamLinuxRuntime_sniper/_v2-entry-point','--verb=waitforexitandrun','--','test game','arg']
        with patch.dict(os.environ,{'VK_INSTANCE_LAYERS':'VK_LAYER_example'},clear=True),patch('os.execvpe') as run:
            gpu.execute(cmd,dict(upscale=up,prime=True))
            name,args,env=run.call_args.args
            self.assertEqual(name,cmd[0])
            self.assertEqual(args[:3],cmd[:3])
            self.assertEqual(args[-2:],cmd[-2:])
            self.assertIn('VK_INSTANCE_LAYERS=VK_LAYER_RADIANT_upscale:VK_LAYER_example',args)
            self.assertEqual(env,{'VK_INSTANCE_LAYERS':'VK_LAYER_example','__NV_PRIME_RENDER_OFFLOAD':'1',
                '__VK_LAYER_NV_optimus':'NVIDIA_only','__GLX_VENDOR_LIBRARY_NAME':'nvidia'})
            gpu.execute(cmd,{})
            self.assertEqual(run.call_args.args[1],cmd)
            with patch.object(gpu,'vulkan_fsr_available',return_value=False):
                gpu.execute(cmd,dict(upscale=up))
                self.assertEqual(run.call_args.args[1],cmd)

    def test_epic(self):
        import library
        path=self.root/'account/sample/library-cache.json'
        path.parent.mkdir(parents=True)
        record=dict(recordType='APPLICATION',owned=True,title='Demo',
                    appId=dict(namespaceId='namespace',itemId='item',appName='name'))
        path.write_text(json.dumps(dict(items=[record,record,dict(record,owned=False),
            dict(record,recordType='DLC'),dict(record,appId={'appName':'?bad'})])))
        games=library.epic_games(self.root)
        self.assertEqual(len(games),1)
        self.assertEqual(games[0]['uri'],'com.epicgames.launcher://apps/namespace%3Aitem%3Aname?action=launch')
        path.write_text('broken')
        self.assertFalse(library.epic_games(self.root))

    def test_local_file(self):
        import library
        folder=self.root/'A game'
        folder.mkdir()
        app=folder/'test game.AppImage'
        app.write_text('#!/bin/sh\nprintf "%s" "$DXVK_FRAME_RATE"\n')
        item=dict(name='Local',path=str(app),kind='native')
        with self.assertRaises(ValueError):gpu.edit_game(item)
        app.chmod(0o700)
        ident=gpu.edit_game(item)
        self.assertTrue(ident.startswith('local-'))
        with self.assertRaises(ValueError):gpu.edit_game(item)
        self.assertEqual(library.scan(folder),[str(app)])
        gpu.game_save(dict(id=ident,values={'fps':60}))
        self.assertEqual(gpu.edit_game(dict(**item,id=ident)) ,ident)
        result=subprocess.check_output([sys.executable,gpu.__file__,'local',ident],
            env={**os.environ,'XDG_CONFIG_HOME':str(self.root)},text=True)
        self.assertEqual(result,'60')
        gpu.edit_game(dict(id=ident,remove=True))
        self.assertTrue(app.exists())
        self.assertNotIn(ident,gpu.games_config())
        self.assertFalse(library.local_games(gpu.CONFIG))

    def test_windows_runners(self):
        import library
        exe=self.root/'Test name.exe'
        exe.touch()
        game=dict(path=str(exe),id='local-'+'f'*32)
        with self.assertRaises(ValueError):library.validate(dict(**game,kind='native'))
        for kind in ['wine','proton']:
            file=self.root/kind
            file.touch(mode=0o700)
            with patch('shutil.which',return_value='/usr/bin/umu-run'):
                cmd,env=library.local_command(dict(**game,kind=kind,runner=str(file)),gpu.CONFIG)
            self.assertEqual(cmd, [str(file) if kind=='wine' else '/usr/bin/umu-run',str(exe)])
            self.assertTrue(env['WINEPREFIX'].endswith('/'+kind))
            if kind=='proton':self.assertEqual(env['PROTONPATH'],str(self.root))
            self.assertFalse(Path(env['WINEPREFIX']).exists())

if __name__=='__main__':unittest.main(verbosity=2)

