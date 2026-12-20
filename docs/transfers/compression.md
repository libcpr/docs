---
title: "HTTP compression"
sidebar_position: 4
---

HTTP compression is a capability that can improve transfer speed and bandwidth utilization between web servers and web clients.
When you issue a HTTP request, you could specify the supported compression schemes in the header: Accept-Encoding.
With this setting, you could avoid unexpected compression schemes or use the desired schemes:

```cpp
cpr::Url url{"https://httpbin.org/get"};
cpr::Response from_enum = cpr::Get(
    url, cpr::AcceptEncoding{cpr::AcceptEncodingMethods::deflate, cpr::AcceptEncodingMethods::gzip});
cpr::Response from_strings = cpr::Get(url, cpr::AcceptEncoding{"deflate", "gzip"});
```

Also, you could use `cpr::Session` to make the connection stateful:

```cpp
cpr::Session session;
session.SetUrl(cpr::Url{"https://httpbin.org/get"});

session.SetAcceptEncoding(cpr::AcceptEncoding{cpr::AcceptEncodingMethods::deflate,
                                             cpr::AcceptEncodingMethods::gzip});

cpr::Response response = session.Get();
```

## Defaults

To allow `cpr` and therefore `libcurl` decide which compressions are accepted, or just to enable all supported compression methods, pass an empty list to `cpr::AcceptEncoding`.
**This is also the default behavior if nothing else gets configured.**

```cpp
// An empty list of accepted encodings in combination with a direct request without any state
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::AcceptEncoding{});

// An empty list of accepted encodings in combination with a stateful cpr::Session object
session.SetAcceptEncoding(cpr::AcceptEncoding{});
```

## Disabling the `Accept-Encoding` Header

Pass `cpr::AcceptEncodingMethods::disabled` or `"disabled"` as the sole value to stop libcurl from adding the `Accept-Encoding` header and turning on automatic content decoding. A manually supplied header is still sent. Combining `disabled` with another encoding throws `std::invalid_argument` during request preparation.

```cpp
cpr::Session session;
session.SetUrl(cpr::Url{"https://example.com"});
session.SetAcceptEncoding(cpr::AcceptEncoding{cpr::AcceptEncodingMethods::disabled});
cpr::Response response = session.Get();
```

For more information, please refer to [HTTP compression - Wikipedia](https://en.wikipedia.org/wiki/HTTP_compression) and [CURLOPT_ACCEPT_ENCODING](https://curl.se/libcurl/c/CURLOPT_ACCEPT_ENCODING.html).
