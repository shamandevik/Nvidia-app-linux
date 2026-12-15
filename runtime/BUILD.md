# Xwayland for native games

Xwayland 24.1.15, x86-64, built for this Linux system. This copy is only selected by xwayland-satellite when launching a game with virtual modes enabled. It is not installed over the desktop server. The local patch adds a list of emulated resolutions and supports scaling down via Wayland viewporter on the private display.

To rebuild with the X.Org development dependencies, Meson and Ninja installed, run in a separate build directory with virtual-sizes.patch copied into it.

```sh
curl -fLO https://www.x.org/releases/individual/xserver/xwayland-24.1.15.tar.xz
echo '7311b4bcda22cfc19cb99680eb1c35cfc1ea885981310639f0429fe2948c122e  xwayland-24.1.15.tar.xz' | sha256sum -c -
tar xf xwayland-24.1.15.tar.xz
patch -d xwayland-24.1.15 -p1 <virtual-sizes.patch
meson setup xbuild xwayland-24.1.15 --prefix=/usr --buildtype=release -Doptimization=2 -Dxvfb=false -Ddocs=false -Ddevel-docs=false -Ddocs-pdf=false -Dxdmcp=false -Dsecure-rpc=false -Dxkb_output_dir=/var/lib/xkb -Dxkb_bin_dir=/usr/bin -Dxkb_dir=/usr/share/X11/xkb --wrap-mode=nofallback
ninja -C xbuild hw/xwayland/Xwayland
```

Copy the resulting executable to this runtime directory. The source and xtrans notices are included here. The private server is independent of the system package and needs a separate rebuild for upstream updates.
