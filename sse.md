---
layout: default
title: cpr - Server-Sent Events (SSE)
---

# Server-Sent Events (SSE) Support

CPR supports Server-Sent Events (SSE), which allows servers to push real-time updates to clients over HTTP. SSE is a standard for unidirectional server-to-client communication over HTTP, commonly used for notifications, live updates, and streaming data.

## Basic Usage

{% raw %}
```c++
#include <cpr/cpr.h>
#include <iostream>

int main() {
    cpr::Session session;
    session.SetUrl(cpr::Url{"https://example.com/events"});
    session.SetHeader(cpr::Header{{"Accept", "text/event-stream"}});

    // Set up SSE callback
    session.SetServerSentEventCallback(
        cpr::ServerSentEventCallback{
            [](cpr::ServerSentEvent&& event, intptr_t /*userdata*/) {
                std::cout << "Event Type: " << event.event << std::endl;
                std::cout << "Data: " << event.data << std::endl;

                if (event.id.has_value()) {
                    std::cout << "ID: " << event.id.value() << std::endl;
                }

                if (event.retry.has_value()) {
                    std::cout << "Retry: " << event.retry.value() << " ms" << std::endl;
                }

                // Return true to continue receiving events, false to stop
                return true;
            }
        }
    );

    cpr::Response response = session.Get();

    std::cout << "Status: " << response.status_code << std::endl;

    return 0;
}
```
{% endraw %}

## ServerSentEvent Structure

Each SSE event contains the following fields:

{% raw %}
```c++
struct ServerSentEvent {
    std::optional<std::string> id;    // Event ID for tracking/resumption
    std::string event{"message"};     // Event type
    std::string data;                 // Event data
    std::optional<size_t> retry;      // Reconnection time in milliseconds
};
```
{% endraw %}

## Using with User Data

You can pass custom user data to the SSE callback:

{% raw %}
```c++
#include <cpr/cpr.h>
#include <iostream>
#include <vector>

int main() {
    std::vector<std::string> received_events;

    cpr::Session session;
    session.SetUrl(cpr::Url{"https://example.com/events"});

    // Pass a pointer to user data
    session.SetServerSentEventCallback(
        cpr::ServerSentEventCallback{
            [](cpr::ServerSentEvent&& event, intptr_t userdata) {
                std::vector<std::string>* events = reinterpret_cast<std::vector<std::string>*>(userdata);
                events->push_back(event.data);
                return true;
            },
            reinterpret_cast<intptr_t>(&received_events)
        }
    );

    session.Get();

    std::cout << "Received " << received_events.size() << " events" << std::endl;

    return 0;
}
```
{% endraw %}

## Conditional Event Processing

Return `false` from the callback to abort the transfer. CPR reports the abort as `cpr::ErrorCode::WRITE_ERROR`.

{% raw %}
```c++
#include <cpr/cpr.h>
#include <iostream>

int main() {
    int event_count = 0;

    cpr::Session session;
    session.SetUrl(cpr::Url{"https://example.com/events"});

    session.SetServerSentEventCallback(
        cpr::ServerSentEventCallback{
            [](cpr::ServerSentEvent&& event, intptr_t userdata) {
                int* count = reinterpret_cast<int*>(userdata);
                (*count)++;

                std::cout << "Event #" << *count << ": " << event.data << std::endl;

                // Stop after receiving 10 events
                return *count < 10;
            },
            reinterpret_cast<intptr_t>(&event_count)
        }
    );

    cpr::Response response = session.Get();
    const bool stopped_after_ten = event_count == 10 &&
                                   response.error.code == cpr::ErrorCode::WRITE_ERROR;
    if (response.error && !stopped_after_ten) {
        std::cerr << response.error.message << '\n';
        return 1;
    }

    std::cout << "Processed " << event_count << " events\n";

    return 0;
}
```
{% endraw %}

## Using SetOption

Use `Session::SetOption()` to register the callback on a session, or pass a `cpr::ServerSentEventCallback` to a free request function such as `cpr::Get()`.

{% raw %}
```c++
#include <cpr/cpr.h>
#include <iostream>

int main() {
    cpr::Session session;

    session.SetOption(cpr::Url{"https://example.com/events"});
    session.SetOption(
        cpr::ServerSentEventCallback{
            [](cpr::ServerSentEvent&& event, intptr_t /*userdata*/) {
                std::cout << event.data << std::endl;
                return true;
            }
        }
    );

    session.Get();

    return 0;
}
```
{% endraw %}

## Event Types

SSE events can have different types. By default, events have type `"message"`, but servers can specify custom event types:

