---
layout: default
title: cpr - C++ Requests
---

# Curl for People

C++ Requests is a simple wrapper around [libcurl](http://curl.haxx.se/libcurl) inspired by the excellent [Python Requests](https://github.com/kennethreitz/requests) project.

Despite its name, libcurl's easy interface is anything but, and making mistakes misusing it is a common source of error and frustration. Using the more expressive language facilities of C++17, this library captures the essence of making network calls into a few concise idioms.

Here's a quick GET request:

{% raw %}
```c++
#include <cpr/cpr.h>
#include <iostream>

int main() {
    cpr::Response response = cpr::Get(
        cpr::Url{"https://api.github.com/repos/libcpr/cpr/contributors"},
        cpr::Parameters{{"per_page", "5"}});
    if (response.error) {
        std::cerr << response.error.message << '\n';
        return 1;
    }
    std::cout << response.text << '\n';
    return response.status_code == 200 ? 0 : 1;
}
```
{% endraw %}

And here's [less functional, more complicated code, without cpr](https://gist.github.com/whoshuu/2dc858b8730079602044).

## Features

C++ Requests currently supports:

* Custom headers
* URL-encoded parameters
* URL-encoded POST values
* Multipart form POST upload
* File POST upload
* Basic authentication
* Digest authentication
* NTLM authentication
* Connection and request timeout specification
* Low-speed timeouts and transfer rate limits
* Asynchronous requests
* :cookie: support!
* Proxy support
* Callback interfaces
* Server-Sent Events (SSE) support
* PUT methods
* DELETE methods
* HEAD methods
* OPTIONS methods
* PATCH methods
* Concurrent transfers with [separate sessions](/advanced-usage.html#thread-safety)
* HTTPS through several libcurl TLS backends
* Manual domain name resolution
* [Streaming uploads](/advanced-usage.html#streaming-multipart-uploads) and [downloads](/advanced-usage.html#download-file)

## Usage

### CMake

#### fetch_content:
If you already have a CMake project you need to integrate C++ Requests with, the primary way is to use `fetch_content`.
Add the following to your `CMakeLists.txt`.


```cmake
include(FetchContent)
FetchContent_Declare(cpr GIT_REPOSITORY https://github.com/libcpr/cpr.git
                         GIT_TAG 1.15.1) # Replace with your desired version from: https://github.com/libcpr/cpr/releases
FetchContent_MakeAvailable(cpr)
```

This will produce the target `cpr::cpr` which you can link against the typical way:

```cmake
target_link_libraries(your_target_name PRIVATE cpr::cpr)
```

This example pins cpr 1.15.1. The guide marks APIs introduced after that release. By default, cpr fetches libcurl and builds it with the selected options. Install any system prerequisites listed under [Requirements](#requirements). See the [FetchContent example project](https://github.com/libcpr/example-cmake-fetch-content).

#### C++ Modules
{: #cpp-modules}

Enable `CPR_BUILD_MODULES` to use `import cpr;`. Link the target that imports cpr to `cpr::module`. The module uses the same `cpr::` API as the headers and requires C++23 because it depends on `import std`.

Use CMake 3.30 or newer, Ninja 1.11 or newer, and a compiler and standard library that provide `import std`. cpr's compiler minimums are GCC 15, LLVM Clang 18, and MSVC 19.36 (Visual Studio 2022 17.6). Your CMake version may require a newer compiler. [CMake toolchain compatibility](https://cmake.org/cmake/help/v4.5/manual/cmake-cxxmodules.7.html#import-std-support)

With Clang, install the matching `clang-scan-deps` and a standard library that ships module sources. On macOS, use LLVM Clang. For the Homebrew compiler and `libc++` settings, see the macOS job in [cpr's modules workflow](https://github.com/libcpr/cpr/blob/master/.github/workflows/modules-ci.yml).

##### Using FetchContent

Save this `CMakeLists.txt`. It pins cpr 1.16.0, the first release with module support, and uses your system's libcurl development package.

```cmake
cmake_minimum_required(VERSION 3.30)
project(cpr_module_example LANGUAGES CXX)

include(FetchContent)
set(CPR_BUILD_MODULES ON)
set(CPR_BUILD_MODULE_EXAMPLE OFF)
set(CPR_USE_SYSTEM_CURL ON)
FetchContent_Declare(cpr
    GIT_REPOSITORY https://github.com/libcpr/cpr.git
    GIT_TAG 1.16.0) # Replace with your desired version from: https://github.com/libcpr/cpr/releases
FetchContent_MakeAvailable(cpr)

add_executable(get_example main.cpp)
target_compile_features(get_example PRIVATE cxx_std_23)
set_target_properties(get_example PROPERTIES
    CXX_SCAN_FOR_MODULES ON
    CXX_MODULE_STD ON
)
target_link_libraries(get_example PRIVATE cpr::module)
```

If your project sets `CMAKE_CXX_STANDARD`, set it to `23` or higher before `FetchContent_MakeAvailable(cpr)`.

Save this as `main.cpp` next to `CMakeLists.txt`.

```cpp
import std;
import cpr;

int main() {
    const cpr::Response response = cpr::Get(cpr::Url{"https://example.com"});
    std::println("Status code: {}", response.status_code);
    return response.status_code == 200 ? 0 : 1;
}
```

With CMake 4.5 or newer, configure and build with Ninja.

```sh
cmake -S . -B build -G Ninja
cmake --build build --parallel
```

With CMake 3.30 through 4.4, add `-DCMAKE_EXPERIMENTAL_CXX_IMPORT_STD=<uuid>` to the first configure command so the setting takes effect before `project()` enables C++. Use the UUID from `Help/dev/experimental.rst` for your CMake version. For example, CMake 4.3.0 uses the following command. [CMake 4.3.0 experimental features](https://github.com/Kitware/CMake/blob/v4.3.0/Help/dev/experimental.rst#c-import-std-support)

```sh
cmake -S . -B build -G Ninja \
  -DCMAKE_EXPERIMENTAL_CXX_IMPORT_STD=451f2fe2-a8a2-47c3-bc32-94786d8fc91b
cmake --build build --parallel
```

Run `./build/get_example` to make the request and print the HTTP status code.

To read cpr's version from module code, use `cpr::CPR_VERSION_STRING` or `cpr::CPR_VERSION_HEX`. See [Version Macros](/advanced-usage.html#version-macros).

To use `cpr::fs::path` with the standard filesystem backend, make the standard library declarations visible with `import std;`. If cpr was built with `CPR_USE_BOOST_FILESYSTEM`, define `BOOST_FILESYSTEM_VERSION` as `4` and include `<boost/filesystem.hpp>` before importing cpr.

##### Using an installed cpr package

Check out the cpr revision from the `FetchContent` example in a `cpr/` directory. Build and install it with modules and system libcurl enabled. Use the same compiler, standard library, and build type for cpr and your application.

```sh
cmake -S cpr -B cpr-build -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DCPR_BUILD_MODULES=ON -DCPR_USE_SYSTEM_CURL=ON
cmake --build cpr-build --parallel
cmake --install cpr-build --prefix "$PWD/cpr-install"
```

In your application's `CMakeLists.txt`, replace the block from `include(FetchContent)` through `FetchContent_MakeAvailable(cpr)` with `find_package(cpr CONFIG REQUIRED)`. Keep the target settings and the link to `cpr::module`. Point CMake at the installation prefix when configuring the application.

```sh
cmake -S . -B build-installed -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_PREFIX_PATH="$PWD/cpr-install"
cmake --build build-installed --parallel
```

With CMake 3.30 through 4.4, pass `-DCMAKE_EXPERIMENTAL_CXX_IMPORT_STD=<uuid>` to both configure commands, using the UUID for your CMake version.

#### find_package():
If you prefer not to use `fetch_content`, you can download, build, and install the library and then use CMake `find_package()` function to integrate it into a project.

For `import cpr;`, follow the instructions for [using an installed cpr package](#using-an-installed-cpr-package).

Build with `CPR_USE_SYSTEM_CURL=ON` to generate the CMake package configuration.
```Bash
git clone https://github.com/libcpr/cpr.git
cd cpr && mkdir build && cd build
cmake .. -DCPR_USE_SYSTEM_CURL=ON
cmake --build . --parallel
sudo cmake --install .
```

In the consuming project, call `find_package(cpr CONFIG REQUIRED)` and link to `cpr::cpr`.

#### Build Options

| Option | Effect |
| --- | --- |
| `CPR_USE_SYSTEM_CURL` | Finds an installed libcurl and enables generation of the cpr CMake package configuration. |
| `CPR_USE_EXISTING_CURL_TARGET` | Skips cpr's libcurl setup and uses a `CURL::libcurl` or `libcurl` target already defined by the parent project. |
| `CPR_CURL_USE_NGHTTP2` | Added in cpr 1.16.0. Allows bundled libcurl to use nghttp2 when available. Defaults to `ON`. Set it to `OFF` to disable nghttp2. |
| `CPR_ENABLE_INSTALL` | Generates cpr install rules. Defaults to `ON`. |
| `CPR_ENABLE_CURL_HTTP_ONLY` | Limits bundled libcurl to HTTP and HTTPS by default. Set it to `OFF` to let libcurl build other supported protocols. |

`CPR_USE_EXISTING_CURL_TARGET` takes precedence for selecting libcurl when both curl options are enabled. See also [thread pool backend selection](/advanced-usage.html#selecting-a-backend).

#### Build Static Library
As an alternative if you want to switch between a static or shared version of cpr use ['-DBUILD_SHARED_LIBS=ON/OFF'](https://cmake.org/cmake/help/latest/variable/BUILD_SHARED_LIBS.html).
```Bash
git clone https://github.com/libcpr/cpr.git
cd cpr && mkdir build && cd build
cmake .. -DCPR_USE_SYSTEM_CURL=ON -DBUILD_SHARED_LIBS=OFF
cmake --build . --parallel
sudo cmake --install .
```

In your `CMakeLists.txt`:
```cmake
find_package(cpr REQUIRED)
add_executable(your_target_name your_target_name.cpp)
target_link_libraries(your_target_name PRIVATE cpr::cpr)
```

#### Tests
`cpr` provides a bunch of tests that can be executed via the following commands.
```Bash
git clone https://github.com/libcpr/cpr.git
cd cpr && mkdir build && cd build
cmake .. -DCPR_BUILD_TESTS=ON # There are other test related options like 'CPR_BUILD_TESTS_SSL' and 'CPR_BUILD_TESTS_PROXY'
cmake --build . --parallel
ctest -VV # -VV is optional since it enables verbose output
```

### Bazel

Please refer to [hedronvision/bazel-make-cc-https-easy](https://github.com/hedronvision/bazel-make-cc-https-easy).

### Packages for Linux Distributions

Alternatively, you may install a package specific to your Linux distribution. Since so few distributions currently have a package for cpr, most users will not be able to run your program with this approach.

Currently, we are aware of packages for the following distributions:

* [Arch Linux (AUR)](https://aur.archlinux.org/packages/cpr)
* [Fedora Linux](https://src.fedoraproject.org/rpms/cpr)

If there's no package for your distribution, try making one! If you do, and it is added to your distribution's repositories, please submit a pull request to add it to the list above. However, please only do this if you plan to actively maintain the package.

### NuGet Package

For Windows, there is also a libcpr NuGet package available. Currently, x86 and x64 builds are supported with release and debug configuration.

The package can be found here: [NuGet.org](https://www.nuget.org/packages/libcpr/)

### Port for macOS

On macOS you may install cpr via [MacPorts.org](https://ports.macports.org/port/cpr) (arm64, x86_64, powerpc)

## Requirements

* CMake 3.24 or newer and a C++17 compiler and standard library for the header-based API.
* The optional `import cpr;` interface requires C++23 and a toolchain with `import std` support. See [C++ Modules](#cpp-modules) for setup instructions.
* cpr 1.9.x and earlier support C++11. cpr 1.10.0 raised the minimum to C++17.
* HTTPS requires a TLS-enabled libcurl. For bundled libcurl, cpr supports OpenSSL, WinSSL (Schannel on Windows), Mbed TLS, and wolfSSL. DarwinSSL (Secure Transport) is available through a compatible system libcurl or an existing curl target. Install the development libraries for the backend you select, where applicable. Set `CPR_ENABLE_SSL=OFF` for an HTTP-only build.
* `CPR_USE_SYSTEM_CURL=ON` requires libcurl 7.64.0 or newer. The Windows/OpenSSL configuration also has a libcurl 7.71.0 requirement.
* Building libpsl from source for bundled libcurl requires [Meson](https://mesonbuild.com/). With PSL enabled, set `CPR_USE_SYSTEM_LIB_PSL=ON` to use an installed libpsl instead. `CPR_CURL_USE_LIBPSL` controls PSL support in bundled libcurl.

### Building cpr - Using vcpkg

You can download and install cpr using the [vcpkg](https://github.com/Microsoft/vcpkg) dependency manager:
```Bash
git clone https://github.com/Microsoft/vcpkg.git
cd vcpkg
./bootstrap-vcpkg.sh
./vcpkg integrate install
./vcpkg install cpr
```
The `cpr` port in vcpkg is kept up to date by Microsoft team members and community contributors. If the version is out of date, please [create an issue or pull request](https://github.com/Microsoft/vcpkg) on the vcpkg repository.

### Building cpr - Using Conan

You can download and install `cpr` using the [Conan](https://conan.io/) package manager. Setup your CMakeLists.txt (see [Conan documentation](https://docs.conan.io/en/latest/integrations/build_system.html) on how to use MSBuild, Meson and others).
An example can be found [**here**](https://github.com/libcpr/example-cmake-conan).

The `cpr` package in Conan is kept up to date by Conan contributors. If the version is out of date, please [create an issue or pull request](https://github.com/conan-io/conan-center-index) on the `conan-center-index` repository.

### Building cpr with Meson 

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

That's it. For more information check out on the Meson website: https://mesonbuild.com

## Testing `docs` in a container image 

With your image builder ready, either [Docker](docker.com) or [Podman](podman.io), build it like:

```
podman build . --tag cpr-image
podman run --rm -it -p 4000:4000 -v ${PWD}:/app -w /app cpr-image
```

Then go to `localhost:4000` with your web browser or [curl](curl.se). That's it!

## Contributing

Please fork this repository and contribute back using [pull requests](https://github.com/libcpr/cpr/pulls). Features can be requested using [issues](https://github.com/libcpr/cpr/issues). All code, comments, and critiques are greatly appreciated.
