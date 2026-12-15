"""Offline installer checks. No system changes or package downloads."""
import contextlib
import io
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import setup_linux as setup


def card(device,driver='',vendor='10de'):
    return ('0000:01:00.0',vendor,device,'1043','10ce',driver)


class InstallerTests(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)
        self.app=self.root/'nvidia-app-linux'
        self.link=self.root/'applications/nv-linux.desktop'
        self.gpus=[card('134d'),card('1234',vendor='8086')]
        self.targets=setup.recommendation(self.gpus)[0]
        for ctx in (contextlib.redirect_stdout(io.StringIO()),
                    patch.dict(os.environ,XDG_DATA_HOME=str(self.root),XDG_CURRENT_DESKTOP='test')):
            ctx.__enter__()
            self.addCleanup(ctx.__exit__,None,None,None)

    def test_device_table(self):
        for gpu,package in [('134d','580xx'),('1c82','580xx'),('1e07','580xx-open'),
                            ('2684','580xx-open'),('1180','470xx'),('0dc0','390xx')]:
            self.assertEqual(setup.recommendation([card(gpu)])[0][0],'nvidia-'+package+'-dkms')
        self.assertIsNone(setup.identify('1140','0000','0000'))
        self.assertIsNotNone(setup.identify('1140','1019','0799'))

    def test_no_guessing(self):
        for cards in ([],[card('ffff')],[card('134d'),card('1180')],[card('1234',vendor='8086')]):
            self.assertIsNone(setup.recommendation(cards)[0])
        for driver,installed,version in [('vfio-pci',{},''),('nvidia',{},'580.196.07'),
            ('nouveau',{'nvidia-open-dkms':'620.1'},''),('',{'nvidia-580xx-utils':'580.2'},'')]:
            self.assertEqual(setup.decision([card('134d',driver)],self.targets,installed,version),[])

    def test_kernel(self):
        folder=self.root/'custom'
        folder.mkdir()
        (folder/'pkgbase').write_text('linux-zen')
        self.assertEqual(setup.headers('custom',{'linux-zen':'6.0'},self.root),['linux-zen-headers'])
        (folder/'build').mkdir()
        (folder/'build/Makefile').touch()
        self.assertEqual(setup.headers('custom',{},self.root),[])

    def test_dependencies(self):
        plan=dict.fromkeys(self.targets,'580.196.07-1')
        setup.validate_plan(self.targets,{},plan)
        for override in ({'nvidia-open':'620.1'},{'linux':'6.10'},{'glibc':'2.41'},
                         {'nvidia-580xx-utils':'580.196.11'},{'nvidia-580xx-utils':'620.1'}):
            with self.assertRaises(ValueError):
                setup.validate_plan(self.targets,{'glibc':'2.40'},{**plan,**override})
        with self.assertRaises(ValueError):
            setup.validate_plan(['linux-headers'],{'linux':'6.0'},{'linux-headers':'6.1'})

    def test_fresh_hybrid(self):
        packages={name:'580.196.07-2' for name in [*self.targets,'lib32-nvidia-580xx-utils']}
        packages.update({'dkms':'3.0','nvidia-prime':'1.0','linux-headers':'6.0'})
        def read(cmd,timeout=15):
            if cmd[0]=='modinfo':return '580.196.07'
            if cmd[1]=='-Q':return 'linux 6.0'
            if cmd[1]=='-Slq':return '\n'.join([*packages,'nvidia-open-dkms'])
            self.assertEqual(cmd[1],'-Sp')
            return '\n'.join(k+' '+v for k,v in packages.items())
        with patch.object(setup,'read_command',read),patch.object(setup,'text',return_value=''), \
             patch.object(setup,'PAC',__file__),patch.object(setup,'headers',return_value=['linux-headers']), \
             patch.object(setup.shutil,'which',return_value='electron44'),patch.object(setup,'ask',return_value=True) as ask, \
             patch.object(setup,'authorize') as authorize:
            setup.packages(self.gpus,self.targets,True)
            authorize.assert_not_called()
            ask.assert_not_called()
            self.assertTrue(setup.packages(self.gpus,self.targets,False))
            self.assertCountEqual(authorize.call_args.args[0],[k+'='+v for k,v in packages.items()])
            ask.return_value=False
            setup.packages(self.gpus,self.targets,False)
            authorize.assert_called_once()
            del packages['linux-headers']
            with self.assertRaises(ValueError):setup.packages(self.gpus,self.targets,False)

    def test_desktop(self):
        setup.install_app(setup.ROOT,self.app,self.link)
        self.assertIn(f'Exec="{self.app}/start"',self.link.read_text())
        self.assertIn(f'Icon={self.app}/assets/icon.png',self.link.read_text())
        for guide in ('README.md','README.ru.md','engines.json','panel.html','panel.js','runtime/monitor'):
            self.assertEqual((self.app/guide).read_bytes(),(setup.ROOT/guide).read_bytes())
        (self.app/'notes.txt').write_text('keep')
        setup.install_app(setup.ROOT,self.app,self.link)
        self.assertEqual((self.app/'notes.txt').read_text(),'keep')
        self.link.write_text('other')
        with self.assertRaises(ValueError):setup.install_app(setup.ROOT,self.app,self.link)
        self.assertEqual(self.link.read_text(),'other')

    def test_foreign_folder(self):
        self.app.mkdir()
        with self.assertRaises(ValueError):setup.install_app(setup.ROOT,self.app,self.link)
        self.assertFalse(self.link.exists())


if __name__=='__main__':unittest.main()
