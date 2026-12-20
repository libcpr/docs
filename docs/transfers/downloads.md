---
title: "Downloads"
sidebar_position: 2
---

## Download File

CPR specifically provides an interface for downloading files.

### Download To File

```cpp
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

### Download With Callback

Use a write callback to consume the body incrementally or accumulate it in your own buffer. CPR sends each received chunk to the callback. With `Download`, the response's `text` field is empty.

```cpp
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

For an in-memory download with standard buffering, `cpr::Get()` puts the body in `response.text`. If you want to reserve capacity in your own buffer, `Session::GetDownloadFileLength()` sends a separate HEAD request to the configured URL and returns the reported length or `-1` when unavailable. Treat the length as a hint. The subsequent response can have a different size.

### Asynchronous Downloads

The free `cpr::DownloadAsync(path, ...)` opens the output path on a separate task and returns a `cpr::AsyncResponse`. It opens the file in text mode. Use the session overload with a stream opened in binary mode for byte-for-byte output on platforms that translate line endings.

```cpp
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

`Session::DownloadAsync()` also accepts a `cpr::WriteCallback`. Keep the output stream or any objects borrowed by the callback alive until the operation completes.

## Large Responses

In case you expect a large string as a response, you should reserve space for it beforehand to prevent it from being moved and resized too often.
For example, we expect the server to return roughly 4 million characters in this response with a chunk size of 256 characters. Without reserving space for 4 million characters beforehand, the string have to be moved roughly five times in case it grows exponentially.
In reality, this usually happens less, since we usually receive larger chunks from the server.

So to get around this one could do the following:
```cpp
cpr::Response r = cpr::Get(cpr::Url{"http://xxx/file"},
                  cpr::ReserveSize{1024 * 1024 * 4});   // Reserve space for at least 4 million characters
```
