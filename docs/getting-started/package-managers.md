---
title: "Package managers and other build systems"
sidebar_position: 2
---

## Bazel

Please refer to [hedronvision/bazel-make-cc-https-easy](https://github.com/hedronvision/bazel-make-cc-https-easy).

## Packages for Linux Distributions

Alternatively, you may install a package specific to your Linux distribution. Since so few distributions currently have a package for cpr, most users will not be able to run your program with this approach.

Currently, we are aware of packages for the following distributions:

* [Arch Linux (AUR)](https://aur.archlinux.org/packages/cpr)
* [Fedora Linux](https://src.fedoraproject.org/rpms/cpr)

If there's no package for your distribution, try making one! If you do, and it is added to your distribution's repositories, please submit a pull request to add it to the list above. However, please only do this if you plan to actively maintain the package.

## NuGet Package

For Windows, there is also a libcpr NuGet package available. Currently, x86 and x64 builds are supported with release and debug configuration.

The package can be found here: [NuGet.org](https://www.nuget.org/packages/libcpr/)

## Port for macOS

On macOS you may install cpr via [MacPorts.org](https://ports.macports.org/port/cpr/) (arm64, x86_64, powerpc)

## Building cpr - Using vcpkg

You can download and install cpr using the [vcpkg](https://github.com/Microsoft/vcpkg) dependency manager:
```bash
git clone https://github.com/Microsoft/vcpkg.git
cd vcpkg
./bootstrap-vcpkg.sh
./vcpkg integrate install
./vcpkg install cpr
```
The `cpr` port in vcpkg is kept up to date by Microsoft team members and community contributors. If the version is out of date, please [create an issue or pull request](https://github.com/Microsoft/vcpkg) on the vcpkg repository.

## Building cpr - Using Conan

You can download and install `cpr` using [Conan](https://conan.io/). See the [Conan CMake integration guide](https://docs.conan.io/2/integrations/cmake.html) and the [CPR CMake Conan example](https://github.com/libcpr/example-cmake-conan).

The `cpr` package in Conan is kept up to date by Conan contributors. If the version is out of date, please [create an issue or pull request](https://github.com/conan-io/conan-center-index) on the `conan-center-index` repository.

## Building cpr with Meson

Meson is available in all Linux/BSD distros and on MacOS in their main repository. Once installed just make a directory `cpr_test` and enter it and run:

``` bash
meson init -l cpp -n cpr-test
```

It creates a .cpp file in the directory root and a meson.build just like this.

Now to make `cpr` available to the project, make a `subprojects` directory and install it with:

``` bash
meson wrap install cpr
```

This creates a meson wrap file in `subprojects/cpr.wrap`. We then need to add it as a dependency in the `meson.build` file:

```conf
project('cpr-test', 'cpp',
  version : '0.1',
  default_options : ['warning_level=3', 'cpp_std=c++17'])

cpr_dep = dependency('cpr')

exe = executable('cpr-test', 'cpr_test.cpp', dependencies: [ cpr_dep ], install: true)

test('basic', exe)
```

and now just paste the example usage in the top of page in the new .cpp file, do some modification and build/compile the project:

``` bash
meson setup builddir --wipe
meson compile -C builddir
./builddir/cpr-test
```

For more information, see the [Meson website](https://mesonbuild.com/).
