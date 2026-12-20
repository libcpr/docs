---
title: "HTTP methods"
sidebar_position: 2
---

## PUT and PATCH Requests

PUT and PATCH requests work identically to POST requests, with the only modification being that the specified HTTP method is `"PUT"` or `"PATCH"` instead of `"POST"`. Use this when the semantics of the API you're calling implements special behavior for these requests:

```cpp
#include <assert.h>

// We can't POST to the "/put" endpoint so the status code is rightly 405
assert(cpr::Post(cpr::Url{"http://www.httpbin.org/put"},
                 cpr::Payload{{"key", "value"}}).status_code == 405);

// On the other hand, this works just fine
cpr::Response r = cpr::Put(cpr::Url{"http://www.httpbin.org/put"},
                  cpr::Payload{{"key", "value"}});
std::cout << r.text << std::endl;

/*
 * {
 *   "args": {},
 *   "data": "",
 *   "files": {},
 *   "form": {
 *     "key": "value"
 *   },
 *   "headers": {
 *     ..
 *     "Content-Type": "application/x-www-form-urlencoded",
 *     ..
 *   },
 *   "json": null,
 *   "url": "https://httpbin.org/put"
 * }
 */
```

Most often, PUTs are used to update an existing object with a new object. Of course, there's no guarantee that any particular API uses PUT semantics this way, so use it only when it makes sense to. Here's a sample PATCH request, it's essentially identical:

```cpp
#include <assert.h>

// We can't POST or PUT to the "/patch" endpoint so the status code is rightly 405
assert(cpr::Post(cpr::Url{"http://www.httpbin.org/patch"},
                 cpr::Payload{{"key", "value"}}).status_code == 405);
assert(cpr::Put(cpr::Url{"http://www.httpbin.org/patch"},
                cpr::Payload{{"key", "value"}}).status_code == 405);

// PATCH is supported by this endpoint.
cpr::Response r = cpr::Patch(cpr::Url{"http://www.httpbin.org/patch"},
                    cpr::Payload{{"key", "value"}});
std::cout << r.text << std::endl;

/*
 * {
 *   "args": {},
 *   "data": "",
 *   "files": {},
 *   "form": {
 *     "key": "value"
 *   },
 *   "headers": {
 *     ..
 *     "Content-Type": "application/x-www-form-urlencoded",
 *     ..
 *   },
 *   "json": null,
 *   "url": "https://httpbin.org/patch"
 * }
 */
```

As with PUT, PATCH only works if the method is supported by the API you're sending the request to.

## Other Request Methods

C++ Requests also supports `DELETE`, `PATCH`, `HEAD`, and `OPTIONS` methods in the expected forms:

```cpp
// Regular, blocking modes
cpr::Response delete_response = cpr::Delete(cpr::Url{"http://www.httpbin.org/delete"});
cpr::Response patch_response = cpr::Patch(cpr::Url{"http://www.httpbin.org/patch"});
cpr::Response head_response = cpr::Head(cpr::Url{"http://www.httpbin.org/get"});
cpr::Response options_response = cpr::Options(cpr::Url{"http://www.httpbin.org/get"});

// Asynchronous, future mode
cpr::AsyncResponse async_delete_response = cpr::DeleteAsync(cpr::Url{"http://www.httpbin.org/delete"});
cpr::AsyncResponse async_patch_response = cpr::PatchAsync(cpr::Url{"http://www.httpbin.org/patch"});
cpr::AsyncResponse async_head_response = cpr::HeadAsync(cpr::Url{"http://www.httpbin.org/get"});
cpr::AsyncResponse async_options_response = cpr::OptionsAsync(cpr::Url{"http://www.httpbin.org/get"});

// Asynchronous, callback mode
cpr::AsyncWrapper<std::string, true> cb_delete_response = cpr::DeleteCallback([](cpr::Response r) {
        return r.text;
    }, cpr::Url{"http://www.httpbin.org/delete"});
cpr::AsyncWrapper<std::string, true> cb_patch_response = cpr::PatchCallback([](cpr::Response r) {
        return r.text;
    }, cpr::Url{"http://www.httpbin.org/patch"});
cpr::AsyncWrapper<long, true> cb_head_response = cpr::HeadCallback([](cpr::Response r) {
        return r.status_code;
    }, cpr::Url{"http://www.httpbin.org/get"});
cpr::AsyncWrapper<long, true> cb_options_response = cpr::OptionsCallback([](cpr::Response r) {
        return r.status_code;
    }, cpr::Url{"http://www.httpbin.org/get"});
```

## Generic HTTP Requests

Starting with cpr 1.16.0, use `cpr::Request<method>(...)` to select an HTTP method at compile time while passing the same options used by the method-specific functions. The `cpr::HTTPMethod` values are `kGet`, `kPost`, `kPut`, `kDelete`, `kPatch`, `kHead`, and `kOptions`.

This is useful for sharing common request options across methods without duplicating a wrapper for each one:

```cpp
#include <utility>
#include <cpr/cpr.h>

template <cpr::HTTPMethod method, typename... Args>
cpr::Response AuthorizedRequest(Args&&... args) {
    return cpr::Request<method>(
            std::forward<Args>(args)...,
            cpr::Bearer{"ACCESS_TOKEN"},
            cpr::Header{{"Content-Type", "application/json; charset=utf-8"}});
}

cpr::Response response = AuthorizedRequest<cpr::HTTPMethod::kPost>(
        cpr::Url{"https://httpbin.org/post"},
        cpr::Body{R"({"a": true})"});
```

`Request` returns a synchronous `cpr::Response`. For an asynchronous request with the same compile-time method selection, use `RequestAsync`. Like the method-specific async functions, it copies or moves its options into the task and returns a `cpr::AsyncResponse`:

```cpp
cpr::AsyncResponse pending = cpr::RequestAsync<cpr::HTTPMethod::kGet>(
        cpr::Url{"https://httpbin.org/get"},
        cpr::Header{{"Accept", "application/json"}});
cpr::Response response = pending.get();
```

Use the method-specific functions for multi-request operations.
