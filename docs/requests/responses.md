---
title: "Response objects"
sidebar_position: 4
---

`cpr::Response` holds the results of a request. Its data fields are public and mutable.

A `Response` has these fields and methods:

```cpp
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

Check `error` for transfer failures before interpreting the HTTP status code. An HTTP error such as 404 can arrive in a successful transfer.

```cpp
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

Starting with cpr 1.16.0, use `cpr::to_string(r.error.code)` to log the symbolic error code alongside its message.

The `Header` is a map with case-insensitive keys, as required by [RFC 9110, section 5.1](https://www.rfc-editor.org/rfc/rfc9110.html#section-5.1).

```cpp
cpr::Response r = cpr::Get(cpr::Url{"http://www.httpbin.org/get"});
std::cout << r.header["content-type"] << std::endl;
std::cout << r.header["Content-Type"] << std::endl;
std::cout << r.header["CoNtEnT-tYpE"] << std::endl;
```

All of these should print the same value, `"application/json"`.

On the other hand, Cookies are accessed through a vector-like interface, and you could access and check kinds of fields of a cookie:

```cpp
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
