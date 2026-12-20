---
title: "Interceptors"
sidebar_position: 6
---

Cpr offers the possibility to pass user-implemented interceptors to a session, which can then monitor, modify and repeat requests.

## Single Session

To intercept a `cpr::Session` request, derive from `cpr::Interceptor` and implement `cpr::Response intercept(cpr::Session& session)`. Call `proceed(session)` to continue the chain and get the response. Return a response directly to end the chain early.

Here is an example implementation for an interceptor that logs the request without changing it:

```cpp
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

To add one or more concrete interceptor implementations to a session, they can be passed to `Session::AddInterceptor(const std::shared_ptr<Interceptor>& pinterceptor)`:

```cpp
// Setup the session
cpr::Url url{"https://www.httpbin.org/get"};
cpr::Session session;
session.SetUrl(url);

// Add an interceptor to the session
session.AddInterceptor(std::make_shared<LoggingInterceptor>());
```

The chain starts with the first interceptor added to the session and proceeds in registration order.

```cpp
// Make a get request to the session we have previously added our LoggingInterceptor to
cpr::Response response = session.Get();

/*
* Output produced by the LoggingInterceptor:
*   Request url: https://www.httpbin.org/get
*   Response status code: 200
*/
```

It should be noted that interceptors can make changes to the session object that is later passed to the proceed function and can thus fundamentally change the request. Of course, the returned response object can also be modified.

In addition, interceptors can even change the http method of the request by passing the proceed method another parameter of the enum type `cpr::Interceptor::ProceedHttpMethod`. The parameter required for download requests is also simply passed to the proceed method. For example, we can implement an interceptor which changes the request method to `HEAD`:

```cpp
class ChangeRequestMethodToHeadInterceptor : public cpr::Interceptor {
  public:
    cpr::Response intercept(cpr::Session& session) override {
        // Change the request http method to HEAD
        return proceed(session, cpr::Interceptor::ProceedHttpMethod::HEAD_REQUEST);
    }
};
```

## Multiperform

To intercept a `cpr::MultiPerform` batch, derive from `cpr::InterceptorMulti` and implement `std::vector<cpr::Response> intercept(cpr::MultiPerform& multi)`. Call `proceed(multi)` to continue the batch and get its responses.

Here is an example implementation for an interceptor that logs the request without changing it:

```cpp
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
