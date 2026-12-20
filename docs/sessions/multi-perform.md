---
title: "Multi-Perform"
sidebar_position: 5
---

`cpr::MultiPerform` drives multiple transfers concurrently through libcurl's multi interface. Each batch call blocks until the transfers finish, then returns responses in the order the sessions were added. Use [the multi-async functions](asynchronous-requests.md) if the caller needs to continue while the transfers run.

Add separate sessions to the batch using `AddSession()`.

```cpp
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

Call `Get`, `Delete`, `Put`, `Head`, `Options`, `Patch`, or `Post` to apply the same HTTP method to each session.

```cpp
// Perform GET request on all previously added sessions
std::vector<cpr::Response> responses = multiperform.Get();
```

Since added sessions should not be used by their own as long as they are in use by a MultiPerform, it is possible to remove added sessions with `RemoveSession`:

```cpp
// Remove the first session from the MultiPerform
multiperform.RemoveSession(session_1);
```

In addition, it is possible to make several different HTTP requests in one MultiPerform. To do this, one has to pass the HTTP method belonging to the session as the second parameter when adding it with `AddSession` and then execute the `Perform` function:

```cpp
// Remove the session still registered from the previous example before re-adding it.
multiperform.RemoveSession(session_2);

// Register each session with its own method.
multiperform.AddSession(session_1, cpr::MultiPerform::HttpMethod::GET_REQUEST);
multiperform.AddSession(session_2, cpr::MultiPerform::HttpMethod::HEAD_REQUEST);

// Perform the specified method per session
multiperform.Perform();
```

For a batch of downloads, pass one output argument per session, in registration order. Each argument can be a `cpr::WriteCallback` or an open `std::ofstream` passed through `std::ref()`. Use `Download(outputs...)` to apply the download method to all sessions, or register all sessions with `HttpMethod::DOWNLOAD_REQUEST` and call `PerformDownload(outputs...)`. Keep downloads in their own batch.

Finally, for ease of use, there are the following API functions, which automatically create a MultiPerform object and required session objects to perform a multi perform: `cpr::MultiGet`, `cpr::MultiDelete`, `cpr::MultiPut`, `cpr::MultiHead`, `cpr::MultiOptions`, `cpr::MultiPatch`, `cpr::MultiPost`:
```cpp
// Performs two HTTP Get requests to https://www.httpbin.org/get, where the first one has an additional timeout option set.
// The number of parameter tuples specifies the number of sessions which will be internally created
cpr::Url url{"https://httpbin.org/get"};
std::vector<cpr::Response> responses = cpr::MultiGet(std::tuple{url, cpr::Timeout{1000}}, std::tuple{url});
```
