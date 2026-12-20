---
title: "Transfer callbacks"
sidebar_position: 3
---

CPR supports read, header, write, progress, and debug callbacks. See [Server-Sent Events](sse.md) for the event-stream callback.

## ReadCallback

This callback function will be called every time `libcurl` is ready for data to be sent to the server, and provides for streaming uploads.

The callback signature looks like this.

```cpp
  bool readCallback(char* buffer, size_t & length, intptr_t userdata);
```

Provide the callback with the ReadCallback options object.  Only one read callback may be set.
On entry, `length` is the buffer capacity. Fill the buffer and set `length` to the number of bytes written. Return `true` with `length` set to zero at end of input. Return `false` to cancel the transfer. Construct `ReadCallback` with a byte count if you know the input size.

For callbacks that supply individual parts of a multipart upload, see [Streaming Multipart Uploads](uploads.md#streaming-multipart-uploads).

## HeaderCallback

This callback function gets called by `libcurl` once for each non-data line received from the server.
This includes empty lines and the `HTTP` status line.  `\r\n` endings are preserved.

The callback signature looks like this.

```cpp
  bool headerCallback(std::string_view data, intptr_t userdata);
```

Provide the callback with the HeaderCallback options object.  Only one header callback may be set.
When a header callback is set, the Response object's `header` member will not be filled.
Return `true` on success, or `false` to **cancel** the transfer.

## WriteCallback

This callback function gets called by `libcurl` as soon as there is data received that needs to be saved, and provides for streaming downloads.
You could buffer data in your own way, or write every chunk immediately out to some other stream or file.

The callback signature looks like this.

```cpp
  bool writeCallback(std::string_view data, intptr_t userdata);
```

Provide the callback with the WriteCallback options object.  Only one write callback may be set.
When a write callback is set, the Response object's `text` member will not be filled.
Return `true` on success, or `false` to **cancel** the transfer.

## ProgressCallback

While data is being transferred it will be called very frequently, and during slow periods like when nothing is being transferred it can slow down to about one call per second. The callback gets told how much data `libcurl` will transfer and has transferred, in number of bytes.

The callback signature looks like this.

```cpp
  bool progressCallback(cpr::cpr_pf_arg_t downloadTotal, cpr::cpr_pf_arg_t downloadNow,
                        cpr::cpr_pf_arg_t uploadTotal, cpr::cpr_pf_arg_t uploadNow, intptr_t userdata);
```

The values are in bytes.  Return `true` to continue the transfer, and `false` to **cancel** it.

Here is an example of using the callback.

```cpp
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

## DebugCallback

This is called by `libcurl` for verbose debugging information, including all data transferred.

The callback signature looks like this.

```cpp
  void debugCallback(cpr::DebugCallback::InfoType type, std::string_view data, intptr_t userdata);
```

`InfoType` distinguishes debug text (`TEXT`), incoming and outgoing headers (`HEADER_IN`, `HEADER_OUT`), body data (`DATA_IN`, `DATA_OUT`), and TLS data (`SSL_DATA_IN`, `SSL_DATA_OUT`). Copy the data if you need it after the callback returns. `cpr::Verbose{true}` enables libcurl's verbose output without a custom callback.
