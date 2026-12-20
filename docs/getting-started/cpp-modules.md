---
title: "C++ modules"
sidebar_position: 3
---


Enable `CPR_BUILD_MODULES` to use `import cpr;`. Link the target that imports cpr to `cpr::module`. The module uses the same `cpr::` API as the headers and requires C++23 because it depends on `import std`.

Use CMake 3.30 or newer, Ninja 1.11 or newer, and a compiler and standard library that provide `import std`. cpr's compiler minimums are GCC 15, LLVM Clang 18, and MSVC 19.36 (Visual Studio 2022 17.6). Your CMake version may require a newer compiler. [CMake toolchain compatibility](https://cmake.org/cmake/help/v4.5/manual/cmake-cxxmodules.7.html#import-std-support)

With Clang, install the matching `clang-scan-deps` and a standard library that ships module sources. On macOS, use LLVM Clang. For the Homebrew compiler and `libc++` settings, see the macOS job in [cpr's modules workflow](https://github.com/libcpr/cpr/blob/master/.github/workflows/modules-ci.yml).

## Using FetchContent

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

To read cpr's version from module code, use `cpr::CPR_VERSION_STRING` or `cpr::CPR_VERSION_HEX`. See [Version Macros](../reference/version-macros.md).

To use `cpr::fs::path` with the standard filesystem backend, make the standard library declarations visible with `import std;`. If cpr was built with `CPR_USE_BOOST_FILESYSTEM`, define `BOOST_FILESYSTEM_VERSION` as `4` and include `<boost/filesystem.hpp>` before importing cpr.

## Using an installed cpr package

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
