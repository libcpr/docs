---
layout: default
title: cpr - Advanced Usage
---

## Version Macros

The generated `<cpr/cprver.h>` header provides `CPR_VERSION` as a string and `CPR_VERSION_MAJOR`, `CPR_VERSION_MINOR`, and `CPR_VERSION_PATCH` as integers. `CPR_VERSION_NUM` packs those three components into a hexadecimal integer in the form `0xAABBCC`. For example, `0x010F01` represents cpr 1.15.1.

Starting with cpr 1.16.0, both the headers and `import cpr;` expose `cpr::CPR_VERSION_STRING`, `cpr::CPR_VERSION_HEX`, and `cpr::CPR_VERSION_MAJOR_NUM`, `cpr::CPR_VERSION_MINOR_NUM`, and `cpr::CPR_VERSION_PATCH_NUM`. Use the header macros for preprocessor checks and the typed constants from module code.

## Response Objects

`cpr::Response` holds the results of a request. Its data fields are public and mutable.

A `Response` has these fields and methods:

{% raw %}
```c++
long status_code;               // The HTTP status code for the request
std::string text;               // The body of the HTTP response
Header header;                  // A map-like collection of the header fields
Url url;                        // The effective URL of the ultimate request
double elapsed;                 // The total time of the request in seconds
Cookies cookies;                // Cookies obtained from the session's cookie store
Error error;                    // An error object containing the error code and a message
std::string raw_header;         // The raw header string
std::string status_line;        // The status line of the response
std::string reason;             // The reason for the status code
cpr_off_t uploaded_bytes;       // How many bytes have been sent to the server
cpr_off_t downloaded_bytes;     // How many bytes have been received from the server
long redirect_count;            // How many redirects occurred
std::string primary_ip;         // IP address of the connected peer, when available
std::uint16_t primary_port;     // Port of the connected peer, when available

std::vector<CertInfo> GetCertInfos() const; // Certificate details for a supported TLS backend
```
{% endraw %}

Check `error` for transfer failures before interpreting the HTTP status code. An HTTP error such as 404 can arrive in a successful transfer.

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"https://httpbin.org/get"});
if (r.error) {
    std::cerr << r.error.message << std::endl;
} else if (r.status_code >= 400) {
    std::cerr << "Error [" << r.status_code << "] making request" << std::endl;
} else {
    std::cout << "Request took " << r.elapsed << std::endl;
    std::cout << "Body:" << std::endl << r.text;
}
```
{% endraw %}

Starting with cpr 1.16.0, use `cpr::to_string(r.error.code)` to log the symbolic error code alongside its message.

The `Header` is essentially a map with an important modification. Its keys are case insensitive as required by [RFC 7230](http://tools.ietf.org/html/rfc7230#section-3.2):

```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"});
std::cout << r.header["content-type"] << std::endl;
std::cout << r.header["Content-Type"] << std::endl;
std::cout << r.header["CoNtEnT-tYpE"] << std::endl;
```

All of these should print the same value, `"application/json"`.

On the other hand, Cookies are accessed through a vector-like interface, and you could access and check kinds of fields of a cookie:

```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/cookies/set?cookies=yummy"});
for (const cpr::Cookie& cookie : r.cookies) {
    std::cout << cookie.GetDomain() << ":";
    std::cout << cookie.IsIncludingSubdomains() << ":";
    std::cout << cookie.GetPath() << ":";
    std::cout << cookie.IsHttpsOnly() << ":";
    std::cout << cookie.GetExpiresString() << ":";
    std::cout << cookie.GetName() << ":";
    std::cout << cookie.GetValue() << std::endl;
    // For example, this will print:
    // www.httpbin.org:0:/:0:Thu, 01 Jan 1970 00:00:00 GMT:cookies:yummy
}
```

## Request Headers

Speaking of the `Header`, you can set custom headers in the request call. The object is exactly the same:

{% raw %}
```c++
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
{% endraw %}

The free request functions can merge multiple `Header` options when each is passed as a temporary or moved value. A later merged header overrides a matching name case-insensitively. A header passed as an lvalue replaces earlier headers. To merge a named header while keeping the original, pass a copy with `cpr::Header{headers}`.

{% raw %}
```c++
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
{% endraw %}

You've probably noticed a similarity between `Header`, `Parameters`, `Payload`, and `Multipart`. They all have constructors of the form:

{% raw %}
```c++
cpr::Header header = cpr::Header{{"header-key", "header-value"}};
cpr::Parameters parameters = cpr::Parameters{{"parameter-key", "parameter-value"}};
cpr::Payload payload = cpr::Payload{{"payload-key", "payload-value"}};
cpr::Multipart multipart = cpr::Multipart{{"multipart-key", "multipart-value"}};
```
{% endraw %}

`Header` is a case-insensitive map. `Parameters`, `Payload`, and `Multipart` accept lists of entries. Use `Parameters` for the query string, `Payload` for URL-encoded form data, and `Multipart` for a multipart form body.

## Session Objects

Under the hood, all calls to the primary API modify an object called a `Session` before performing the request. This is the only truly stateful piece of the library, and for most applications it isn't necessary to act on a `Session` directly, preferring to let the library handle it for you.

However, in cases where it is useful to hold on to state, you can use a `Session`:

{% raw %}
```c++
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
cpr::Parameters parameters = cpr::Parameters{{"hello", "world"}};
cpr::Session session;
session.SetUrl(url);
session.SetParameters(parameters);

cpr::Response r = session.Get();        // Equivalent to cpr::Get(url, parameters);
std::cout << r.url << std::endl;        // Prints http://www.httpbin.org/get?hello=world

cpr::Parameters new_parameters = cpr::Parameters{{"key", "value"}};
session.SetParameters(new_parameters);

cpr::Response new_r = session.Get();    // Equivalent to cpr::Get(url, new_parameters);
std::cout << new_r.url << std::endl;    // Prints http://www.httpbin.org/get?key=value
```
{% endraw %}

`SetParameters()` replaces the session's query parameters. Starting with cpr 1.16.0, use `AddUrlParameter()` to append a single parameter. It preserves insertion order and allows repeated keys.

{% raw %}
```c++
cpr::Session session;
session.SetUrl(cpr::Url{"https://httpbin.org/get"});
session.SetParameters(cpr::Parameters{{"tag", "cpp"}});
session.AddUrlParameter({"tag", "http"});
std::cout << session.GetFullRequestUrl() << '\n'; // https://httpbin.org/get?tag=cpp&tag=http
```
{% endraw %}

`Session`'s state also includes any custom headers and content being sent. Once you performed a request both will be re-attached to any subsequent request. Resending the body can be prevented by a call to `RemoveContent()`, while headers can also be deleted manually:

{% raw %}
```c++
cpr::Url getUrl = cpr::Url{"http://www.httpbin.org/get"};
cpr::Url postUrl = cpr::Url{"http://www.httpbin.org/post"};
cpr::Session session;
session.SetUrl(postUrl);
session.SetHeader(cpr::Header{{"My-Custom-Header", "hello"}, {"Content-Type", "application/json"}});
session.SetBody(cpr::Body{R"({"x": 5})"});

cpr::Response postResponse = session.Post();
std::cout << postResponse.text << std::endl;
// The request sends both headers and the JSON body.

session.RemoveContent();                    // don't send a body in next request
cpr::Header& headers = session.GetHeader(); // also don't send unnecessary headers
headers.erase("content-type");              // headers interface is case-insensitive
session.SetUrl(getUrl);
cpr::Response getResponse = session.Get();  // My-Custom-Header is still set.
std::cout << getResponse.text << std::endl;
```
{% endraw %}

`Session` also allows you to get the full request URL before a request is actually made:

{% raw %}
```c++
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
cpr::Parameters parameters = cpr::Parameters{{"hello", "world"}};
cpr::Session session;
session.SetUrl(url);
session.SetParameters(parameters);

