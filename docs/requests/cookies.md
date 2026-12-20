---
title: "Cookies"
sidebar_position: 6
---

To send cookies back to the same service, pass the response's `Cookies` object as a request option. This serializes the name/value pairs as a Cookie header. To use libcurl's cookie matching across related requests, make those requests with the same session.

```cpp
cpr::Response r = cpr::Get(cpr::Url{"https://httpbin.org/cookies/set?flavor=mint"});
cpr::Response another_r = cpr::Get(cpr::Url{"https://httpbin.org/cookies"}, r.cookies);
std::cout << another_r.text << std::endl;

/*
 * {
 *   "cookies": {
 *     "flavor": "mint"
 *   }
 * }
 */
```

This is especially useful because `Cookies` often go from server to client and back to the server. Setting new `Cookies` should not look surprising at all:

```cpp
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/cookies"},
                  cpr::Cookies{{"ice cream", "is delicious"}});
std::cout << r.text << std::endl;

/*
 * {
 *   "cookies": {
 *     "ice%20cream": "is%20delicious"
 *   }
 * }
 */
```

CPR URL-encodes cookie names and values by default. Values already surrounded by double quotes are passed through as-is.

Disable URL encoding on the `Cookies` collection with `cookies.encode = false` or by passing `false` as its second constructor argument.
```cpp
cpr::Cookies cookies{{"flavor", "mint%20chip"}};
cookies.encode = false;
cpr::Response r = cpr::Get(cpr::Url{"https://httpbin.org/cookies"}, cookies);
std::cout << r.text << std::endl;
```

Use a numeric index to access a cookie by position, or a string to find the first cookie with that name. A missing name throws `std::out_of_range`.

```cpp
const cpr::Cookie& cookie = cookies["flavor"];
std::cout << cookie.GetValue() << '\n';
```
