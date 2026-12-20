---
title: "Uploads"
sidebar_position: 1
---

## Large Requests

Use `cpr::BodyView` to send bytes you already own without copying them into CPR or libcurl. Keep the underlying storage alive and unmodified until every request using it completes, including async requests.

```cpp
const std::string body = "data to upload";
const cpr::BodyView view{std::string_view{body}};
cpr::Response first = cpr::Post(cpr::Url{"https://httpbin.org/post"}, view);
cpr::Response second = cpr::Post(cpr::Url{"https://httpbin.org/post"}, view);
```

## Streaming Multipart Uploads

Use `cpr::MultipartStream` to supply an individual multipart part through a read callback. This lets you upload large files or generated data incrementally without loading the entire body into memory. Streamed parts can be mixed with ordinary fields, `cpr::File` parts, and `cpr::Buffer` parts in the same `cpr::Multipart`.

CPR generates the multipart boundaries and the request's `Content-Type` header. You can supply a filename and a content type for each streamed part. Omit the filename to send a streamed form field.

### Streaming a File

The following example uses the standard filesystem backend. It opens the file with its native path and captures a shared pointer to the stream. This also supports Unicode paths on Windows.

```cpp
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