{% raw %}
```c++
session.SetServerSentEventCallback(
    cpr::ServerSentEventCallback{
        [](cpr::ServerSentEvent&& event, intptr_t /*userdata*/) {
            if (event.event == "update") {
                std::cout << "Update: " << event.data << std::endl;
            } else if (event.event == "notification") {
                std::cout << "Notification: " << event.data << std::endl;
            } else {
                std::cout << "Message: " << event.data << std::endl;
            }
            return true;
        }
    }
);
```
{% endraw %}

## Event IDs and Retry

An `id` field identifies a position in the stream according to the server's rules. A `retry` field suggests a reconnection delay in milliseconds. CPR exposes these values on the event containing them. Your application tracks the last ID, decides whether and when to reconnect, and sets `Last-Event-ID` if the server supports resuming.

Install a fresh callback for each connection so that buffered bytes from an interrupted event are discarded. This example reconnects once when it has a nonempty ID.

{% raw %}
```c++
std::string last_event_id;
cpr::Session session;
session.SetUrl(cpr::Url{"https://example.com/events"});
session.SetHeader(cpr::Header{{"Accept", "text/event-stream"}});

const cpr::ServerSentEventCallback callback{
    [&last_event_id](cpr::ServerSentEvent&& event, intptr_t) {
        if (event.id) {
            last_event_id = *event.id;
        }
        std::cout << "Data: " << event.data << '\n';
        return true;
    }};

session.SetServerSentEventCallback(callback);
cpr::Response response = session.Get();
if (!last_event_id.empty()) {
    session.UpdateHeader(cpr::Header{{"Last-Event-ID", last_event_id}});
    session.SetServerSentEventCallback(callback); // Copies the callback with an empty parser.
    response = session.Get();
}
```
{% endraw %}

## SSE Format

An SSE stream contains fields followed by a blank line. The [HTML standard](https://html.spec.whatwg.org/multipage/server-sent-events.html#parsing-an-event-stream) defines the wire format.

```
event: custom
id: 123
retry: 5000
data: First line of data
data: Second line of data

```

CPR accepts LF and CRLF line endings and ignores comment lines that begin with `:`. It joins data lines with newlines once the data buffer contains text and dispatches events with nonempty data. For example, a block containing only an empty `data:` field is dropped, and a leading empty data line is omitted.

The parser resets event fields at each blank line. In particular, ID and retry values on a metadata-only block are discarded, and those values are absent on subsequent events unless sent again. CPR accepts a leading nonnegative integer for `retry`. These details differ from the browser [EventSource parsing rules](https://html.spec.whatwg.org/multipage/server-sent-events.html#interpreting-an-event-stream).

## Important Notes

- Set one body callback per request. `ServerSentEventCallback` and `WriteCallback` use the same libcurl callback slot.
- CPR sends response body chunks to the SSE parser and leaves `Response::text` empty. The parser buffers partial lines across chunks. Use the callback with endpoints that return `text/event-stream`. CPR passes the body to the parser regardless of the response content type.

## Common Use Cases

### Real-time Notifications

{% raw %}
```c++
cpr::Session session;
session.SetUrl(cpr::Url{"https://api.example.com/notifications"});
session.SetServerSentEventCallback(
    cpr::ServerSentEventCallback{
        [](cpr::ServerSentEvent&& event, intptr_t /*userdata*/) {
            if (event.event == "notification") {
                std::cout << "New notification: " << event.data << std::endl;
            }
            return true;  // Keep listening
        }
    }
);
session.Get();
```
{% endraw %}

### Live Data Streams

{% raw %}
```c++
cpr::Session session;
session.SetUrl(cpr::Url{"https://api.example.com/stock-prices"});
session.SetServerSentEventCallback(
    cpr::ServerSentEventCallback{
        [](cpr::ServerSentEvent&& event, intptr_t /*userdata*/) {
            if (event.event == "price-update") {
                // Parse JSON data and update UI
                std::cout << "Price update: " << event.data << std::endl;
            }
            return true;
        }
    }
);
session.Get();
```
{% endraw %}

### Progress Updates

{% raw %}
```c++
cpr::Session session;
session.SetUrl(cpr::Url{"https://api.example.com/long-running-task/123"});
session.SetServerSentEventCallback(
    cpr::ServerSentEventCallback{
        [](cpr::ServerSentEvent&& event, intptr_t /*userdata*/) {
            if (event.event == "progress") {
                std::cout << "Progress: " << event.data << std::endl;
            } else if (event.event == "complete") {
                std::cout << "Task completed!" << std::endl;
                return false;  // Stop listening
            }
            return true;
        }
    }
);
session.Get();
```
{% endraw %}
