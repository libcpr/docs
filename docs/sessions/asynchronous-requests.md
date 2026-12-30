---
title: "Asynchronous requests"
sidebar_position: 3
---

## Request functions

Making an asynchronous request uses a similar but separate interface:

```cpp
cpr::AsyncResponse fr = cpr::GetAsync(cpr::Url{"http://www.httpbin.org/get"});
// Sometime later...
cpr::Response r = fr.get(); // This blocks until the request is complete
std::cout << r.text << std::endl;
```

The call is otherwise identical except instead of `Get`, it's `GetAsync`. Similarly for POST requests, you would call `PostAsync`. The return value of an asynchronous call is actually an `AsyncWrapper<Response, true>`, which exposes public member functions analogous to those of [`std::future<T>`](https://en.cppreference.com/cpp/thread/future):

```cpp
cpr::AsyncResponse fr = cpr::GetAsync(cpr::Url{"http://www.httpbin.org/get"});
fr.wait(); // This waits until the request is complete
cpr::Response r = fr.get(); // Since the request is complete, this returns immediately
std::cout << r.text << std::endl;
```

You can even put a bunch of requests into a `std` container and get them all later:

```cpp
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

The `Multi<method>Async` functions submit a batch of requests to the shared thread pool. Pass one tuple of options per request. A homogeneous `std::array` also works. The returned wrappers let you request cancellation of queued or active transfers.

```cpp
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

`Cancel()` signals a cancellation request and returns without waiting for the transfer to stop. If a transfer has already reached the server, cancellation cannot undo its effects. Calling `get()` or `wait()` on a cancelled wrapper throws `std::logic_error`.

An `AsyncResponse` and the wrapper returned by the callback interface can be cancelled the same way:

```cpp
cpr::AsyncResponse fr = cpr::GetAsync(cpr::Url{"https://example.com/large-file"});
if (fr.wait_for(std::chrono::seconds{5}) == std::future_status::timeout) {
    (void) fr.Cancel();
}
```

A request that is still queued is not sent at all. An active transfer usually stops within a second. Until then it may still use the session and objects it borrowed, like the stream passed to `Session::DownloadAsync()`. To wait for its end, move the response into a wrapper without cancellation support:

```cpp
cpr::AsyncWrapper<cpr::Response> stopped = std::move(fr);
cpr::Response r = stopped.get(); // r.error.code is cpr::ErrorCode::ABORTED_BY_CALLBACK
```

Destroying an `AsyncResponse` does not cancel its request. Destroying a wrapper returned by a `Multi<method>Async` function does.

Asynchronous requests can also be performed using a `cpr::Session` object. It is important to note that the asynchronous request is performed directly on the session object, modifying it in the process.
Create the session with `std::make_shared<cpr::Session>()` so the pending task can keep it alive. Wait for the result before using the same session again.
Here is an example for an asynchronous get request which uses a session object:

```cpp
std::shared_ptr<cpr::Session> session = std::make_shared<cpr::Session>();
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
session->SetUrl(url);
cpr::AsyncResponse fr = session->GetAsync();
cpr::Response r = fr.get();
std::cout << r.text << std::endl;
```

Asynchronous HTTP methods, multi-async requests, and session async downloads use the shared [thread pool](thread-pool.md). The free `cpr::DownloadAsync(path, ...)` runs through `std::async`. Free request functions copy or move request options into the task. Keep objects borrowed by those options, such as a `BodyView` or a reference captured by a callback, alive until the task completes. The generic `cpr::async()` and `cpr::ThreadPool::Submit()` interfaces also support `std::ref()` for explicitly borrowed arguments.

## Asynchronous Callbacks

C++ Requests also supports a callback interface for asynchronous requests. Using the callback interface, you pass in a functor (lambda, function pointer, etc.) as the first argument, and then pass in the rest of the options you normally would in a blocking request. The functor needs to have a single parameter, a `Response` object -- this response is populated when the request completes and the function body executes.

Here's a simple example:

```cpp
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

The callback also runs if you call `Cancel()` on the returned wrapper. The error code of its response is `cpr::ErrorCode::ABORTED_BY_CALLBACK` then.

Additionally, you can enforce immutability of the `Response` simply with a `const Response&` parameter instead of `Response`.

To use asynchronous callbacks on a session, create the session with `std::make_shared<cpr::Session>()` so the task can keep it alive.
```cpp
std::shared_ptr<cpr::Session> session = std::make_shared<cpr::Session>();
cpr::Url url = cpr::Url{"http://www.httpbin.org/get"};
session->SetUrl(url);
cpr::AsyncWrapper<std::string, true> future_text = session->GetCallback([](cpr::Response r) {
        return r.text;
    });
// Sometime later
if (future_text.wait_for(std::chrono::seconds(0)) == std::future_status::ready) {
    std::cout << future_text.get() << std::endl;
}
```
