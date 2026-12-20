---
title: "Request headers"
sidebar_position: 3
---

Speaking of the `Header`, you can set custom headers in the request call. The object is exactly the same:

```cpp
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/headers"},
                  cpr::Header{{"accept", "application/json"}});
std::cout << r.text << std::endl;

/*
 * "headers": {
 *   "Accept": "application/json",
 *   "Host": "www.httpbin.org",
 *   "User-Agent": "curl/7.42.0-DEV"
 * }
 */
```

The free request functions can merge multiple `Header` options when each is passed as a temporary or moved value. A later merged header overrides a matching name case-insensitively. A header passed as an lvalue replaces earlier headers. To merge a named header while keeping the original, pass a copy with `cpr::Header{headers}`.

```cpp
template<class ...Ts>
cpr::Response myGet(Ts&& ...ts) {
    return cpr::Get(std::forward<Ts>(ts)...,
           cpr::Header{{"Authorization", "token"}});
}

cpr::Response r = myGet(cpr::Url{"http://www.httpbin.org/headers"},
                  cpr::Header{{"accept", "application/json"}});
std::cout << r.text << std::endl;

/*
 * "headers": {
 *   "Accept": "application/json",
 *   "Accept-Encoding": "deflate, gzip",
 *   "Authorization": "token",
 *   "Host": "www.httpbin.org",
 *   "User-Agent": "curl/7.81.0"
 * }
 */
```

You've probably noticed a similarity between `Header`, `Parameters`, `Payload`, and `Multipart`. They all have constructors of the form:

```cpp
cpr::Header header = cpr::Header{{"header-key", "header-value"}};
cpr::Parameters parameters = cpr::Parameters{{"parameter-key", "parameter-value"}};
cpr::Payload payload = cpr::Payload{{"payload-key", "payload-value"}};
cpr::Multipart multipart = cpr::Multipart{{"multipart-key", "multipart-value"}};
```

`Header` is a case-insensitive map. `Parameters`, `Payload`, and `Multipart` accept lists of entries. Use `Parameters` for the query string, `Payload` for URL-encoded form data, and `Multipart` for a multipart form body.