std::string fullRequestUrl = session.GetFullRequestUrl();
std::cout << fullRequestUrl << std::endl;   // Prints http://www.httpbin.org/get?hello=world
```
{% endraw %}

`Session` actually exposes two different interfaces for setting the same option. If you wanted you can do this instead of the above:

{% raw %}
```c++
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
cpr::Parameters parameters = cpr::Parameters{{"hello", "world"}};
cpr::Session session;
session.SetOption(url);
session.SetOption(parameters);
cpr::Response r = session.Get();
```
{% endraw %}

Most request options have both a named setter and a `SetOption()` overload. The free request functions use `SetOption()` to apply their arguments. For session headers, `SetHeader()` replaces the entire set, and `UpdateHeader()` merges entries into it.

The key to all of this is actually the way [libcurl](http://curl.haxx.se/libcurl/) is designed. It uses a somewhat [policy-based design](https://en.wikipedia.org/wiki/Policy-based_design) that relies on configuring a single library object (the `curl` handle). Each option configured into that object changes its behavior in mostly orthogonal ways.

`Session` leverages that and exposes a more modern interface that's free of the macro-heavy hulkiness of libcurl. Understanding the policy-based design of libcurl is important for understanding the way the `Session` object behaves.

`Session` may also be used in scenarios when you want to benefit from `cpr`'s API for settings options and getting results back, but you need to perform the http request using `curl`'s advanced api such as `curl_multi_socket_action()`. In this case, you need to:

1. prepare the request using one of `PrepareGet`, `PreparePut`, etc... instead of `Get`, `Put`, ... respectively
2. perform the request yourself using `curl`'s API, fetching  the `curl` handle from the session using `GetCurlHolder()`
3. once `curl`is done, give the resulting `CURLcode` to the session using `Complete()` and get the `Response` objet

Keep in mind that `Session` is stateful, which means that you can't prepare multiple requests concurrently using the same `Session`: a request must be completed before you prepare the next one.

{% raw %}
```c++
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
cpr::Session session;
session.SetOption(url);
session.PrepareGet();

// Here, curl_easy_perform would typically be replaced
// by a more complex scheme using curl_multi API
CURLcode curl_result = curl_easy_perform(session.GetCurlHolder()->handle);

cpr::Response response = session.Complete(curl_result);
```
{% endraw %}

### Thread Safety

Use each `cpr::Session` sequentially. Once you start a request, wait for it to finish before changing options, inspecting the session, or starting another request on it. This also applies while a session's async request is queued or running. Use separate sessions or [free asynchronous request functions](#asynchronous-requests) for concurrent requests.

## Connection Pool

Connection pooling allows multiple HTTP requests to reuse the same underlying TCP connections, improving performance by avoiding connection establishment overhead. This is especially beneficial when making multiple requests to the same host.

{% raw %}
```c++
cpr::ConnectionPool pool;

// Multiple requests can reuse the same connection
cpr::Response r1 = cpr::Get(cpr::Url{"http://httpbin.org/get"}, pool);
cpr::Response r2 = cpr::Get(cpr::Url{"http://httpbin.org/headers"}, pool);
cpr::Response r3 = cpr::Get(cpr::Url{"http://httpbin.org/user-agent"}, pool);
```
{% endraw %}

Connection pools also work with sequential requests from `Session` objects:

{% raw %}
```c++
cpr::ConnectionPool pool;

// Session usage
cpr::Session session;
session.SetUrl(cpr::Url{"http://httpbin.org/post"});
session.SetConnectionPool(pool);
cpr::Response r = session.Post();
```
{% endraw %}

### Thread Safety

Do not use one pool, or copies of it, for concurrent requests on different threads. libcurl does not support concurrent cross-thread connection sharing through `CURL_LOCK_DATA_CONNECT`, even with share locking callbacks. See libcurl's [connection-sharing restrictions](https://curl.se/libcurl/c/CURLSHOPT_SHARE.html#CURLLOCKDATACONNECT) and [thread-safety documentation](https://curl.se/libcurl/c/threadsafe.html).

Use a separately constructed pool per worker thread. Copying a `ConnectionPool` shares its underlying connection state; it does not create an independent pool. In particular, do not pass the same pool to multiple concurrent `GetAsync` calls. Reuse each pool for sequential requests to the same host.


## HTTP Compression

HTTP compression is a capability that can improve transfer speed and bandwidth utilization between web servers and web clients.
When you issue a HTTP request, you could specify the supported compression schemes in the header: Accept-Encoding.
With this setting, you could avoid unexpected compression schemes or use the desired schemes:

{% raw %}
```c++
cpr::Url url{"https://httpbin.org/get"};
cpr::Response from_enum = cpr::Get(
    url, cpr::AcceptEncoding{cpr::AcceptEncodingMethods::deflate, cpr::AcceptEncodingMethods::gzip});
cpr::Response from_strings = cpr::Get(url, cpr::AcceptEncoding{"deflate", "gzip"});
```
{% endraw %}

Also, you could use `cpr::Session` to make the connection stateful:

{% raw %}
```c++
cpr::Session session;
session.SetUrl(cpr::Url{"https://httpbin.org/get"});

session.SetAcceptEncoding(cpr::AcceptEncoding{cpr::AcceptEncodingMethods::deflate,
                                             cpr::AcceptEncodingMethods::gzip});

cpr::Response response = session.Get();
```
{% endraw %}

### Defaults

To allow `cpr` and therefore `libcurl` decide which compressions are accepted, or just to enable all supported compression methods, pass an empty list to `cpr::AcceptEncoding`.
**This is also the default behavior if nothing else gets configured.**

{% raw %}
```c++
// An empty list of accepted encodings in combination with a direct request without any state
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::AcceptEncoding{});

// An empty list of accepted encodings in combination with a stateful cpr::Session object
session.SetAcceptEncoding(cpr::AcceptEncoding{});
```
{% endraw %}

### Disabling the `Accept-Encoding` Header

Pass `cpr::AcceptEncodingMethods::disabled` or `"disabled"` as the sole value to stop libcurl from adding the `Accept-Encoding` header and turning on automatic content decoding. A manually supplied header is still sent. Combining `disabled` with another encoding throws `std::invalid_argument` during request preparation.

{% raw %}
```c++
cpr::Session session;
session.SetUrl(cpr::Url{"https://example.com"});
session.SetAcceptEncoding(cpr::AcceptEncoding{cpr::AcceptEncodingMethods::disabled});
cpr::Response response = session.Get();
```
{% endraw %}

For more information, please refer to [HTTP compression - Wikipedia](https://en.wikipedia.org/wiki/HTTP_compression) and [CURLOPT_ACCEPT_ENCODING](https://curl.se/libcurl/c/CURLOPT_ACCEPT_ENCODING.html).

## Large Requests

Use `cpr::BodyView` to send bytes you already own without copying them into CPR or libcurl. Keep the underlying storage alive and unmodified until every request using it completes, including async requests.

{% raw %}
```c++
const std::string body = "data to upload";
const cpr::BodyView view{std::string_view{body}};
cpr::Response first = cpr::Post(cpr::Url{"https://httpbin.org/post"}, view);
cpr::Response second = cpr::Post(cpr::Url{"https://httpbin.org/post"}, view);
```
{% endraw %}

## Streaming Multipart Uploads

Use `cpr::MultipartStream` to supply an individual multipart part through a read callback. This lets you upload large files or generated data incrementally without loading the entire body into memory. Streamed parts can be mixed with ordinary fields, `cpr::File` parts, and `cpr::Buffer` parts in the same `cpr::Multipart`.

CPR generates the multipart boundaries and the request's `Content-Type` header. You can supply a filename and a content type for each streamed part. Omit the filename to send a streamed form field.

### Streaming a File

The following example uses the standard filesystem backend. It opens the file with its native path and captures a shared pointer to the stream. This also supports Unicode paths on Windows.

{% raw %}
```c++
#include <cpr/cpr.h>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <memory>
#include <stdexcept>
#include <string>
#include <utility>

