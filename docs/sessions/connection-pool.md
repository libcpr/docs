---
title: "Connection pool"
sidebar_position: 2
---

Connection pooling allows multiple HTTP requests to reuse the same underlying TCP connections, improving performance by avoiding connection establishment overhead. This is especially beneficial when making multiple requests to the same host.

```cpp
cpr::ConnectionPool pool;

// Multiple requests can reuse the same connection
cpr::Response r1 = cpr::Get(cpr::Url{"http://httpbin.org/get"}, pool);
cpr::Response r2 = cpr::Get(cpr::Url{"http://httpbin.org/headers"}, pool);
cpr::Response r3 = cpr::Get(cpr::Url{"http://httpbin.org/user-agent"}, pool);
```

Connection pools also work with sequential requests from `Session` objects:

```cpp
cpr::ConnectionPool pool;

// Session usage
cpr::Session session;
session.SetUrl(cpr::Url{"http://httpbin.org/post"});
session.SetConnectionPool(pool);
cpr::Response r = session.Post();
```

## Thread Safety

Do not use one pool, or copies of it, for concurrent requests on different threads. libcurl does not support concurrent cross-thread connection sharing through `CURL_LOCK_DATA_CONNECT`, even with share locking callbacks. See libcurl's [connection-sharing restrictions](https://curl.se/libcurl/c/CURLSHOPT_SHARE.html#CURLLOCKDATACONNECT) and [thread-safety documentation](https://curl.se/libcurl/c/threadsafe.html).

Use a separately constructed pool per worker thread. Copying a `ConnectionPool` shares its underlying connection state; it does not create an independent pool. In particular, do not pass the same pool to multiple concurrent `GetAsync` calls. Reuse each pool for sequential requests to the same host.
