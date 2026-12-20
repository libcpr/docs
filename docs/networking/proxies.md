---
title: "Proxies"
sidebar_position: 2
---

`Proxies`, like `Parameters`, are map-like objects. It's easy to set one:

```cpp
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::Proxies{{"http", "http://www.fakeproxy.com"}});
std::cout << r.url << std::endl; // Prints http://www.httpbin.org/get, not the proxy url
```

It doesn't look immediately useful to have `Proxies` behave like a map, but when used with a `Session` it's more obvious:

```cpp
cpr::Session session;
session.SetProxies({{"http", "http://www.fakeproxy.com"},
                    {"https", "http://www.anotherproxy.com"}});
session.SetUrl("http://www.httpbin.org/get");
{
    cpr::Response r = session.Get();
    std::cout << r.url << std::endl; // Prints http://www.httpbin.org/get after going
                                     // through http://www.fakeproxy.com
}
session.SetUrl("https://www.httpbin.org/get");
{
    cpr::Response r = session.Get();
    std::cout << r.url << std::endl; // Prints https://www.httpbin.org/get after going
                                     // through http://www.anotherproxy.com
}
```

Setting `Proxies` on a `Session` lets you intelligently route requests using different protocols through different proxies without having to respecify anything but the request `Url`.

For an authenticated proxy, pass the username and password to `cpr::EncodedAuthentication`. It applies URL encoding and gives the result to `ProxyAuthentication`, keyed by the request protocol.

```cpp
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::Proxies{{"http", "http://www.fake_auth_proxy.com"}},
                  cpr::ProxyAuthentication{{"http", cpr::EncodedAuthentication{"user", "pass"}}});
std::cout << r.text << std::endl;
/*
 * {
 *   "args": {},
 *   "headers": {
 *     ..
 *   },
 *   "url": "http://httpbin.org/get"
 * }
 */
```

Set the `"no_proxy"` entry in `cpr::Proxies` to override the environment's proxy exclusion list. Use `"myhost.com"` to exclude that host or use an empty string to clear the list.