cpr::Response Upload(const cpr::Url& url, const std::filesystem::path& path) {
    // The native filesystem path lets the C++ library open Unicode Windows paths.
    std::shared_ptr<std::ifstream> file = std::make_shared<std::ifstream>(path, std::ios::binary);
    if (!file->is_open()) {
        throw std::runtime_error("Cannot open upload file");
    }

    // u8string() returns std::string in C++17 and std::u8string in C++20 and later.
    const auto utf8_filename = path.filename().u8string();
    cpr::MultipartStream stream{
        cpr::ReadCallback{
            static_cast<cpr::cpr_off_t>(std::filesystem::file_size(path)),
            [file](char* buffer, size_t& size, intptr_t) {
                file->read(buffer, static_cast<std::streamsize>(size));
                size = static_cast<size_t>(file->gcount());
                return !file->bad() && (!file->fail() || file->eof());
            }},
        std::string(utf8_filename.begin(), utf8_filename.end()),
        [file](cpr::cpr_off_t offset, int origin) {
            if (origin != SEEK_SET || offset < 0) {
                return false;
            }
            file->clear(); // Clear EOF before rewinding.
            file->seekg(static_cast<std::streamoff>(offset), std::ios::beg);
            return !file->fail();
        }};

    return cpr::Post(url, cpr::Multipart{
        cpr::Part{"description", "An uploaded file"},
        cpr::Part{"file", std::move(stream), "application/octet-stream"}});
}
```
{% endraw %}

### Read Callback

The `cpr::ReadCallback` supplied to `cpr::MultipartStream` provides data for that part only. Unlike a request-level read callback, each streamed part can have its own reader.

The callback receives the available buffer capacity in `size`. Fill the buffer and replace `size` with the number of bytes written. Set `size` to zero at end-of-file. Returning `false`, throwing an exception, or reporting more bytes than the buffer capacity aborts the request with `cpr::ErrorCode::ABORTED_BY_CALLBACK`.

Supply the exact byte count to `cpr::ReadCallback` when it is known. If you omit the count, the size is `-1`, indicating an unknown-length stream. HTTP/1.1 multipart requests with unknown-length parts use chunked transfer encoding, which some servers do not accept.

### Rewinding a Stream

The optional seek callback receives a byte offset and a `SEEK_*` origin and returns `true` on success. Redirects and authentication challenges may require libcurl to rewind and resend a part. Without a seek callback, resending may fail with `cpr::ErrorCode::SEND_FAIL_REWIND`. A failed or throwing seek callback also causes rewind failure.

When making another request with the same source, rewind it yourself or supply a fresh source.

### Callback Lifetime

CPR copies the callback objects into each MIME part and releases those copies when the MIME structure is replaced, removed, or destroyed. Capture resources such as the file by owning value, for example with `std::shared_ptr`, when using `cpr::PostAsync`. Capturing references or using `cpr::ReadCallback::userdata` does not extend the referenced resource's lifetime.

Copies of callbacks may share captured state, so use separate sources for concurrent uploads. Streaming an already-open file also works with Windows libcurl builds that lack Unicode path support. Path-based `cpr::File` uploads still depend on that support.

## Large Responses

In case you expect a large string as a response, you should reserve space for it beforehand to prevent it from being moved and resized too often.
For example, we expect the server to return roughly 4 million characters in this response with a chunk size of 256 characters. Without reserving space for 4 million characters beforehand, the string have to be moved roughly five times in case it grows exponentially.
In reality, this usually happens less, since we usually receive larger chunks from the server.

So to get around this one could do the following:
{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://xxx/file"},
                  cpr::ReserveSize{1024 * 1024 * 4});   // Reserve space for at least 4 million characters
```
{% endraw %}

## Asynchronous Requests

Making an asynchronous request uses a similar but separate interface:

```c++
cpr::AsyncResponse fr = cpr::GetAsync(cpr::Url{"http://www.httpbin.org/get"});
// Sometime later...
cpr::Response r = fr.get(); // This blocks until the request is complete
std::cout << r.text << std::endl;
```

The call is otherwise identical except instead of `Get`, it's `GetAsync`. Similarly for POST requests, you would call `PostAsync`. The return value of an asynchronous call is actually an `AsyncWrapper<Response>`, which exposes public member functions analogous to those of [`std::future<T>`](https://en.cppreference.com/w/cpp/thread/future):

```c++
cpr::AsyncResponse fr = cpr::GetAsync(cpr::Url{"http://www.httpbin.org/get"});
fr.wait(); // This waits until the request is complete
cpr::Response r = fr.get(); // Since the request is complete, this returns immediately
std::cout << r.text << std::endl;
```

You can even put a bunch of requests into a `std` container and get them all later:

{% raw %}
```c++
std::vector<cpr::AsyncResponse> container{};
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
for (int i = 0; i < 10; ++i) {
    container.emplace_back(cpr::GetAsync(url, cpr::Parameters{{"i", std::to_string(i)}}));
}
// Sometime later
for (cpr::AsyncResponse& ar: container) {
    cpr::Response r = ar.get();
    std::cout << r.text << std::endl;
}
```
{% endraw %}

The `Multi<method>Async` functions submit a batch of requests to the shared thread pool. Pass one tuple of options per request. A homogeneous `std::array` also works. The returned wrappers let you request cancellation of queued or active transfers.

{% raw %}
```c++
cpr::Url post_url{"https://httpbin.org/post"};
std::vector<cpr::AsyncWrapper<cpr::Response, true>> responses = cpr::MultiPostAsync(
    std::tuple{post_url, cpr::Payload{{"name", "Alice"}}},
    std::tuple{post_url, cpr::Payload{{"role", "admin"}}});

if (responses.front().wait_for(std::chrono::milliseconds{10}) == std::future_status::timeout) {
    for (cpr::AsyncWrapper<cpr::Response, true>& pending : responses) {
        if (pending.wait_for(std::chrono::milliseconds{0}) == std::future_status::timeout) {
            (void) pending.Cancel();
        }
    }
}

for (cpr::AsyncWrapper<cpr::Response, true>& pending : responses) {
    if (pending.valid()) {
        std::cout << pending.get().status_code << '\n';
    }
}
```
{% endraw %}

`Cancel()` signals a cancellation request and returns without waiting for the transfer to stop. If a transfer has already reached the server, cancellation cannot undo its effects. Calling `get()` or `wait()` on a cancelled wrapper throws `std::logic_error`.

Asynchronous requests can also be performed using a `cpr::Session` object. It is important to note that the asynchronous request is performed directly on the session object, modifying it in the process.
Create the session with `std::make_shared<cpr::Session>()` so the pending task can keep it alive. Wait for the result before using the same session again.
Here is an example for an asynchronous get request which uses a session object:

{% raw %}
```c++
std::shared_ptr<cpr::Session> session = std::make_shared<cpr::Session>();
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
session->SetUrl(url);
cpr::AsyncResponse fr = session->GetAsync();
cpr::Response r = fr.get();
std::cout << r.text << std::endl;
```
{% endraw %}

