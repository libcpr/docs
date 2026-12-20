---
title: "Authentication"
sidebar_position: 5
---

Any self-respecting networking library should have support for authentication. It's rare for a web API to allow unfettered access to the datasets they guard. Most often they require a username/password pair:

```cpp
cpr::Response r = cpr::Get(cpr::Url{"https://httpbin.org/basic-auth/user/pass"},
                  cpr::Authentication{"user", "pass", cpr::AuthMode::BASIC});
std::cout << r.text << std::endl;

/*
 * {
 *   "authenticated": true,
 *   "user": "user"
 * }
 */
```

This uses [Basic Authentication](https://en.wikipedia.org/wiki/Basic_access_authentication). To use [Digest Authentication](https://en.wikipedia.org/wiki/Digest_access_authentication), just use the `DIGEST` authentication mode:

```cpp
cpr::Response r = cpr::Get(cpr::Url{"https://httpbin.org/digest-auth/auth/user/pass"},
                  cpr::Authentication{"user", "pass", cpr::AuthMode::DIGEST});
std::cout << r.text << std::endl;

/*
 * {
 *   "authenticated": true,
 *   "user": "user"
 * }
 */
```

cpr lets libcurl handle the authentication exchange. `cpr::AuthMode` also offers `NTLM`, `NEGOTIATE`, `ANY`, and `ANYSAFE`. Which mechanisms can succeed depends on the libcurl build and the server.

Authentication via an [OAuth - Bearer Token](https://en.wikipedia.org/wiki/OAuth) can be done using the `Bearer` authentication object:

```cpp
cpr::Response r = cpr::Get(cpr::Url{"https://httpbin.org/bearer"},
                  cpr::Bearer{"ACCESS_TOKEN"});
std::cout << r.text << std::endl;

/*
 * {
 *   "authenticated": true,
 *   "token": "ACCESS_TOKEN"
 * }
 */
```

`cpr::Bearer` is available with every [supported system libcurl version](../getting-started/install.md#requirements).
