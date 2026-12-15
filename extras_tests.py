"""Offline v1.5 tests. Hardware writes are mocked, game files are temporary fixtures."""
from pathlib import Path
from unittest.mock import patch,Mock
import hashlib,os,tempfile,unittest
import gpu,tuning,engines,setup_linux as setup,drivers

class ExtraTests(unittest.TestCase):
    def test_driver_compatibility(self):
        for pkg in ['nvidia-390xx-dkms','nvidia-470xx-utils','nvidia-open','nvidia-open-dkms','nvidia','nvidia-610xx-dkms']:
            self.assertTrue(drivers.DRIVER.fullmatch(pkg))
        self.assertFalse(drivers.DRIVER.fullmatch('nvidia-beta'))
        with self.assertRaises(ValueError):
            drivers.candidates([('nvidia','610.2-1')],'nvidia 610.2-1 -> 620.1-1')
        card=['nvidia-580xx-open-dkms']
        self.assertEqual(setup.driver_variant(card,'open',set(),'linux')[0],'nvidia-open')
        self.assertEqual(setup.driver_variant(card,'610',set(),'linux')[0],'nvidia')
        with self.assertRaises(ValueError):setup.driver_variant(['nvidia-580xx-dkms'],'610',set(),'linux')
        pkgs=['nvidia','nvidia-utils','nvidia-settings']
        setup.check_versions(dict.fromkeys(pkgs,'610.04-1'),pkgs,'610')
        with self.assertRaises(ValueError):setup.check_versions(dict.fromkeys(pkgs,'620.01-1'),pkgs,'610')

    def test_smi_legacy(self):
        with patch.object(gpu,'run',side_effect=[RuntimeError('unknown compute_cap'),'0, GeForce, 390.157, ABC, 45, 70, 5, 800, 1024, 800, 1000, 1000, 1200, P0']):
            result=gpu.metrics()
            self.assertEqual(result['driver'],'390.157')
            self.assertEqual(result['temp'],'45')
            self.assertNotIn('cuda',result)

    def test_options(self):
        self.assertEqual(gpu.game_env({'advanced':{}}),{})
        env=gpu.game_env({'advanced':dict(api='proton',vrr='1',queue=1,cache='4')})
        self.assertIn('dxgi.maxFrameLatency = 1',env['DXVK_CONFIG'])
        self.assertEqual(env['__GL_SHADER_DISK_CACHE_SIZE'],str(4*1024**3))
        self.assertEqual(env['PROTON_USE_WINED3D'],'0')
        self.assertEqual(env['__GL_VRR_ALLOWED'],'1')
        self.assertEqual(gpu.game_env({'advanced':{'api':'zink'}})['GALLIUM_DRIVER'],'zink')
        for invalid in [dict(api='exec'),dict(queue='1'),dict(queue=4),dict(cache='-2'),dict(foo=True)]:
            with self.assertRaises(ValueError):gpu.game_env(dict(advanced=invalid))

    def test_display(self):
        o={'name':'DP-1','currentModeId':'1','modes':[],'scale':1,'rotation':1}
        with self.assertRaises(ValueError):gpu.display_args(o,{'vrrpolicy':'always'})
        o['vrrpolicy']='never'
        self.assertEqual(gpu.display_args(o,{'vrrpolicy':'automatic'}),(['output.DP-1.vrrpolicy.automatic'],['output.DP-1.vrrpolicy.never']))

    def test_tuning(self):
        cmd=Mock(side_effect=['0','','15'])
        self.assertEqual(tuning.adjust(cmd,{'key':'clock','value':15}),15)
        cmd=Mock(side_effect=['15','','0'])
        self.assertEqual(tuning.adjust(cmd,{'key':'clock','value':0}),0)
        cmd=Mock(side_effect=['0','','0'])
        with self.assertRaises(ValueError):tuning.adjust(cmd,dict(key='power',value='1'))
        cmd=Mock()
        for attr,value in [(tuning.CLOCK,'100'),(tuning.FAN,'37'),(tuning.TARGET,'20'),(tuning.POWER,'1;cmd')]:
            with self.assertRaises(ValueError):tuning.assign(cmd,[(attr,value)],True)
        cmd.assert_not_called()
        with tempfile.NamedTemporaryFile() as xauth,patch.dict(os.environ,DISPLAY=':0',XAUTHORITY=xauth.name):
            tuning.assign(cmd,[(tuning.POWER,'1')],True)
            self.assertEqual(cmd.call_args.args[0],'/usr/bin/pkexec')
            self.assertEqual(cmd.call_args.args[-1],tuning.POWER+'=1')

    def test_fan_rollback(self):
        cmd=Mock(side_effect=['0','0','0','60','','','72','1',''])
        with self.assertRaises(ValueError):tuning.adjust(cmd,dict(key='fan',value=1))
        self.assertEqual(cmd.call_args.args[-1],tuning.FAN+'=0')

    def test_offline_components(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            game={'id':'55','source':'steam','folder':str(root)}
            exe=root/'app.exe'
            exe.write_bytes(b'MZ'+bytes(58)+(64).to_bytes(4,'little')+b'PE\x00\x00\x64\x86')
            files={'opti/OptiScaler.dll':b'stub','opti/OptiScaler.ini':b'[Upscalers]\n[FrameGen]\n[XeFG]\n[Libraries]\n[Menu]\n'}
            for key,data in files.items():
                (root/key).parent.mkdir(exist_ok=True)
                (root/key).write_bytes(data)
            manifest={k:[hashlib.sha256(v).hexdigest(),len(v)] for k,v in files.items()}
            with patch.object(engines,'ROOT',root),patch.object(engines,'FILES',manifest):
                def apply(mode='fsr22'):
                    return engines.deploy(game,exe,mode,'off',root/'cfg',gpu.save,'GTX 1650')
                with self.assertRaises(ValueError):apply('dl37')
                game['id']='730'
                with self.assertRaises(ValueError):apply()
                game['id']='55'
                (root/'version.dll').write_bytes(b'other')
                with self.assertRaises(ValueError):apply()
                self.assertEqual((root/'version.dll').read_bytes(),b'other')
                (root/'version.dll').unlink()
                apply()
                self.assertIn('Dx12Upscaler=fsr22',(root/'OptiScaler.ini').read_text())
                self.assertEqual(engines.remove('55',root/'cfg',gpu.save),{})
                self.assertEqual(set(p.name for p in root.iterdir()),{'cfg','app.exe','opti'})
if __name__=='__main__':unittest.main()
