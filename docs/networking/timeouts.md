---
title: "Timeouts and rate limits"
sidebar_position: 1
---

## Setting a Timeout

Use `cpr::Timeout` to limit the entire transfer and `cpr::ConnectTimeout` to limit the connection phase. Both accept a millisecond count or a `std::chrono::milliseconds` duration. Use `cpr::LowSpeed` to abort a transfer whose average speed remains below a threshold in bytes per second for a specified duration.

```cpp
#include <chrono>
#include <cpr/cpr.h>

using namespace std::chrono_literals;

cpr::Response response = cpr::Get(
    cpr::Url{"https://httpbin.org/get"},
    cpr::Timeout{10s},
    cpr::ConnectTimeout{2s},
    cpr::LowSpeed{128, 5s});
```

Check for `cpr::ErrorCode::OPERATION_TIMEDOUT` in `response.error.code`. See libcurl's [transfer timeout](https://curl.se/libcurl/c/CURLOPT_TIMEOUT_MS.html), [connect timeout](https://curl.se/libcurl/c/CURLOPT_CONNECTTIMEOUT_MS.html), and [low-speed timeout](https://curl.se/libcurl/c/CURLOPT_LOW_SPEED_TIME.html) options.

## Transfer Rate Limits

`cpr::LimitRate{download, upload}` sets separate download and upload limits in bytes per second. A zero value leaves that direction unlimited. For example, `cpr::LimitRate{128 * 1024, 0}` limits downloads to 128 KiB/s. Use it as a request option or call `Session::SetLimitRate()`.
