# NVIDIA App Linux 1.5

**English** · [Русский](README.ru.md)

NVIDIA App Linux is an unofficial control panel for NVIDIA graphics on KDE Plasma. It brings GPU monitoring, driver management, display settings, game profiles, and screen recording together in an interface inspired by the [NVIDIA App](https://www.nvidia.com/en-us/geforce/news/nvidia-app-download-and-features/).

The app runs locally without an NVIDIA account. It uses GPU Screen Recorder for video capture. NVIDIA cloud optimization and ShadowPlay are unavailable.

[Installation](#installation) · [Drivers](#driver-updates) · [Games](#game-library) · [Steam profiles](#steam-profiles-and-physx) · [Upscaling](#fsr-1-upscaling) · [Custom resolutions](#in-game-resolutions) · [Recording](#recording-and-instant-replay) · [Uninstall](#uninstall)

## Installation

Open a terminal in the folder containing the installer. Run it as your regular user, without `sudo`. The installer includes the app.

```sh
sh ./NVIDIA-App-Linux-Install.sh
```

| Option | What it does |
| --- | --- |
| `--check` | Identifies the GPU and previews the installation plan without making changes. |
| `--app-only` | Installs the app and menu shortcut without installing system packages. |

If you downloaded the archive, extract it, open the `nvidia-linux` folder, and run `sh ./install.sh`. Both options work with this script too.

Open **NVIDIA App Linux** from the KDE application menu. To switch from the default Russian interface to English, open **Настройки → Язык интерфейса** and select **English**. You can reopen this guide under **Settings → User guide**.

### Requirements

- **Installer** — Linux x86-64, Python 3.10 or later, and `tar`. Automatic package installation targets CachyOS and Arch Linux with `pacman`. Installer messages are in Russian.
- **Application** — System Electron and Python 3.10 or later. No npm installation or root access is required to run the app.
- **GPU and display controls** — A compatible NVIDIA driver, `nvidia-smi`, `nvidia-settings`, `kscreen-doctor`, and `powerprofilesctl`. The PRIME test uses `prime-run` and `glxinfo`. Individual features depend on the available tools, hardware, and desktop session.

The app reads the first NVIDIA adapter. Testing covered Electron 44, a GeForce 940MX with driver 580.196.07, an internal eDP-1 display, and a Steam library.

### Where files go

| Item | Default path |
| --- | --- |
| Application | `~/.local/share/nvidia-app-linux/` |
| KDE menu shortcut | `~/.local/share/applications/nv-linux.desktop` |
| Game profiles | `~/.config/nv-linux/games.json` |
| Manually added games | `~/.config/nv-linux/library.json` |
| Shared in-game resolutions | `~/.config/nv-linux/native-modes.json` |
| Wine and Proton prefixes | `~/.config/nv-linux/prefixes/` |

The app respects `XDG_DATA_HOME` and `XDG_CONFIG_HOME` when set. You can delete the installer after installation. Existing game profiles stay in place.

To run a portable copy, keep the extracted folder intact and run `./start` from that folder. Run `./menu` to create or refresh its shortcut. The shortcut and Steam launch options use absolute paths. If you move the app, update the shortcut and any Steam command pointing to the old `gpu.py` before deleting the old copy.

### How the installer selects a driver

The installer reads PCI device IDs and, where needed, subsystem IDs from sysfs. The bundled `gpu-ids.json` table uses the NVIDIA 580.196.07 supported chip list and CachyOS CHWD data.

| GPU listed in the table | Selected branch |
| --- | --- |
| Maxwell or Pascal, including the GeForce 940MX | [580xx](https://archlinux.org/news/nvidia-590-driver-drops-pascal-support-main-packages-switch-to-open-kernel-modules/) |
| Supported Turing and newer models | 580xx with the [open kernel module](https://download.nvidia.com/XFree86/Linux-x86_64/580.105.08/README/kernel_open.html) |
| Older supported models | 470xx or 390xx, depending on the PCI ID |

The configured repositories determine the patch release within the selected branch. The installer keeps a working driver. It skips driver installation when it detects existing driver components, an unknown GPU, or multiple GPUs that need different modules. It never falls back to the newest branch.

For a new driver installation, the installer checks for the DKMS module, utilities, settings, and matching kernel headers. It also checks for 32-bit libraries and PRIME on compatible hybrid systems when available. It offers to install Electron if missing.

Review the package list and dependencies before confirming. Polkit or terminal `sudo` handles authentication. The installer skips the package transaction if required packages are missing or an installed package would need an upgrade. It can still install the app and shortcut. It never starts a full system upgrade.

If the module fails to build, check `dkms status` before rebooting. After a successful module installation, restart the computer to load the driver.

## Using version 1.5

### Quick panel and background mode

Open **Settings → Quick panel** or press **Ctrl + Shift + Tab**. The panel is a separate window. It does not inject a recording overlay into a game. On Wayland, the compositor controls placement and may require approval for global shortcuts. If a shortcut conflicts with another app, open the panel from the tray or **Record**.

- Enable **Run in background** to keep recording when the main window closes. Use **Quit** in the tray or Settings to stop the app.
- Enter an HTTPS address to open one browser tab. The browser starts on demand in an isolated session. Downloads, pop-ups, and permission requests are blocked. The back arrow closes the web view and releases its renderer. Page memory use varies by site.
- **Record** accepts a resolution limit up to 7680 × 4320, 1–1000 FPS, VFR or CFR, and 500–500,000 kbps for CBR. Enter 0 for automatic quality. These are requested limits. A low-resolution source cannot supply native 8K detail. GPU Screen Recorder, the display, and the encoder can impose lower limits. Use HEVC or AV1 for 8K and H.264 for CPU encoding. Try 30 or 60 FPS first.

### Game profiles

Open **Graphics → Program settings**. Save the profile and restart the game. Steam games need the launch command described below.

- The frame queue controls DXVK and NVIDIA OpenGL settings. A shorter queue may reduce input lag at the cost of throughput. The FPS cap applies to DXVK and VKD3D-Proton. Shader cache options request NVIDIA OpenGL and Mesa disk cache limits. They leave existing files intact.
- [Zink](https://docs.mesa3d.org/drivers/zink.html) runs OpenGL over Vulkan on compatible Mesa installations. The Proton option selects DXVK for D3D9–11 and VKD3D-Proton for D3D12 when the runner provides them. WineD3D is an OpenGL alternative for older Direct3D games. Choose the system default to undo the overrides.
- **System → Displays → Adaptive Sync** is available only when KScreen reports VRR. Per-game G-SYNC settings request VRR for NVIDIA OpenGL. The monitor, connection, and compositor determine whether it works. There is no software switch between G-SYNC hardware generations.

### Optional Windows game components

**Settings → OptiScaler** downloads a fixed [OptiScaler 0.9.5 release](https://github.com/optiscaler/OptiScaler/releases/tag/v0.9.5) and libraries from [Intel](https://github.com/intel/xess) and [NVIDIA](https://github.com/NVIDIA/DLSS). The downloader requires 7zip and verifies SHA-256 hashes in `engines.json`. Allow about 567 MiB in `$XDG_DATA_HOME/nv-linux/engines` plus temporary download space. This step leaves games untouched.

1. Close the game. Only use this with offline single-player Windows x64 games that already integrate DLSS 2+, FSR 2+, or XeSS. Keep it out of anti-cheat games. Native Linux games can use the separate FSR 1 Vulkan option.
2. Disable FSR 1 in the profile and save it. Under **OptiScaler**, select FSR 2.1, 2.2, 3.1, XeSS SDK 1.3.1, 2.1.1, or 3.0.2. RTX users can select DLSS 3.7.20 or 310.9.16. [The DLSS 5 fork](https://github.com/Skynizz/optiscaler-dlss5) requires RTX and a separate model. It is not included.
3. Start with frame generation off. DX12 options include experimental FSR frame generation and Intel XeFG 2×, 3×, or 4×. The latter two request Intel multi-frame generation. NVIDIA DLSS MFG is separate. XeSS-SR requires DP4a. Intel SDKs 2.1.1 and 3.0.2 share the same SR binary. XeFG 2× uses the older FG libraries with SDK 2.1.1. Other XeFG modes use the 3.0.2 libraries. Support varies by GPU and game. OptiScaler frame generation requires its own menu component.
4. Click **Connect game EXE**, select the game's actual executable for Steam, and confirm the path. The app adds `version.dll`, `OptiScaler.ini`, and `NVLinux-Opti/` next to it. Conflicting files stop installation. Start the game using its linked profile, then enable a compatible in-game upscaler.
5. Close the game and use **Disable and remove** before changing versions, moving the game, or uninstalling this app. Changed DLLs block automatic removal. Edited INI files are backed up. Managed game paths are saved in `nv-linux/engines.json` in your configuration directory.

### GPU controls and monitoring

**System → Performance** offers PowerMizer, a +15 or +30 MHz core offset with a 0 MHz reset, and a 100% fan boost with a return to automatic control. The fan control requires a single controllable NVIDIA fan. These controls use NV-CONTROL and check the value after applying it. Polkit can request administrator authorization for the selected change. An unsupported driver or laptop controller can still reject the request. Overclocking can cause crashes or overheating. Restore defaults before exiting.

A C++ helper polls NVML while monitoring is active. The app stops polling when hidden and falls back to `nvidia-smi` if needed. The UI still uses Electron and the configuration backend still uses Python. To rebuild the helper, run `g++ -std=c++17 -O2 runtime/monitor.cpp -ldl -o runtime/monitor`.

The default driver selection remains conservative. For a fresh install on an eligible GPU, preview `sh ./install.sh --check --driver open` or `sh ./install.sh --check --driver 610`. The latter requires a matching 610 release in the configured repositories. Generic packages such as `nvidia` must match the installed kernel. These options leave existing drivers in place. The update tool refuses branch changes.

## Language

Choose **Settings → Language** to switch between English, Russian, Spanish, and Ukrainian. The app remembers your choice locally. System dialogs and command-line tools use their own language settings.

## Driver updates

On CachyOS, the in-app updater checks for newer versions of NVIDIA driver packages already installed on your system.

1. Open **Drivers → Check for updates**. This requires `pacman` and `checkupdates` from `pacman-contrib`. The check runs without administrator privileges against a temporary repository database.
2. Review the package names and versions. **Update driver** appears when updates are available. Confirm the list and enter your password only in the system Polkit prompt opened by `pkexec`.
3. Wait for the transaction to finish. If DKMS reports an error, check the module build for your installed kernel before restarting. Otherwise, restart after a successful update.

The updater keeps the current branch and package names, including installed OpenCL and 32-bit variants. It excludes the kernel and unrelated packages. It checks the [pacman transaction](https://man.archlinux.org/man/pacman.8.en) and stops if the package list or versions change, extra dependencies are needed, or signature verification fails. Installation uses signed archives with repositories disabled for that transaction. Normal pacman hooks, including DKMS and initramfs generation, still run.

**Compatibility warning.** [Arch Linux does not support partial upgrades](https://wiki.archlinux.org/title/partial_upgrade). Even if dependency checks pass, a driver-only update can cause compatibility problems, especially with a custom kernel. Back up important data first.

## Game library

Open **Games** to search by title or filter by source. Use the refresh button in the top bar to rescan.

- **Steam** lists installed games from Steam manifests and uses locally cached covers. [Link a profile to Steam](#steam-profiles-and-physx) once for each game that needs custom launch settings.
- **Epic Games** reads the local Epic Games Launcher library cache, including games you own but have yet to install. Installation and launch requests go to the [Epic launcher](https://dev.epicgames.com/docs/epic-games-store/protocol-activation). If the list is empty, open your library in the launcher and refresh the app. **Load Epic covers online** allows downloads from `cdn1.epicgames.com` and is off by default. To use a custom profile, add the installed executable as a separate entry. Games that require launcher authentication may fail to start this way.
- **My games** stores entries you add yourself. Choose **＋ Add game → Select file** or **Select folder**. Folder scans cover up to six levels, 1,500 directories, and 300 candidates. Select one executable, enter a name, and choose how to run it.

Native Linux binaries and AppImages need execute permission. For a Windows EXE, select Wine or Proton. **Custom Wine / Proton** lets you select a specific `wine` or `proton` executable. Proton uses [umu-run](https://github.com/Open-Wine-Components/umu-launcher), which may download a runtime on first launch.

Wine and Proton use separate prefixes by default. You can select an existing prefix manually. **Edit game → Remove from list** removes the entry and its profile. Game files and prefixes stay on disk.

## Steam profiles and PhysX

1. Open **Graphics → Program settings** and select an installed game.
2. Set PRIME, PhysX, the DXVK frame rate limit, OpenGL sync, or the MangoHud overlay for Vulkan. Click **Save profile**.
3. Copy the generated command under **Link profile to Steam**. In Steam, open the game's **Properties → General → Launch Options** and paste the command. Save any existing options first. If you combine commands, keep exactly one `%command%` placeholder.
4. Launch the game through Steam. Steam reads the saved profile on each launch, even when NVIDIA App Linux is closed.

**Use `%command%` only in Steam Launch Options.** Steam replaces it with the game executable. A terminal treats it as a literal file name. To launch Counter-Strike 2 from a terminal with the linked profile, run the following command.

```sh
steam -applaunch 730
```

Testing used the standard Steam client. Flatpak Steam may need access to the application and profile directories.

### PhysX

For a compatible Windows game, select Proton-CachyOS under Steam's compatibility settings. Enable **PhysX acceleration** in the game's profile, save it, and enable PhysX in the game if available.

The profile requests the NVIDIA GPU through PRIME and sets `PROTON_NVIDIA_LIBS=1` to expose libraries including CUDA. Acceleration depends on the game, PhysX version, and Proton libraries. Enable this only for games that need it. There is no global PhysX CPU/GPU selector. The PRIME test identifies the OpenGL adapter and cannot verify PhysX acceleration. See the [Proton-CachyOS documentation](https://github.com/CachyOS/proton-cachyos/blob/cachyos_main/README.md).

## FSR 1 upscaling

Open **Graphics → Program settings**, select a game, and choose a **Game upscaling** mode. Adjust render scale and sharpness, save the profile, and restart the game. Steam games need a [linked profile](#steam-profiles-and-physx).

| Mode | Setup | Example at 77% on a 1366 × 768 display |
| --- | --- | --- |
| FSR 1 · Proton / Wine | Use a compatible [Proton-CachyOS](https://github.com/CachyOS/proton-cachyos/releases) or Wine-CachyOS build. Choose fullscreen and the indicated render resolution in the game. | Select 1052 × 592 in the game. |
| FSR 1 · Vulkan 64-bit | For a native 64-bit Vulkan game, select fullscreen and the native display resolution. | Select 1366 × 768. The layer requests rendering at 1052 × 591. |

The Wine profile sets `WINE_FULLSCREEN_FSR`, `WINE_FULLSCREEN_FSR_CUSTOM_MODE`, and `WINE_FULLSCREEN_FSR_STRENGTH`. Proton-CachyOS uses X11 through XWayland for this mode. Other builds may ignore these variables.

The experimental [Radiant](https://github.com/alphanu1/radiant) Vulkan layer applies only to the selected game. It processes the entire frame, including text. Some engines ignore the requested size. For games with anti-cheat, prefer the game's built-in upscaling. See the [build instructions and licenses](runtime/fsr/BUILD.md).

Both filters are off by default. Selecting one disables extra resolutions in that profile. Avoid applying two upscalers at once. If performance drops or a game fails to start, select **Off**, save the profile, and restart the game. [NVIDIA DLSS](https://www.nvidia.com/en-us/geforce/technologies/dlss/) requires a GeForce RTX GPU and game support. The GeForce 940MX cannot run DLSS.

When upgrading from version 1.3, select a new FSR mode manually. Older FSR and NVIDIA Image Scaling filters stay inactive. A saved fixed resolution becomes an option in compatible game menus. The app no longer forces stretching.

## In-game resolutions

Use this option to add choices to a compatible game's resolution menu while keeping the KDE desktop at its current resolution. The app leaves the final choice to you.

### Counter-Strike 2 example

1. Open **System → Displays → ＋ Custom resolution → In-game menus**. Enter a width and height or choose a preset. Click **Add**. If the resolution is already listed, click **Done**.
2. Open **Graphics → Program settings**, select CS2, enable **In-game resolutions**, and save the profile. [Link it to Steam](#steam-profiles-and-physx) once. You can reopen the shared list with **Edit list**.
3. Restart CS2 through Steam. Open its video settings, select fullscreen, choose **4:3**, and check the resolution list. Borderless mode may disable the selector.

On a 1366 × 768 panel, **1366 × 1024** is close to 4:3 and **1368 × 1026** is exactly 4:3. Images larger than the physical panel are scaled to fit. The shared list holds up to 32 resolutions. To offer just one size to a single X11 game, choose **Per-game resolution** in its profile, enter the dimensions, save, and restart the game.

To disable extra resolutions, turn off **In-game resolutions**, clear any per-game resolution, save the profile, and restart. Restore the original Steam launch options to disconnect the whole profile.

### Requirements and limitations

For native games with X11 support, the app starts a separate XWayland instance inside a Wayland session. Games may filter the available modes. Testing confirmed that the SDL library shipped with CS2 detected 1366 × 1024 in Steam Linux Runtime. The CS2 menu itself has not been verified.

This feature requires `xauth`, `xrandr`, and an `xwayland-satellite` build with `wp_viewporter` scaling support. The app prefers `~/.local/bin/xwayland-satellite`. Testing used build 0.8.3-15-g42184a8. On the test laptop, the system's 0.8.3 build resized the window back to the desktop dimensions.

If the app cannot create a display or retrieve its modes, the game starts without the extra list. The bundled XWayland 24.1.15 build for Linux x86-64 is updated separately from system packages. See [XWayland build instructions](runtime/BUILD.md).

## KDE display settings

Open **System → Displays** and choose an active monitor. Adjust resolution, refresh rate, scale, orientation, or brightness. Click **Apply** and confirm within **15 seconds**.

If you cancel, close the window, or let the timer expire, a separate process asks KScreen to restore the previous settings. Recovery requires a working KDE session and a connected monitor. The app lists active outputs and modes reported by KScreen. Open **KDE display settings** for more options.

### Add a custom desktop resolution

1. Choose a monitor under **System → Displays** and open **＋ Custom resolution → KDE desktop**.
2. Enter the width and height in pixels, refresh rate in Hz, and a CVT timing option. Decimal values accept a comma or a period.
3. Click **Add**. The app refreshes the KScreen list and selects the new mode. The reported refresh rate may differ slightly from your request.
4. Click **Apply** and confirm within 15 seconds. Canceling restores the previous mode and keeps the new entry in the list. You can remove an inactive custom mode from the same dialog.

The KDE desktop tab requires [KScreen custom mode support](https://github.com/KDE/libkscreen/blob/master/src/doctor/doctor.cpp). The tab is unavailable if KScreen cannot report custom modes. Laptop panels may reject some timings. For game-only choices, use [In-game menus](#in-game-resolutions).

## Graphics and power

- **System → Performance** displays readings from `nvidia-smi` and hides unavailable sensors. PowerMizer settings apply to the current session. The Linux power profile affects the entire system. Apply each setting separately.
- **Settings → Sensor polling** controls how often the app reads GPU sensors. Frequent polling can keep a discrete GPU awake. Select **Manual** to reduce polling on battery power.
- **Graphics → Global settings** writes an NVIDIA OpenGL profile to `~/.nv/nvidia-application-profiles-rc.d/nv-linux`. Restart the target application to use it. These settings affect OpenGL only. To remove the profile, click **Default settings** and then **Apply**.

## Recording and instant replay

Recording requires GPU Screen Recorder with IPC support. Testing used version 6.2.3. Wayland also requires PipeWire, a screen capture portal, and DMA-BUF frame sharing.

1. Open **Record**. Choose the frame rate, quality, and encoder. **GPU → CPU** allows software encoding if the hardware encoder is unavailable. System audio and microphone capture have separate switches.
2. Click **Start recording**. On Wayland, select a window or screen in the KDE dialog. On X11, the recorder captures the screen.
3. Pause or stop the recording as needed. You can minimize the app while recording. Quitting the app stops capture.

Recordings use H.264, HEVC, or AV1 in MP4 files under **NVIDIA App Linux** in your system's Videos directory. The gallery shows the 40 most recent files.

For instant replay, select 15, 30, 60, or 120 seconds and click **Enable replay**. The app uses disk storage for large replay settings and RAM for smaller buffers. **Save replay** writes the available portion to disk. Stopping replay clears unsaved footage.

Enable **Keyboard shortcuts** to use **Alt + F9** to start or stop the selected mode and **Alt + F10** to save a replay. Shortcuts remain active until you close the app. Registration depends on KDE support and whether another application already uses the shortcut.

## Tests and diagnostics

From the application folder, run the automated tests with Python.

```sh
python3 -B -m unittest tests installer_tests extras_tests
node capture_tests.js
```

The tests cover driver selection and update filtering, shortcut creation, local games, scaling, profiles, input validation, PowerMizer, and display rollback. They use simulated package transactions and temporary installation directories.

To read the current system state, run `./gpu.py snapshot`. To preview the installer plan, run `sh ./install.sh --check`.

## Uninstall

1. Restore the original launch options for linked Steam games. Reset the global OpenGL profile and restore any display or power settings you want to keep.
2. Close the app. From its folder, run `./menu remove` to remove the menu shortcut.
3. Delete the application folder. Game profiles, Wine and Proton prefixes, recordings, and system packages remain in place. Electron stores interface preferences in its configuration directory for NVIDIA App Linux.

## Credits

NVIDIA, GeForce, and PhysX are trademarks of their respective owners. The logo comes from [NVIDIA](https://www.nvidia.com/) and two banners come from the [Game Ready Drivers page](https://www.nvidia.com/en-us/geforce/game-ready-drivers/). The main background was prepared for this interface. The archive excludes game cover art.
