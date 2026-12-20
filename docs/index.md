---
title: "libcpr documentation"
sidebar_position: 1
slug: /
sidebar_label: Overview
---

C++ Requests is a simple wrapper around [libcurl](https://curl.se/libcurl/) inspired by the excellent [Python Requests](https://github.com/psf/requests) project.

Despite its name, libcurl's easy interface is anything but, and making mistakes misusing it is a common source of error and frustration. Using the more expressive language facilities of C++17, this library captures the essence of making network calls into a few concise idioms.

Here's a quick GET request:

```cpp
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
* Concurrent transfers with [separate sessions](sessions/session-objects.md#thread-safety)
* HTTPS through several libcurl TLS backends
* Manual domain name resolution
* [Streaming uploads](transfers/uploads.md#streaming-multipart-uploads) and [downloads](transfers/downloads.md)

## Get started

* [Install libcpr](getting-started/install.md)
* [Make your first requests](requests/first-requests.md)
* [Use C++ modules](getting-started/cpp-modules.md)

## Contributing

- For library bugs, features, and code changes, use the [libcpr issues](https://github.com/libcpr/cpr/issues) and [pull requests](https://github.com/libcpr/cpr/pulls).
- For documentation changes, use the [docs repository](https://github.com/libcpr/docs) and its [local development instructions](https://github.com/libcpr/docs#develop-locally).
