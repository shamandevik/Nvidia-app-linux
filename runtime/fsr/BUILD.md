# FSR 1 for 64-bit Vulkan applications

This directory contains a local build of the [Radiant Vulkan layer](https://github.com/alphanu1/radiant/tree/85f9f98ba13061f14ceeb6b938e61b883fa55720). The launcher selects it explicitly for individual profiles. The patch limits the workspace to the layer and disables daemon configuration when NVLINUX_FSR is set. No system layer manifest or service is required. The binary is for x86-64 Linux. See the accompanying license files for Radiant, ash and FidelityFX.

To rebuild, start in this directory with Git, Rust, Cargo and glslang installed.

```sh
dest="$PWD"
build=$(mktemp -d)
git clone https://github.com/alphanu1/radiant.git "$build"
cd "$build"
git checkout 85f9f98ba13061f14ceeb6b938e61b883fa55720
git apply "$dest/standalone.patch"
cargo build --release -p radiant-layer
install -m 755 target/release/libradiant_layer.so "$dest/libradiant_layer.so"
```
