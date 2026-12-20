---
title: "Connection options"
sidebar_position: 4
---

## Interface

You can specify which outgoing interface libcurl uses.
By default, the TCP stack decides which interface to use for this request.
You can change this behavior by passing the `cpr::Interface` option to your request.
Passing an empty string corresponds to passing a `nullptr` to `CURLOPT_INTERFACE`.
See libcurl's [`CURLOPT_INTERFACE` documentation](https://curl.se/libcurl/c/CURLOPT_INTERFACE.html).

```cpp
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::Interface{""}); // Let the TCP stack decide (same as default)
```

```cpp
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::Interface{"eth0"}); // eth0 will be used as outgoing interface
```

A `cpr::Interface` object can also be created via `std::string_view` instead of `std::string`.

## Local Port and Range

You can specify the local port number for the socket libcurl uses.
By default, the TCP stack decides which local port to use.
You can change this behaviour by passing the `cpr::LocalPort` option to your request or by calling `Session::SetLocalPort`.
When specifying a local port it is also recommended to specify a range if possible as the configured port might already be used.
Pass the `cpr::LocalPortRange` option to the request or call `Session::SetLocalPortRange`. See libcurl's [`CURLOPT_LOCALPORT`](https://curl.se/libcurl/c/CURLOPT_LOCALPORT.html) and [`CURLOPT_LOCALPORTRANGE`](https://curl.se/libcurl/c/CURLOPT_LOCALPORTRANGE.html) documentation.

```cpp
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::LocalPort{50000},        // local port number 50000 will be used as source port
                  cpr::LocalPortRange{100});    // if port 50000 is already in use the first free port up to 50099 will be used
```

## Unix Sockets and User Agent

Use `cpr::UnixSocket` to send HTTP through a filesystem socket when your libcurl build supports Unix domain sockets. The URL still supplies the HTTP scheme, host, and path. Use `cpr::UserAgent` to set the user agent. Both options have corresponding session setters, `SetUnixSocket()` and `SetUserAgent()`.

```cpp
cpr::Response response = cpr::Get(
    cpr::Url{"http://localhost/health"},
    cpr::UnixSocket{"/run/my-service.sock"},
    cpr::UserAgent{"my-client/1.0"});
```

## Redirects

For configuring the behavior once a redirect occurs, the `cpr::Redirect` class exists.
It has four attributes.

* `maximum`: The maximum number of redirects to follow. Default: `50L`. `0`: Refuse any redirects. `-1`: Infinite number of redirects.
* `follow`: Follow 3xx redirects. Default: `true`.
* `cont_send_cred`: Continue to send authentication (user+password) credentials when following locations, even when hostname changed. Default: false
* `post_flags` selects which of 301, 302, and 303 redirects preserve POST. The default is `cpr::PostRedirectFlags::NONE`.

In the following example we will follow up to 42 redirects and in case we encounter a 301 or 302 redirect, we will post again.

```cpp
cpr::Response r = cpr::Post(cpr::Url{"https://httpbin.org/redirect-to?url=/post&status_code=302"},
                  cpr::Payload{{"key", "value"}},
                  cpr::Redirect{42L, true, false,
                                cpr::PostRedirectFlags::POST_301 | cpr::PostRedirectFlags::POST_302});
```

## HTTP Protocol Version

To change the HTTP protocol version, the `cpr::HttpVersion` class exists.
It takes a `cpr::HttpVersionCode`, which changes the underlying HTTP protocol version used.
Possible values are:

* `VERSION_NONE`: Let libcurl decide which version is the best.
* `VERSION_1_0`: Enforce HTTP 1.0 requests.
* `VERSION_1_1`: Enforce HTTP 1.1 requests.
* `VERSION_2_0` attempts HTTP/2 and allows fallback to HTTP/1.1.
* `VERSION_2_0_TLS` attempts HTTP/2 over HTTPS and uses HTTP/1.1 for cleartext HTTP or when HTTP/2 negotiation fails.
* `VERSION_2_0_PRIOR_KNOWLEDGE` starts cleartext HTTP/2 directly. For HTTPS, libcurl negotiates the protocol during the TLS handshake. libcurl 8.10.0 and newer offer only HTTP/2 in that negotiation.
* `VERSION_3_0` attempts HTTP/3 and allows fallback to earlier HTTP versions. It requires libcurl 7.66.0 or newer.
* `VERSION_3_0_ONLY` requires HTTP/3. It is available with libcurl 7.88.0 or newer.

HTTP/2 and HTTP/3 require the corresponding support in libcurl. libcurl can also reuse an existing connection using a different version. See [libcurl's HTTP version option](https://curl.se/libcurl/c/CURLOPT_HTTP_VERSION.html).

```cpp
cpr::Response r = cpr::Get(cpr::Url{"http://google.de"},
                  cpr::HttpVersion{cpr::HttpVersionCode::VERSION_2_0});
```

## Manual domain name resolution (Resolve)

It is possible to specify which IP address should a specific domain name and port combination resolve to. It is possible to provide such a list of hostnames, addresses and ports. For example, it is possible to specify that www.example.com using port 443 should resolve to 127.0.0.1, but www.example.com using port 80 should resolve to 127.0.0.2, whereas subdomain.example.com using ports 443 and 80 should resolve to 127.0.0.3.

```cpp
std::vector<cpr::Resolve> addresses{
    {"www.example.com", "127.0.0.1", {443}},
    {"www.example.com", "127.0.0.2", {80}},
    {"subdomain.example.com", "127.0.0.3"} // Defaults to ports 80 and 443.
};
cpr::Response response = cpr::Get(cpr::Url{"https://www.example.com"}, addresses);
```

Use `Session::SetResolve()` for one entry or `Session::SetResolves()` for a vector of entries. Each call replaces the configured list. Pass all entries in one call to configure several overrides.
