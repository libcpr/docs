---
title: "Session objects"
sidebar_position: 1
---

Under the hood, all calls to the primary API modify an object called a `Session` before performing the request. This is the only truly stateful piece of the library, and for most applications it isn't necessary to act on a `Session` directly, preferring to let the library handle it for you.

However, in cases where it is useful to hold on to state, you can use a `Session`:

```cpp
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

`SetParameters()` replaces the session's query parameters. Starting with cpr 1.16.0, use `AddUrlParameter()` to append a single parameter. It preserves insertion order and allows repeated keys.

```cpp
cpr::Session session;
session.SetUrl(cpr::Url{"https://httpbin.org/get"});
session.SetParameters(cpr::Parameters{{"tag", "cpp"}});
session.AddUrlParameter({"tag", "http"});
std::cout << session.GetFullRequestUrl() << '\n'; // https://httpbin.org/get?tag=cpp&tag=http
```

`Session`'s state also includes any custom headers and content being sent. Once you performed a request both will be re-attached to any subsequent request. Resending the body can be prevented by a call to `RemoveContent()`, while headers can also be deleted manually:

```cpp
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

`Session` also allows you to get the full request URL before a request is actually made:

```cpp
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
cpr::Parameters parameters = cpr::Parameters{{"hello", "world"}};
cpr::Session session;
session.SetUrl(url);
session.SetParameters(parameters);

std::string fullRequestUrl = session.GetFullRequestUrl();
std::cout << fullRequestUrl << std::endl;   // Prints http://www.httpbin.org/get?hello=world
```

`Session` actually exposes two different interfaces for setting the same option. If you wanted you can do this instead of the above:

```cpp
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
cpr::Parameters parameters = cpr::Parameters{{"hello", "world"}};
cpr::Session session;
session.SetOption(url);
session.SetOption(parameters);
cpr::Response r = session.Get();
```

Most request options have both a named setter and a `SetOption()` overload. The free request functions use `SetOption()` to apply their arguments. For session headers, `SetHeader()` replaces the entire set, and `UpdateHeader()` merges entries into it.

The key to all of this is actually the way [libcurl](https://curl.se/libcurl/) is designed. It uses a somewhat [policy-based design](https://en.wikipedia.org/wiki/Policy-based_design) that relies on configuring a single library object (the `curl` handle). Each option configured into that object changes its behavior in mostly orthogonal ways.

`Session` leverages that and exposes a more modern interface that's free of the macro-heavy hulkiness of libcurl. Understanding the policy-based design of libcurl is important for understanding the way the `Session` object behaves.

`Session` may also be used in scenarios when you want to benefit from `cpr`'s API for settings options and getting results back, but you need to perform the http request using `curl`'s advanced api such as `curl_multi_socket_action()`. In this case, you need to:

1. prepare the request using one of `PrepareGet`, `PreparePut`, etc... instead of `Get`, `Put`, ... respectively
2. perform the request yourself using `curl`'s API, fetching  the `curl` handle from the session using `GetCurlHolder()`
3. once `curl`is done, give the resulting `CURLcode` to the session using `Complete()` and get the `Response` objet

Keep in mind that `Session` is stateful, which means that you can't prepare multiple requests concurrently using the same `Session`: a request must be completed before you prepare the next one.

```cpp
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
cpr::Session session;
session.SetOption(url);
session.PrepareGet();

// Here, curl_easy_perform would typically be replaced
// by a more complex scheme using curl_multi API
CURLcode curl_result = curl_easy_perform(session.GetCurlHolder()->handle);

cpr::Response response = session.Complete(curl_result);
```

## Thread Safety

Use each `cpr::Session` sequentially. Once you start a request, wait for it to finish before changing options, inspecting the session, or starting another request on it. This also applies while a session's async request is queued or running. Use separate sessions or [free asynchronous request functions](asynchronous-requests.md) for concurrent requests.
