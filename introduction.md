---
layout: default
title: cpr - Introduction
---

## Design

C++ Requests is designed to be as simple and pleasant to use as possible. HTTP method invocations through the primary API are short-lived and stateless -- this library firmly believes that [Resource Acquisition Is Initialization](https://en.wikipedia.org/wiki/Resource_Acquisition_Is_Initialization). Cleanup is as easy and intuitive as letting an object fall out of scope. You won't find any `init()` or `close()` methods here, and proper use of this library requires neither `delete` nor `free`.

In cpr, options are actually _options_ so if you don't set them they'll default to sensible values. This is facilitated by the keyword args-like interface:

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::Parameters{{"hello", "world"}}); // Url object before Parameters
```
{% endraw %}

{% raw %}
is exactly identical to

```c++
cpr::Response r = cpr::Get(cpr::Parameters{{"hello", "world"}},
                  cpr::Url{"http://www.httpbin.org/get"}); // Parameters object before Url
```
{% endraw %}

Independent options such as `Url` and `Parameters` can appear in either order. CPR applies options from left to right, so order matters when options change the same setting. For example, `Body` and `Payload` both set the request content, and the last of those options wins. See [Request headers](/advanced-usage.html#request-headers) for the header merge rules.

## GET Requests

Making a GET request with cpr is effortless:

```c++
#include <cpr/cpr.h> // Make sure this header is available in your include path

// Somewhere else
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"});
```
A `cpr::Url` object can also be created using `std::string_view` instead of `std::string` as parameter.

This gives us a `Response` object which we've called `r`. There's a lot of good stuff in there:

```c++
std::cout << r.url << std::endl; // http://www.httpbin.org/get
std::cout << r.status_code << std::endl; // 200
std::cout << r.header["content-type"] << std::endl; // application/json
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

To add URL-encoded parameters, throw in a `Parameters` object to the `Get` call:

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::Parameters{{"hello", "world"}});
std::cout << r.url << std::endl; // http://www.httpbin.org/get?hello=world
std::cout << r.text << std::endl;

/*
 * {
 *   "args": {
 *     "hello": "world"
 *   },
 *   "headers": {
 *     ..
 *   },
 *   "url": "http://httpbin.org/get?hello=world"
 * }
 */
```
{% endraw %}

`Parameters` holds an ordered list of query parameters. Construct it from key/value pairs and pass it directly to the request, or keep it in a variable for reuse.

{% raw %}
```c++
// Constructing it in place
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::Parameters{{"hello", "world"}, {"stay", "cool"}});
std::cout << r.url << std::endl; // http://www.httpbin.org/get?hello=world&stay=cool
std::cout << r.text << std::endl;

/*
 * {
 *   "args": {
 *     "hello": "world"
 *     "stay": "cool"
 *   },
 *   "headers": {
 *     ..
 *   },
 *   "url": "http://httpbin.org/get?hello=world&stay=cool"
 * }
 */

 // Constructing it outside
cpr::Parameters parameters = cpr::Parameters{{"hello", "world"}, {"stay", "cool"}};
cpr::Response r_outside = cpr::Get(cpr::Url{"http://www.httpbin.org/get"}, parameters);
std::cout << r_outside.url << std::endl; // http://www.httpbin.org/get?hello=world&stay=cool
std::cout << r_outside.text << std::endl; // Same text response as above
```
{% endraw %}

`Parameters::Add()` appends entries. Repeated keys are kept in insertion order, and an empty value is sent as a bare key, such as `?flag`. CPR URL-encodes keys and values by default. Set `parameters.encode = false` when you supply already encoded parameters. Use a URL without an existing query string when passing `Parameters`, since CPR appends a question mark before the serialized parameters.

cpr 1.16.0 also adds explicit constructors from `std::map<std::string, std::string>`. A map contributes its entries in key order. Use the list form when you need repeated keys.

{% raw %}
```c++
const std::map<std::string, std::string> query{{"page", "2"}, {"sort", "name"}};
cpr::Parameters parameters{query};
cpr::Response response = cpr::Get(cpr::Url{"https://httpbin.org/get"}, parameters);
```
{% endraw %}

A lot of the examples so far have constructed the option objects inside the method call, but there's no restriction on where those objects come from. The library is smart enough to know when it has to copy an argument and when it can safely [move](http://en.cppreference.com/w/cpp/utility/move) the object from the call site.

## POST Requests

Making a POST request is just as easy as a GET request:

{% raw %}
```c++
cpr::Response r = cpr::Post(cpr::Url{"http://www.httpbin.org/post"},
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
 *   "url": "http://www.httpbin.org/post"
 * }
 */