Asynchronous HTTP methods, multi-async requests, and session async downloads use the shared [thread pool](#thread-pool). The free `cpr::DownloadAsync(path, ...)` runs through `std::async`. Free request functions copy or move request options into the task. Keep objects borrowed by those options, such as a `BodyView` or a reference captured by a callback, alive until the task completes. The generic `cpr::async()` and `cpr::ThreadPool::Submit()` interfaces also support `std::ref()` for explicitly borrowed arguments.

## Asynchronous Callbacks

C++ Requests also supports a callback interface for asynchronous requests. Using the callback interface, you pass in a functor (lambda, function pointer, etc.) as the first argument, and then pass in the rest of the options you normally would in a blocking request. The functor needs to have a single parameter, a `Response` object -- this response is populated when the request completes and the function body executes.

Here's a simple example:

```c++
cpr::AsyncWrapper<std::string, true> future_text = cpr::GetCallback([](cpr::Response r) {
        return r.text;
    }, cpr::Url{"http://www.httpbin.org/get"});
// Sometime later
if (future_text.wait_for(std::chrono::seconds(0)) == std::future_status::ready) {
    std::cout << future_text.get() << std::endl;
}
```

There are a couple of key features to point out here:

1. The return value is a `std::string`. This isn't hardcoded -- the callback is free to return any value it pleases! When it's time to get that value, a check for if the request is complete is made, and a simple `.get()` call on the future grabs the correct value. This flexibility makes the callback interface delightfully simple, generic, and effective!
2. The lambda capture is empty, but absolutely doesn't need to be. Anything that can be captured inside a lambda normally can be captured in a lambda passed into the callback interface. This additional vector of flexibility makes it highly preferable to use lambdas, though any functor with a `Response` parameter will compile and work.

Additionally, you can enforce immutability of the `Response` simply with a `const Response&` parameter instead of `Response`.

To use asynchronous callbacks on a session, create the session with `std::make_shared<cpr::Session>()` so the task can keep it alive.
{% raw %}
```c++
std::shared_ptr<cpr::Session> session = std::make_shared<cpr::Session>();
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
session->SetUrl(url);
cpr::AsyncWrapper<std::string> future_text = session->GetCallback([](cpr::Response r) {
        return r.text;
    });
// Sometime later
if (future_text.wait_for(std::chrono::seconds(0)) == std::future_status::ready) {
    std::cout << future_text.get() << std::endl;
}
```
{% endraw %}

## Thread Pool

[Asynchronous Requests](#asynchronous-requests), [Asynchronous Callbacks](#asynchronous-callbacks), and `cpr::async()` use the process-wide `cpr::GlobalThreadPool`. Local `cpr::ThreadPool` instances can also execute your own tasks; they start when constructed and stop when destroyed.

### Selecting a Backend

Select the backend when configuring cpr. The builtin backend is the default and adds no dependencies:

```sh
cmake -S . -B build -DCPR_THREAD_POOL=BUILTIN
# Use an existing Boost installation (1.70 or newer):
cmake -S . -B build -DCPR_THREAD_POOL=BOOST_ASIO
```

With CMake FetchContent, set `CPR_THREAD_POOL` before `FetchContent_MakeAvailable(cpr)`. Other values are rejected at configuration time. cpr does not download Boost; its public headers forward-declare the optional Asio context type. Installed cpr packages built with `BOOST_ASIO` discover the exact Boost version used to build cpr through their CMake package configuration, for both shared and static libraries.

| Backend | Workers | Changing the maximum while running |
|---------|---------|------------------------------------|
| `BUILTIN` | Grows on demand up to the maximum; excess idle workers retire after an idle timeout, retaining the minimum. | Excess workers retire as their active tasks finish; queued tasks are preserved. |
| `BOOST_ASIO` | Owns a `boost::asio::thread_pool` with a fixed worker count equal to the maximum. The minimum is retained as configuration. | Waits for active tasks and replaces the executor, preserving queued tasks. |
| `BOOST_ASIO` with a caller-owned context | Creates no workers. The maximum limits simultaneous cpr tasks; the minimum is retained as configuration. | Applies the new limit to subsequent task claims; active tasks finish normally. |

### Configuring Worker Limits

The default minimum is zero. The default maximum is `std::thread::hardware_concurrency()`, or one if the hardware concurrency is unknown. Configure the global pool before submitting requests:

```c++
#include <cpr/async.h>

cpr::async::startup(1, 8);
cpr::GlobalThreadPool* pool = cpr::GlobalThreadPool::GetInstance();

// Update both limits together, avoiding invalid intermediate values.
pool->SetThreadCounts(2, 4);

// Individual setters are also available.
pool->SetMinThreadCount(1);
pool->SetMaxThreadCount(8);
```

The maximum must be nonzero and the minimum must not exceed it. Invalid limits throw `std::invalid_argument` and leave the existing configuration unchanged. `cpr::async::startup(minimum, maximum)` lazily creates the global pool and sets both limits together; it does not restart a pool stopped with `Stop()`. Call `Start()` to resume it.

The count getters return synchronized snapshots:

```c++
#include <cpr/async.h>
#include <iostream>

cpr::ThreadPool* pool = cpr::GlobalThreadPool::GetInstance();
std::cout << "Current thread count: " << pool->GetCurThreadCount() << '\n';
std::cout << "Min thread count: " << pool->GetMinThreadCount() << '\n';
std::cout << "Max thread count: " << pool->GetMaxThreadCount() << '\n';
std::cout << "Idle thread count: " << pool->GetIdleThreadCount() << '\n';
```

For owned workers, the current count includes active and idle workers and can temporarily exceed a reduced maximum. With a caller-owned context it reports active cpr tasks, and the idle count is always zero because cpr does not manage the context's threads.

### Submitting Tasks

`Submit()` returns a `std::future` for the callable's result. The callable and its arguments are copied or moved into owned storage and moved into the invocation. Move-only values, member pointers, and `std::ref()` are supported. Callable exceptions propagate through `future.get()`. Borrowed arguments and objects returned by reference must remain alive for their use.

```c++
#include <cpr/threadpool.h>
#include <future>

cpr::ThreadPool pool(0, 4);
std::future<int> result = pool.Submit([](int value) { return value * 2; }, 21);
int value = result.get(); // 42
pool.Wait();
```

Use `cpr::async(fn, args...)` to submit a generic task to the global pool and receive a `cpr::AsyncWrapper` instead.

### Lifecycle

`Wait()` blocks until a running pool has no queued or active tasks, without stopping it. On a stopped pool, it waits for shutdown or executor replacement to finish; work queued for a later `Start()` does not prevent return. Concurrent submissions can add more work after `Wait()` returns.

`Stop()` disables dispatch, cancels tasks queued at that moment, and waits for active tasks to finish. Canceled futures report `std::future_errc::broken_promise` when read. Tasks submitted after dispatch stops are retained for the next `Start()`. Calling `Stop()` again cancels those tasks too. Destroying a pool stops it and cancels remaining queued work.

```c++
#include <cpr/threadpool.h>
#include <future>
#include <iostream>

cpr::ThreadPool pool(0, 4);
pool.Stop();

// This task stays queued until Start().
std::future<int> result = pool.Submit([] { return 42; });
pool.Start();
std::cout << result.get() << '\n';
pool.Wait();
pool.Stop();
```

Repeated `Start()` and `Stop()` calls are supported. `Start()` on a running pool does nothing. `GetState()` reports whether dispatch is enabled; `STOP` alone does not mean active tasks have finished. Use `Stop()` or `Wait()` to wait for shutdown.

Call lifecycle methods (`Start()`, `Stop()`, `Wait()`) and limit setters from outside the pool's workers; otherwise they throw `std::logic_error`. Destroy the pool outside its workers, with no concurrent calls accessing it. Tasks must not block on other tasks submitted to the same saturated pool, since every worker may be occupied by waiting tasks.

`cpr::async::cleanup()` permanently destroys the global pool, canceling queued work and waiting for active tasks. Call it only after the pool has been created, outside its workers, and with no concurrent operations accessing it. Do not submit requests afterward: the global singleton cannot be recreated after cleanup. To temporarily stop and restart the global pool, use its `Stop()` and `Start()` methods instead.

### Caller-Owned Boost.Asio Context

With `CPR_THREAD_POOL=BOOST_ASIO`, you can select a caller-owned `boost::asio::io_context` before any API initializes the global pool:

```c++
#include <boost/asio/io_context.hpp>
#include <cpr/cpr.h>

int main() {
    boost::asio::io_context context;
    cpr::async::startup(context, 0, 4);
    // Alternatively: cpr::GlobalThreadPool::GetInstance(context);
    cpr::AsyncWrapper<int> result = cpr::async([] { return 42; });
    context.run();
    int value = result.get();
    cpr::async::cleanup(); // Destroy the global pool before context.
    return value == 42 ? 0 : 1;
}
```

Use the same Boost version and compatible Asio configuration when building cpr and the application. Include Boost headers explicitly and link the application with `Boost::headers` as well as `cpr::cpr`:

```cmake
find_package(cpr REQUIRED)
# Match the Boost version used to build cpr.
find_package(Boost 1.70 REQUIRED)
target_link_libraries(your_target_name PRIVATE cpr::cpr Boost::headers)
```

The context must outlive the pool. cpr posts tasks but never runs, restarts, stops, or destroys your context. Drive its event loop yourself, and use an Asio work guard if background event-loop threads need to remain available between submissions. If the context has stopped, call `context.restart()` before running it again. cpr tasks, including HTTP requests, execute synchronously on the threads driving the context and occupy those threads until they finish. Actual parallelism depends on both the configured maximum and how many threads run the context.

`Wait()` requires another thread to drive the context while it blocks. Waiting on a future from the only event-loop thread also prevents queued tasks from running. `Stop()` and cleanup cancel pending cpr tasks and wait for active ones, leaving unrelated handlers alone. Canceled posted handlers remain safe if the context runs after the cpr pool has been destroyed.

The context choice is fixed on first initialization. Reusing the same context returns the existing global pool; using a different context or supplying one after the default global pool exists throws `std::logic_error`. Local pools also support `cpr::ThreadPool pool(context, 0, 4)` without changing the global pool. The builtin backend rejects context injection with `std::logic_error`.

## Setting a Timeout

Use `cpr::Timeout` to limit the entire transfer and `cpr::ConnectTimeout` to limit the connection phase. Both accept a millisecond count or a `std::chrono::milliseconds` duration. Use `cpr::LowSpeed` to abort a transfer whose average speed remains below a threshold in bytes per second for a specified duration.

```c++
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

## Setting Callbacks

CPR supports read, header, write, progress, and debug callbacks. See [Server-Sent Events](/sse.html) for the event-stream callback.

### ReadCallback

This callback function will be called every time `libcurl` is ready for data to be sent to the server, and provides for streaming uploads.

The callback signature looks like this.

```c++
  bool readCallback(char* buffer, size_t & length, intptr_t userdata);
```

Provide the callback with the ReadCallback options object.  Only one read callback may be set.
On entry, `length` is the buffer capacity. Fill the buffer and set `length` to the number of bytes written. Return `true` with `length` set to zero at end of input. Return `false` to cancel the transfer. Construct `ReadCallback` with a byte count if you know the input size.

For callbacks that supply individual parts of a multipart upload, see [Streaming Multipart Uploads](#streaming-multipart-uploads).

### HeaderCallback

This callback function gets called by `libcurl` once for each non-data line received from the server.
This includes empty lines and the `HTTP` status line.  `\r\n` endings are preserved.

The callback signature looks like this.

```c++
  bool headerCallback(std::string_view data, intptr_t userdata);
```

Provide the callback with the HeaderCallback options object.  Only one header callback may be set.
When a header callback is set, the Response object's `header` member will not be filled.
Return `true` on success, or `false` to **cancel** the transfer.

### WriteCallback

This callback function gets called by `libcurl` as soon as there is data received that needs to be saved, and provides for streaming downloads.
You could buffer data in your own way, or write every chunk immediately out to some other stream or file.

The callback signature looks like this.

```c++
  bool writeCallback(std::string_view data, intptr_t userdata);
```

Provide the callback with the WriteCallback options object.  Only one write callback may be set.
When a write callback is set, the Response object's `text` member will not be filled.
Return `true` on success, or `false` to **cancel** the transfer.

### ProgressCallback

While data is being transferred it will be called very frequently, and during slow periods like when nothing is being transferred it can slow down to about one call per second. The callback gets told how much data `libcurl` will transfer and has transferred, in number of bytes.

The callback signature looks like this.

```c++
  bool progressCallback(cpr::cpr_pf_arg_t downloadTotal, cpr::cpr_pf_arg_t downloadNow,
                        cpr::cpr_pf_arg_t uploadTotal, cpr::cpr_pf_arg_t uploadNow, intptr_t userdata);
```

The values are in bytes.  Return `true` to continue the transfer, and `false` to **cancel** it.

Here is an example of using the callback.

```c++
int main(int argc, char** argv) {
    cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                      cpr::ProgressCallback([](cpr::cpr_pf_arg_t downloadTotal, cpr::cpr_pf_arg_t downloadNow, cpr::cpr_pf_arg_t, cpr::cpr_pf_arg_t, intptr_t) -> bool
    {
        std::cout << "Downloaded " << downloadNow << " / " << downloadTotal << " bytes." << std::endl;
        return true;
    }));
    return 0;
}
```

### DebugCallback

This is called by `libcurl` for verbose debugging information, including all data transferred.

The callback signature looks like this.

```c++
  void debugCallback(cpr::DebugCallback::InfoType type, std::string_view data, intptr_t userdata);
```

`InfoType` distinguishes debug text (`TEXT`), incoming and outgoing headers (`HEADER_IN`, `HEADER_OUT`), body data (`DATA_IN`, `DATA_OUT`), and TLS data (`SSL_DATA_IN`, `SSL_DATA_OUT`). Copy the data if you need it after the callback returns. `cpr::Verbose{true}` enables libcurl's verbose output without a custom callback.


## Using Proxies

`Proxies`, like `Parameters`, are map-like objects. It's easy to set one:

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::Proxies{{"http", "http://www.fakeproxy.com"}});
std::cout << r.url << std::endl; // Prints http://www.httpbin.org/get, not the proxy url
```
{% endraw %}

It doesn't look immediately useful to have `Proxies` behave like a map, but when used with a `Session` it's more obvious:

{% raw %}
```c++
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
{% endraw %}

Setting `Proxies` on a `Session` lets you intelligently route requests using different protocols through different proxies without having to respecify anything but the request `Url`.

For an authenticated proxy, pass the username and password to `cpr::EncodedAuthentication`. It applies URL encoding and gives the result to `ProxyAuthentication`, keyed by the request protocol.

{% raw %}
```c++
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
{% endraw %}

Set the `"no_proxy"` entry in `cpr::Proxies` to override the environment's proxy exclusion list. Use `"myhost.com"` to exclude that host or use an empty string to clear the list.


## Sending Cookies

To send cookies back to the same service, pass the response's `Cookies` object as a request option. This serializes the name/value pairs as a Cookie header. To use libcurl's cookie matching across related requests, make those requests with the same session.

```c++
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

{% raw %}
```c++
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
{% endraw %}

CPR URL-encodes cookie names and values by default. Values already surrounded by double quotes are passed through as-is.

Disable URL encoding on the `Cookies` collection with `cookies.encode = false` or by passing `false` as its second constructor argument.
{% raw %}
```c++
cpr::Cookies cookies{{"flavor", "mint%20chip"}};
cookies.encode = false;
cpr::Response r = cpr::Get(cpr::Url{"https://httpbin.org/cookies"}, cookies);
std::cout << r.text << std::endl;
```
{% endraw %}

Use a numeric index to access a cookie by position, or a string to find the first cookie with that name. A missing name throws `std::out_of_range`.

```c++
const cpr::Cookie& cookie = cookies["flavor"];
std::cout << cookie.GetValue() << '\n';
```

## PUT and PATCH Requests

PUT and PATCH requests work identically to POST requests, with the only modification being that the specified HTTP method is `"PUT"` or `"PATCH"` instead of `"POST"`. Use this when the semantics of the API you're calling implements special behavior for these requests:

{% raw %}
```c++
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
{% endraw %}

Most often, PUTs are used to update an existing object with a new object. Of course, there's no guarantee that any particular API uses PUT semantics this way, so use it only when it makes sense to. Here's a sample PATCH request, it's essentially identical:

{% raw %}
```c++
#include <assert.h>

// We can't POST or PUT to the "/patch" endpoint so the status code is rightly 405
assert(cpr::Post(cpr::Url{"http://www.httpbin.org/patch"},
                 cpr::Payload{{"key", "value"}}).status_code == 405);
assert(cpr::Put(cpr::Url{"http://www.httpbin.org/patch"},
                cpr::Payload{{"key", "value"}}).status_code == 405);

// On the other hand, this works just fine[libcurl](http://curl.haxx.se/libcurl/)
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
{% endraw %}

As with PUT, PATCH only works if the method is supported by the API you're sending the request to.

## Download File

CPR specifically provides an interface for downloading files.

### Download To File

{% raw %}
```c++
std::ofstream file("image.png", std::ios::binary);
if (!file) {
    throw std::runtime_error("Could not open image.png");
}
cpr::Response response = cpr::Download(file, cpr::Url{"https://httpbin.org/image/png"});
file.close();
if (response.error || response.status_code != 200 || !file) {
    std::cerr << "Download failed: " << response.error.message << '\n';
}
```
{% endraw %}

### Download With Callback

Use a write callback to consume the body incrementally or accumulate it in your own buffer. CPR sends each received chunk to the callback. With `Download`, the response's `text` field is empty.

{% raw %}
```c++
std::string bytes;
cpr::WriteCallback write{[&bytes](std::string_view chunk, intptr_t) {
    bytes.append(chunk.data(), chunk.size());
    return true;
}};
cpr::Response response = cpr::Download(write, cpr::Url{"https://httpbin.org/bytes/1024"});
if (response.error || response.status_code != 200) {
    bytes.clear();
}
```
{% endraw %}

For an in-memory download with standard buffering, `cpr::Get()` puts the body in `response.text`. If you want to reserve capacity in your own buffer, `Session::GetDownloadFileLength()` sends a separate HEAD request to the configured URL and returns the reported length or `-1` when unavailable. Treat the length as a hint. The subsequent response can have a different size.

### Asynchronous Downloads

The free `cpr::DownloadAsync(path, ...)` opens the output path on a separate task and returns a `cpr::AsyncResponse`. It opens the file in text mode. Use the session overload with a stream opened in binary mode for byte-for-byte output on platforms that translate line endings.

{% raw %}
```c++
cpr::AsyncResponse text_download = cpr::DownloadAsync(
    cpr::fs::path{"page.html"}, cpr::Url{"https://example.com"});
cpr::Response text_response = text_download.get();

std::shared_ptr<cpr::Session> session = std::make_shared<cpr::Session>();
session->SetUrl(cpr::Url{"https://httpbin.org/image/png"});
std::ofstream image("image.png", std::ios::binary);
if (!image) {
    throw std::runtime_error("Could not open image.png");
}
cpr::AsyncResponse image_download = session->DownloadAsync(image);
cpr::Response image_response = image_download.get();
```
{% endraw %}

`Session::DownloadAsync()` also accepts a `cpr::WriteCallback`. Keep the output stream or any objects borrowed by the callback alive until the operation completes.

## Other Request Methods

C++ Requests also supports `DELETE`, `PATCH`, `HEAD`, and `OPTIONS` methods in the expected forms:

```c++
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

{% raw %}
```c++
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
{% endraw %}

`Request` returns a synchronous `cpr::Response`. For an asynchronous request with the same compile-time method selection, use `RequestAsync`. Like the method-specific async functions, it copies or moves its options into the task and returns a `cpr::AsyncResponse`:

{% raw %}
```c++
cpr::AsyncResponse pending = cpr::RequestAsync<cpr::HTTPMethod::kGet>(
        cpr::Url{"https://httpbin.org/get"},
        cpr::Header{{"Accept", "application/json"}});
cpr::Response response = pending.get();
```
{% endraw %}

Use the method-specific functions for multi-request operations.

## HTTPS Options

CPR verifies SSL certificates for HTTPS requests, just like a web browser. By default, SSL verification is enabled.

```c++
cpr::Response r = cpr::Get(cpr::Url{"https://www.httpbin.org/get"});
```

The underlying implementation automatically switches to SSL/TLS if `libcurl` provides the appropriate support.

You can also further customize the behavior of the SSL/TLS protocol by passing more configuration items to the request.

### SSL/TLS Version

CPR uses libcurl's default TLS version range unless you specify a version. Since libcurl 8.16.0, that range starts at TLS 1.2 unless the TLS backend requires a newer version. See [libcurl's TLS version documentation](https://curl.se/libcurl/c/CURLOPT_SSLVERSION.html).

Use `cpr::ssl::TLSv1_2` or `cpr::ssl::TLSv1_3` to set an explicit minimum. The `MaxTLSv1_*` options set the maximum when required by your application. TLS version availability depends on the libcurl build and its TLS backend.

```c++
cpr::SslOptions ssl_options = cpr::Ssl(cpr::ssl::TLSv1_2{});
cpr::Response response = cpr::Get(cpr::Url{"https://httpbin.org/get"}, ssl_options);
```

### ALPN and NPN

`cpr::ssl::ALPN` controls application protocol negotiation during the TLS handshake. It is enabled by default and lets peers negotiate HTTP/2 when supported. `cpr::ssl::NPN` is a legacy option available only when building with libcurl older than 7.86.0. See libcurl's [ALPN](https://curl.se/libcurl/c/CURLOPT_SSL_ENABLE_ALPN.html) and [NPN](https://curl.se/libcurl/c/CURLOPT_SSL_ENABLE_NPN.html) options.

### Verify SSL/TLS Certificate and Status

`cpr::ssl::VerifyHost` and `cpr::ssl::VerifyPeer` are enabled by default. They check the server name and the trust chain for the peer certificate. For a self-signed certificate or private CA, add the appropriate trust material with the [CA options](#certificate-authority-ca-bundle).

`cpr::ssl::VerifyStatus` is disabled by default. With a supported TLS backend, `cpr::ssl::VerifyStatus{true}` requires a valid stapled OCSP response. See [libcurl's certificate status option](https://curl.se/libcurl/c/CURLOPT_SSL_VERIFYSTATUS.html).

### Pinned Public Key

When negotiating a TLS or SSL connection, the server sends a certificate indicating its identity.
A public key is extracted from this certificate and if it does not exactly match the public key provided to this option,
`libcurl` (and therefore `CPR`) will abort the connection before sending or receiving any data.

You can specify the public key using the `PinnedPublicKey` option.
The string can be the file name of your pinned public key. The file format expected is "PEM" or "DER".
The string can also be any number of base64 encoded sha256 hashes preceded by "sha256//" and separated by ";"

```c++
cpr::SslOptions sslOpts = cpr::Ssl(cpr::ssl::PinnedPublicKey{"pubkey.pem"});
/* OR
cpr::SslOptions sslOpts = cpr::Ssl(cpr::ssl::PinnedPublicKey{"sha256//J0dKy1gw45muM4o/vm/tskFQ2BWudtp9XLxaW7OtowQ="});
*/
cpr::Response r = cpr::Get(cpr::Url{"https://www.httpbin.org/get"}, sslOpts);
```

If you do not have the server's public key file you can extract it from the server's certificate:

``` bash
# retrieve the server's certificate if you don't already have it
#
# be sure to examine the certificate to see if it is what you expected
#
# Windows-specific:
# - Use NUL instead of /dev/null.
# - OpenSSL may wait for input instead of disconnecting. Hit enter.
# - If you don't have sed, then just copy the certificate into a file:
#   Lines from -----BEGIN CERTIFICATE----- to -----END CERTIFICATE-----.
#
openssl s_client -servername www.httpbin.org -connect www.httpbin.org:443 < /dev/null | sed -n "/-----BEGIN/,/-----END/p" > www.httpbin.org.pem

# extract public key in pem format from certificate
openssl x509 -in www.httpbin.org.pem -pubkey -noout > www.httpbin.org.pubkey.pem

# convert public key from pem to der
openssl asn1parse -noout -inform pem -in www.httpbin.org.pubkey.pem -out www.httpbin.org.pubkey.der

# sha256 hash and base64 encode der to string for use
openssl dgst -sha256 -binary www.httpbin.org.pubkey.der | openssl base64
```

### SSL Client Certificate

Some HTTPS services require client certificates to be given at the time of connection for authentication and authorization.

Use `cpr::ssl::CertFile` and `cpr::ssl::KeyFile` to specify the certificate and key paths. With libcurl 7.71.0 or newer and a compatible TLS backend, use `CertBlob` and `KeyBlob` to pass certificate and key contents from memory.

To use a key file, pass its path.

```c++
cpr::SslOptions sslOpts = cpr::Ssl(cpr::ssl::CertFile{"cert.pem"}, cpr::ssl::KeyFile{"key.pem"});
cpr::Response r = cpr::Get(cpr::Url{"https://www.httpbin.org/get"}, sslOpts);
```
To use a key from memory, pass the PEM string to `KeyBlob`.

```c++
// pem_key contains the client's private key in PEM format.
cpr::SslOptions sslOpts = cpr::Ssl(cpr::ssl::CertFile{"cert.pem"},
                                  cpr::ssl::KeyBlob{std::move(pem_key)});
cpr::Response r = cpr::Get(cpr::Url{"https://www.httpbin.org/get"}, sslOpts);
```

The default certificate and private key files are in PEM format, and DER format files can also be imported via `DerCert` and `DerKey` if desired.

### Certificate Authority (CA) Bundle

The default trust store depends on libcurl's build settings and TLS backend. It can be a CA bundle, a certificate directory, or the operating system's certificate store. See [libcurl's CA bundle documentation](https://curl.se/libcurl/c/CURLOPT_CAINFO.html).

If you need to verify a self-signed certificate, you can use the `CaInfo` to specify the CA certificate bundle file, or `CaPath` to specify the directory where multiple CA certificate files are located. If `libcurl` is built against OpenSSL, the certificate directory must be prepared using the openssl `c_rehash` utility.

Use `cpr::ssl::CaInfoBlob` with libcurl 7.77.0 or newer and a compatible TLS backend to pass a PEM bundle from memory. libcurl copies the bundle during request setup. See [the supported backends](https://curl.se/libcurl/c/CURLOPT_CAINFO_BLOB.html).

```c++
// pem_bundle contains the certificate authorities you trust for this service.
cpr::SslOptions ssl_options = cpr::Ssl(cpr::ssl::CaInfoBlob{std::move(pem_bundle)});
cpr::Response response = cpr::Get(cpr::Url{"https://example.com"}, ssl_options);
```

For OpenSSL builds, `cpr::ssl::CaBuffer` also accepts a PEM bundle. With this option the session borrows the buffer inside `SslOptions`. Keep that options object alive and unmodified for as long as the session can use it.

### Retrieving Certificate Information

After a successful HTTPS request with a [TLS backend that provides certificate information](https://curl.se/libcurl/c/CURLOPT_CERTINFO.html), call `Response::GetCertInfos()` to retrieve a `std::vector<cpr::CertInfo>`. Each certificate has several text entries. The accessor reads the underlying handle, so collect the information before reusing the session for another request.

```c++
cpr::Response response = cpr::Get(cpr::Url{"https://github.com"});
if (!response.error) {
    for (const cpr::CertInfo& cert_info : response.GetCertInfos()) {
        for (const std::string& entry : cert_info) {
            std::cout << entry << '\n';
        }
    }
}
```

The output could look like:
```
[...]
Subject:C = US, ST = California, L = San Francisco, O = "GitHub, Inc.", CN = github.com
Issuer:C = US, O = DigiCert Inc, CN = DigiCert TLS Hybrid ECC SHA384 2020 CA1
Version:2
Serial Number:05189a54ebe8c7e903e0ab0d925545de
Signature Algorithm:ecdsa-with-SHA384
Public Key Algorithm:id-ecPublicKey
X509v3 Authority Key Identifier:keyid:0A:BC:08:29:17:8C:A5:39:6D:7A:0E:CE:33:C7:2E:B3:ED:FB:C3:7A
[...]
```

## Interface

It is also possible to specify the outgoing interface used by [libcurl](http://curl.haxx.se/libcurl/).
By default, the TCP stack decides which interface to use for this request.
You can change this behavior by passing the `cpr::Interface` option to your request.
Passing an empty string corresponds to passing a `nullptr` to `CURLOPT_INTERFACE`.
Further details: https://curl.se/libcurl/c/CURLOPT_INTERFACE.html

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::Interface{""}); // Let the TCP stack decide (same as default)
```
{% endraw %}

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::Interface{"eth0"}); // eth0 will be used as outgoing interface
```
{% endraw %}

A `cpr::Interface` object can also be created via `std::string_view` instead of `std::string`.

## Local Port and Range

Sometimes it is necessary to specify the local port number for the socket used by [libcurl](http://curl.haxx.se/libcurl/).
By default, the TCP stack decides which local port to use.
You can change this behaviour by passing the `cpr::LocalPort` option to your request or by calling `Session::SetLocalPort`.
When specifying a local port it is also recommended to specify a range if possible as the configured port might already be used.
This can be achieved by passing the `cpr::LocalPortRange` option to the request or by calling `Session::SetLocalPortRange`
Further details: https://curl.se/libcurl/c/CURLOPT_LOCALPORT.html, https://curl.se/libcurl/c/CURLOPT_LOCALPORTRANGE.html

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"},
                  cpr::LocalPort{50000},        // local port number 50000 will be used as source port
                  cpr::LocalPortRange{100});    // if port 50000 is already in use the first free port up to 50099 will be used
```
{% endraw %}

## Unix Sockets and User Agent

Use `cpr::UnixSocket` to send HTTP through a filesystem socket when your libcurl build supports Unix domain sockets. The URL still supplies the HTTP scheme, host, and path. Use `cpr::UserAgent` to set the user agent. Both options have corresponding session setters, `SetUnixSocket()` and `SetUserAgent()`.

{% raw %}
```c++
cpr::Response response = cpr::Get(
    cpr::Url{"http://localhost/health"},
    cpr::UnixSocket{"/run/my-service.sock"},
    cpr::UserAgent{"my-client/1.0"});
```
{% endraw %}

## Redirects

For configuring the behavior once a redirect occurs, the `cpr::Redirect` class exists.
It has four attributes.

* `maximum`: The maximum number of redirects to follow. Default: `50L`. `0`: Refuse any redirects. `-1`: Infinite number of redirects.
* `follow`: Follow 3xx redirects. Default: `true`.
* `cont_send_cred`: Continue to send authentication (user+password) credentials when following locations, even when hostname changed. Default: false
* `post_flags` selects which of 301, 302, and 303 redirects preserve POST. The default is `cpr::PostRedirectFlags::NONE`.

In the following example we will follow up to 42 redirects and in case we encounter a 301 or 302 redirect, we will post again.

{% raw %}
```c++
cpr::Response r = cpr::Post(cpr::Url{"https://httpbin.org/redirect-to?url=/post&status_code=302"},
                  cpr::Payload{{"key", "value"}},
                  cpr::Redirect{42L, true, false,
                                cpr::PostRedirectFlags::POST_301 | cpr::PostRedirectFlags::POST_302});
```
{% endraw %}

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

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://google.de"},
                  cpr::HttpVersion{cpr::HttpVersionCode::VERSION_2_0});
```
{% endraw %}

## Range Requests

HTTP range requests can be used to receive only a part of a HTTP message. This allows specific access to required areas of large files or to pause downloads and resume them later.

To make a simple HTTP range request, the range options need to be set as follows:

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/headers"},
                           cpr::Range{1, 5});
std::cout << r.text << std::endl;
/*
 * {
 *   "headers": {
 *     "Range": "bytes=1-5",
 *     ...
 *   }
 * }
 */
```
{% endraw %}

An omitted start defaults to zero, and an omitted end leaves the range open. Use a negative start and a positive end to request a suffix. For example, `cpr::Range{-1, 5}` requests the last five bytes.

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/headers"},
                           cpr::Range{-1, 5});
std::cout << r.text << std::endl;
/*
 * {
 *   "headers": {
 *     "Range": "bytes=-5",
 *     ...
 *   }
 * }
 */
```
{% endraw %}

Moreover, multiple ranges can be specified in a single request with `cpr::MultiRange`:

{% raw %}
```c++
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/headers"},
                           cpr::MultiRange{cpr::Range{1, 3}, cpr::Range{5, 6}});
std::cout << r.text << std::endl;
/*
 * {
 *   "headers": {
 *     "Range": "bytes=1-3, 5-6",
 *     ...
 *   }
 * }
 */
```
{% endraw %}

As always, there is of course also the possibility to set the range of a session object manually:

{% raw %}
```c++
cpr::Session session;
session.SetOption(cpr::Range{1, 3});                    // Alternative: SetRange()
session.SetOption(cpr::MultiRange{cpr::Range{1, 3},
                                  cpr::Range{5, 6}});   // Alternative: SetMultiRange()
```
{% endraw %}

## Interceptors

Cpr offers the possibility to pass user-implemented interceptors to a session, which can then monitor, modify and repeat requests.

### Single Session

To intercept a `cpr::Session` request, derive from `cpr::Interceptor` and implement `cpr::Response intercept(cpr::Session& session)`. Call `proceed(session)` to continue the chain and get the response. Return a response directly to end the chain early.

Here is an example implementation for an interceptor that logs the request without changing it:

{% raw %}
```c++
class LoggingInterceptor : public cpr::Interceptor {
  public:
    cpr::Response intercept(cpr::Session& session) override {
        // Log the request URL
        std::cout << "Request url: " << session.GetFullRequestUrl() << std::endl;

        // Proceed the request and save the response
        cpr::Response response = proceed(session);

        // Log response status code
        std::cout << "Response status code: " << response.status_code << std::endl;

        // Return the stored response
        return response;
    }
};
```
{% endraw %}

To add one or more concrete interceptor implementations to a session, they can be passed to `Session::AddInterceptor(const std::shared_ptr<Interceptor>& pinterceptor)`:

{% raw %}
```c++
// Setup the session
cpr::Url url{"https://www.httpbin.org/get"};
cpr::Session session;
session.SetUrl(url);

// Add an interceptor to the session
session.AddInterceptor(std::make_shared<LoggingInterceptor>());
```
{% endraw %}

The chain starts with the first interceptor added to the session and proceeds in registration order.

{% raw %}
```c++
// Make a get request to the session we have previously added our LoggingInterceptor to
cpr::Response response = session.Get();

/*
* Output produced by the LoggingInterceptor:
*   Request url: https://www.httpbin.org/get
*   Response status code: 200
*/
```
{% endraw %}

It should be noted that interceptors can make changes to the session object that is later passed to the proceed function and can thus fundamentally change the request. Of course, the returned response object can also be modified.

In addition, interceptors can even change the http method of the request by passing the proceed method another parameter of the enum type `cpr::Interceptor::ProceedHttpMethod`. The parameter required for download requests is also simply passed to the proceed method. For example, we can implement an interceptor which changes the request method to `HEAD`:

{% raw %}
```c++
class ChangeRequestMethodToHeadInterceptor : public cpr::Interceptor {
  public:
    cpr::Response intercept(cpr::Session& session) override {
        // Change the request http method to HEAD
        return proceed(session, cpr::Interceptor::ProceedHttpMethod::HEAD_REQUEST);
    }
};
```
{% endraw %}

### Multiperform

To intercept a `cpr::MultiPerform` batch, derive from `cpr::InterceptorMulti` and implement `std::vector<cpr::Response> intercept(cpr::MultiPerform& multi)`. Call `proceed(multi)` to continue the batch and get its responses.

Here is an example implementation for an interceptor that logs the request without changing it:

{% raw %}
```c++
#include <iostream>
#include <vector>
#include <memory>
#include <cpr/cpr.h>

class LoggingInterceptorMulti : public cpr::InterceptorMulti {
  public:
    std::vector<cpr::Response> intercept(cpr::MultiPerform& multi) override {
        // Log the request URL
        std::cout << "Request url:  " << multi.GetSessions().front().first->GetFullRequestUrl() << '\n';

        // Proceed the request and save the response
        std::vector<cpr::Response> response = proceed(multi);

        // Log response status code
        std::cout << "Response status code:  " << response.front().status_code << '\n';

        // Return the stored response
        return response;
    }
};

int main() {
    cpr::Url url{"https://www.httpbin.org/get"};
    std::shared_ptr<cpr::Session> session = std::make_shared<cpr::Session>();
    session->SetUrl(url);

    cpr::MultiPerform multi;
    multi.AddSession(session);
    multi.AddInterceptor(std::make_shared<LoggingInterceptorMulti>());

    multi.Get();
}

/*
* Output produced by the LoggingInterceptorMulti:
*   Request url: https://www.httpbin.org/get
*   Response status code: 200
*/
```
{% endraw %}

## Multi-Perform

`cpr::MultiPerform` drives multiple transfers concurrently through libcurl's multi interface. Each batch call blocks until the transfers finish, then returns responses in the order the sessions were added. Use [the multi-async functions](#asynchronous-requests) if the caller needs to continue while the transfers run.

Add separate sessions to the batch using `AddSession()`.

{% raw %}
```c++
// Create and setup session objects
cpr::Url url{"https://www.httpbin.org/get"};
std::shared_ptr<cpr::Session> session_1 = std::make_shared<cpr::Session>();
std::shared_ptr<cpr::Session> session_2 = std::make_shared<cpr::Session>();
session_1->SetUrl(url);
session_2->SetUrl(url);

// Create MultiPerform object
cpr::MultiPerform multiperform;

// Add sessions to the MultiPerform
multiperform.AddSession(session_1);
multiperform.AddSession(session_2);
```
{% endraw %}

Call `Get`, `Delete`, `Put`, `Head`, `Options`, `Patch`, or `Post` to apply the same HTTP method to each session.

{% raw %}
```c++
// Perform GET request on all previously added sessions
std::vector<cpr::Response> responses = multiperform.Get();
```
{% endraw %}

Since added sessions should not be used by their own as long as they are in use by a MultiPerform, it is possible to remove added sessions with `RemoveSession`:

{% raw %}
```c++
// Remove the first session from the MultiPerform
multiperform.RemoveSession(session_1);
```
{% endraw %}

In addition, it is possible to make several different HTTP requests in one MultiPerform. To do this, one has to pass the HTTP method belonging to the session as the second parameter when adding it with `AddSession` and then execute the `Perform` function:

{% raw %}
```c++
// Remove the session still registered from the previous example before re-adding it.
multiperform.RemoveSession(session_2);

// Register each session with its own method.
multiperform.AddSession(session_1, cpr::MultiPerform::HttpMethod::GET_REQUEST);
multiperform.AddSession(session_2, cpr::MultiPerform::HttpMethod::HEAD_REQUEST);

// Perform the specified method per session
multiperform.Perform();
```
{% endraw %}

For a batch of downloads, pass one output argument per session, in registration order. Each argument can be a `cpr::WriteCallback` or an open `std::ofstream` passed through `std::ref()`. Use `Download(outputs...)` to apply the download method to all sessions, or register all sessions with `HttpMethod::DOWNLOAD_REQUEST` and call `PerformDownload(outputs...)`. Keep downloads in their own batch.

Finally, for ease of use, there are the following API functions, which automatically create a MultiPerform object and required session objects to perform a multi perform: `cpr::MultiGet`, `cpr::MultiDelete`, `cpr::MultiPut`, `cpr::MultiHead`, `cpr::MultiOptions`, `cpr::MultiPatch`, `cpr::MultiPost`:
{% raw %}
```c++
// Performs two HTTP Get requests to https://www.httpbin.org/get, where the first one has an additional timeout option set.
// The number of parameter tuples specifies the number of sessions which will be internally created
cpr::Url url{"https://httpbin.org/get"};
std::vector<cpr::Response> responses = cpr::MultiGet(std::tuple{url, cpr::Timeout{1000}}, std::tuple{url});
```
{% endraw %}

## Manual domain name resolution (Resolve)

It is possible to specify which IP address should a specific domain name and port combination resolve to. It is possible to provide such a list of hostnames, addresses and ports. For example, it is possible to specify that www.example.com using port 443 should resolve to 127.0.0.1, but www.example.com using port 80 should resolve to 127.0.0.2, whereas subdomain.example.com using ports 443 and 80 should resolve to 127.0.0.3.

{% raw %}
```c++
std::vector<cpr::Resolve> addresses{
    {"www.example.com", "127.0.0.1", {443}},
    {"www.example.com", "127.0.0.2", {80}},
    {"subdomain.example.com", "127.0.0.3"} // Defaults to ports 80 and 443.
};
cpr::Response response = cpr::Get(cpr::Url{"https://www.example.com"}, addresses);
```
{% endraw %}

Use `Session::SetResolve()` for one entry or `Session::SetResolves()` for a vector of entries. Each call replaces the configured list. Pass all entries in one call to configure several overrides.
