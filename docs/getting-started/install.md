---
title: "Install libcpr"
sidebar_position: 1
---

## Requirements

* CMake 3.24 or newer and a C++17 compiler and standard library for the header-based API.
* The optional `import cpr;` interface requires C++23 and a toolchain with `import std` support. See [C++ Modules](cpp-modules.md) for setup instructions.
* cpr 1.9.x and earlier support C++11. cpr 1.10.0 raised the minimum to C++17.
* HTTPS requires a TLS-enabled libcurl. For bundled libcurl, cpr supports OpenSSL, WinSSL (Schannel on Windows), Mbed TLS, and wolfSSL. DarwinSSL (Secure Transport) is available through a compatible system libcurl or an existing curl target. Install the development libraries for the backend you select, where applicable. Set `CPR_ENABLE_SSL=OFF` for an HTTP-only build.
* `CPR_USE_SYSTEM_CURL=ON` requires libcurl 7.64.0 or newer. The Windows/OpenSSL configuration also has a libcurl 7.71.0 requirement.
* Building libpsl from source for bundled libcurl requires [Meson](https://mesonbuild.com/). With PSL enabled, set `CPR_USE_SYSTEM_LIB_PSL=ON` to use an installed libpsl instead. `CPR_CURL_USE_LIBPSL` controls PSL support in bundled libcurl.

## CMake FetchContent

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

## CMake find_package

If you prefer not to use `fetch_content`, you can download, build, and install the library and then use CMake `find_package()` function to integrate it into a project.

For `import cpr;`, follow the instructions for [using an installed cpr package](cpp-modules.md#using-an-installed-cpr-package).

Build with `CPR_USE_SYSTEM_CURL=ON` to generate the CMake package configuration.
```bash
git clone https://github.com/libcpr/cpr.git
cd cpr && mkdir build && cd build
cmake .. -DCPR_USE_SYSTEM_CURL=ON
cmake --build . --parallel
sudo cmake --install .
```

In the consuming project, call `find_package(cpr CONFIG REQUIRED)` and link to `cpr::cpr`.

## Build Options

| Option | Effect |
| --- | --- |
| `CPR_USE_SYSTEM_CURL` | Finds an installed libcurl and enables generation of the cpr CMake package configuration. |
| `CPR_USE_EXISTING_CURL_TARGET` | Skips cpr's libcurl setup and uses a `CURL::libcurl` or `libcurl` target already defined by the parent project. |
| `CPR_CURL_USE_NGHTTP2` | Added in cpr 1.16.0. Allows bundled libcurl to use nghttp2 when available. Defaults to `ON`. Set it to `OFF` to disable nghttp2. |
| `CPR_ENABLE_INSTALL` | Generates cpr install rules. Defaults to `ON`. |
| `CPR_ENABLE_CURL_HTTP_ONLY` | Limits bundled libcurl to HTTP and HTTPS by default. Set it to `OFF` to let libcurl build other supported protocols. |

`CPR_USE_EXISTING_CURL_TARGET` takes precedence for selecting libcurl when both curl options are enabled. See also [thread pool backend selection](../sessions/thread-pool.md#selecting-a-backend).

## Build Static Library

As an alternative if you want to switch between a static or shared version of cpr use ['-DBUILD_SHARED_LIBS=ON/OFF'](https://cmake.org/cmake/help/latest/variable/BUILD_SHARED_LIBS.html).
```bash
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

## Tests

`cpr` provides a bunch of tests that can be executed via the following commands.
```bash
git clone https://github.com/libcpr/cpr.git
cd cpr && mkdir build && cd build
cmake .. -DCPR_BUILD_TESTS=ON # There are other test related options like 'CPR_BUILD_TESTS_SSL' and 'CPR_BUILD_TESTS_PROXY'
cmake --build . --parallel
ctest -VV # -VV is optional since it enables verbose output
```