```
{% endraw %}

This sends up `"key=value"` as a `"x-www-form-urlencoded"` pair in the POST request. To send data raw and unencoded, use `Body` which takes `std::string` or `std::string_view` as parameter instead of `Payload`:

{% raw %}
```c++
cpr::Response r = cpr::Post(cpr::Url{"http://www.httpbin.org/post"},
                   cpr::Body{"This is raw POST data"},
                   cpr::Header{{"Content-Type", "text/plain"}});
std::cout << r.text << std::endl;

/*
 * {
 *   "args": {},
 *   "data": "This is raw POST data",
 *   "files": {},
 *   "form": {},
 *   "headers": {
 *     ..
 *     "Content-Type": "text/plain",
 *     ..
 *   },
 *   "json": null,
 *   "url": "http://www.httpbin.org/post"
 * }
 */
```
{% endraw %}

Set `Content-Type` to match the body format your server expects. libcurl defaults to `application/x-www-form-urlencoded` for a POST with `Body` unless you supply a header. Use `Multipart` when the endpoint expects a multipart form upload.

{% raw %}
```c++
cpr::Response r = cpr::Post(cpr::Url{"http://www.httpbin.org/post"},
                   cpr::Multipart{{"key", "large value"},
                                  {"name", cpr::File{"path-to-file"}}});
std::cout << r.text << std::endl;

/*
 * {
 *   "args": {},
 *   "data": "",
 *   "files": {
 *     "name": <contents of file>
 *   },
 *   "form": {
 *     "key": "large value"
 *   },
 *   "headers": {
 *     ..
 *     "Content-Type": "multipart/form-data; boundary=--------------33b210e9d7b8bd02",
 *     ..
 *   },
 *   "json": null,
 *   "url": "http://www.httpbin.org/post"
 * }
 */
```
{% endraw %}

Notice how the `"Content-Type"` in the return header is different now; it's `"multipart/form-data"` as opposed to `"x-www-form-urlencoded"`. This facilitates larger and more generic data uploads with POST.

When you upload a `cpr::File` with `Multipart`, the filename sent to the server defaults to the final component of the local path. Pass a second argument to `cpr::File` to override it.

{% raw %}
```c++
// The uploaded file is named "path-to-file"
cpr::Response single_file = cpr::Post(cpr::Url{"http://www.httpbin.org/post"},
                  cpr::Multipart{{"part-name", cpr::File{"path-to-file"}}});

// The uploaded file is named "new-file-name"
cpr::Response renamed_file = cpr::Post(cpr::Url{"http://www.httpbin.org/post"},
                  cpr::Multipart{{"part-name", cpr::File{"path-to-file", "new-file-name"}}});

// The uploaded files are named "path-to-file1" and "path-to-file2"
cpr::Response multiple_files = cpr::Post(cpr::Url{"http://www.httpbin.org/post"},
                  cpr::Multipart{{"part-name", cpr::Files{"path-to-file1", "path-to-file2"}}});

// The uploaded files are named "new-file-name1" and "new-file-name2"
cpr::Response renamed_files = cpr::Post(cpr::Url{"http://www.httpbin.org/post"},
                  cpr::Multipart{{"part-name", cpr::Files{
                                       cpr::File{"path-to-file1", "new-file-name1"},
                                       cpr::File{"path-to-file2", "new-file-name2"},
                               }}});
```
{% endraw %}

Use `cpr::Buffer` when a file's contents are already in memory. Keep the referenced bytes alive until the request finishes, including when you submit it asynchronously.

{% raw %}
```c++
// STL containers like vector, string, etc.
std::vector<char> bytes{'t', 'e', 's', 't'};
cpr::Response from_vector = cpr::Post(cpr::Url{"http://www.httpbin.org/post"},
                   cpr::Multipart{{"key", "large value"},
                                  {"name", cpr::Buffer{bytes.begin(), bytes.end(), "filename.txt"}}});

// C-style pointers
const char content[] = "test";
cpr::Response from_array = cpr::Post(cpr::Url{"http://www.httpbin.org/post"},
                   cpr::Multipart{{"key", "large value"},
                                  {"name", cpr::Buffer{content, content + 4, "filename.txt"}}});
```
{% endraw %}

To upload a file or generated data incrementally through a callback, use `cpr::MultipartStream`. See [Streaming Multipart Uploads](/advanced-usage.html#streaming-multipart-uploads) for an example and callback lifetime requirements.

## Authentication

Any self-respecting networking library should have support for authentication. It's rare for a web API to allow unfettered access to the datasets they guard. Most often they require a username/password pair:

```c++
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

```c++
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

```c++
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

`cpr::Bearer` is available with every [supported system libcurl version](/#requirements).

With these basic operations, modern C++ has access to a significant portion of the world wide web's APIs. For more complex applications, check out the [Advanced Usage guides](/advanced-usage.html).
