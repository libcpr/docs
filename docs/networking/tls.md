---
title: "HTTPS and TLS"
sidebar_position: 3
---

CPR verifies SSL certificates for HTTPS requests, just like a web browser. By default, SSL verification is enabled.

```cpp
cpr::Response r = cpr::Get(cpr::Url{"https://www.httpbin.org/get"});
```

The underlying implementation automatically switches to SSL/TLS if `libcurl` provides the appropriate support.

You can also further customize the behavior of the SSL/TLS protocol by passing more configuration items to the request.

## SSL Context Callback

Pass `cpr::ssl::SslCtxCallback` to `cpr::Ssl()` to customize the TLS context after libcurl applies its TLS options and before the handshake. The active libcurl TLS backend must support the callback. Consult libcurl for [backend support and callback behavior](https://curl.se/libcurl/c/CURLOPT_SSL_CTX_FUNCTION.html).

The callback receives the session's `std::shared_ptr<cpr::CurlHolder>`, a backend-specific TLS context pointer, and the optional `intptr_t` value supplied when constructing the callback. The context pointer is valid only during the call. A transfer can invoke the callback more than once, for example when it follows a redirect to another HTTPS server.

Return `CURLE_OK` to continue or a libcurl error to abort the transfer. CPR maps the error to `response.error.code`. If the callback throws, CPR reports `cpr::ErrorCode::ABORTED_BY_CALLBACK`.

```cpp
#include <cstdint>
#include <memory>

#include <cpr/cpr.h>
#include <curl/curl.h>

int main() {
    const cpr::ssl::SslCtxCallback callback{
        [](const std::shared_ptr<cpr::CurlHolder>&, void*, std::intptr_t) {
            return CURLE_OK;
        }};

    const cpr::Response response =
        cpr::Get(cpr::Url{"https://example.com"}, cpr::Ssl(callback));
    return response.error ? 1 : 0;
}
```

With the callback configured, CPR asks libcurl for a fresh initial connection and to close connections after use. CPR also disables TLS session caching and, with libcurl 7.87.0 or newer, CA store caching. A redirect can still use a cached connection, and multiplexed requests can share a connection before it closes. If a transfer must run the callback, use a standalone session without connection pooling, multiplexing, or redirects.

On a reused `cpr::Session`, calling `SetSslOptions()` with options that omit the callback clears it.

Configuring an unsupported backend throws `std::runtime_error`. Combining the callback with `cpr::ssl::CaBuffer` throws `std::logic_error` because both use the same libcurl hook.

## SSL/TLS Version

CPR uses libcurl's default TLS version range unless you specify a version. Since libcurl 8.16.0, that range starts at TLS 1.2 unless the TLS backend requires a newer version. See [libcurl's TLS version documentation](https://curl.se/libcurl/c/CURLOPT_SSLVERSION.html).

Use `cpr::ssl::TLSv1_2` or `cpr::ssl::TLSv1_3` to set an explicit minimum. The `MaxTLSv1_*` options set the maximum when required by your application. TLS version availability depends on the libcurl build and its TLS backend.

```cpp
cpr::SslOptions ssl_options = cpr::Ssl(cpr::ssl::TLSv1_2{});
cpr::Response response = cpr::Get(cpr::Url{"https://httpbin.org/get"}, ssl_options);
```

## ALPN and NPN

`cpr::ssl::ALPN` controls application protocol negotiation during the TLS handshake. It is enabled by default and lets peers negotiate HTTP/2 when supported. `cpr::ssl::NPN` is a legacy option available only when building with libcurl older than 7.86.0. See libcurl's [ALPN](https://curl.se/libcurl/c/CURLOPT_SSL_ENABLE_ALPN.html) and [NPN](https://curl.se/libcurl/c/CURLOPT_SSL_ENABLE_NPN.html) options.

## Verify SSL/TLS Certificate and Status

`cpr::ssl::VerifyHost` and `cpr::ssl::VerifyPeer` are enabled by default. They check the server name and the trust chain for the peer certificate. For a self-signed certificate or private CA, add the appropriate trust material with the [CA options](#certificate-authority-ca-bundle).

`cpr::ssl::VerifyStatus` is disabled by default. With a supported TLS backend, `cpr::ssl::VerifyStatus{true}` requires a valid stapled OCSP response. See [libcurl's certificate status option](https://curl.se/libcurl/c/CURLOPT_SSL_VERIFYSTATUS.html).

## Pinned Public Key

When negotiating a TLS or SSL connection, the server sends a certificate indicating its identity.
A public key is extracted from this certificate and if it does not exactly match the public key provided to this option,
`libcurl` (and therefore `CPR`) will abort the connection before sending or receiving any data.

You can specify the public key using the `PinnedPublicKey` option.
The string can be the file name of your pinned public key. The file format expected is "PEM" or "DER".
The string can also be any number of base64 encoded sha256 hashes preceded by "sha256//" and separated by ";"

```cpp
cpr::SslOptions sslOpts = cpr::Ssl(cpr::ssl::PinnedPublicKey{"pubkey.pem"});
/* OR
cpr::SslOptions sslOpts = cpr::Ssl(cpr::ssl::PinnedPublicKey{"sha256//J0dKy1gw45muM4o/vm/tskFQ2BWudtp9XLxaW7OtowQ="});
*/
cpr::Response r = cpr::Get(cpr::Url{"https://www.httpbin.org/get"}, sslOpts);
```

If you do not have the server's public key file you can extract it from the server's certificate:

``` bash
# retrieve the server's certificate if you don't already have it
#
# be sure to examine the certificate to see if it is what you expected
#
# Windows-specific:
# - Use NUL instead of /dev/null.
# - OpenSSL may wait for input instead of disconnecting. Hit enter.
# - If you don't have sed, then just copy the certificate into a file:
#   Lines from -----BEGIN CERTIFICATE----- to -----END CERTIFICATE-----.
#
openssl s_client -servername www.httpbin.org -connect www.httpbin.org:443 < /dev/null | sed -n "/-----BEGIN/,/-----END/p" > www.httpbin.org.pem

# extract public key in pem format from certificate
openssl x509 -in www.httpbin.org.pem -pubkey -noout > www.httpbin.org.pubkey.pem

# convert public key from pem to der
openssl asn1parse -noout -inform pem -in www.httpbin.org.pubkey.pem -out www.httpbin.org.pubkey.der

# sha256 hash and base64 encode der to string for use
openssl dgst -sha256 -binary www.httpbin.org.pubkey.der | openssl base64
```

## SSL Client Certificate

Some HTTPS services require client certificates to be given at the time of connection for authentication and authorization.

Use `cpr::ssl::CertFile` and `cpr::ssl::KeyFile` to specify the certificate and key paths. With libcurl 7.71.0 or newer and a compatible TLS backend, use `CertBlob` and `KeyBlob` to pass certificate and key contents from memory.

To use a key file, pass its path.

```cpp
cpr::SslOptions sslOpts = cpr::Ssl(cpr::ssl::CertFile{"cert.pem"}, cpr::ssl::KeyFile{"key.pem"});
cpr::Response r = cpr::Get(cpr::Url{"https://www.httpbin.org/get"}, sslOpts);
```
To use a key from memory, pass the PEM string to `KeyBlob`.

```cpp
// pem_key contains the client's private key in PEM format.
cpr::SslOptions sslOpts = cpr::Ssl(cpr::ssl::CertFile{"cert.pem"},
                                  cpr::ssl::KeyBlob{std::move(pem_key)});
cpr::Response r = cpr::Get(cpr::Url{"https://www.httpbin.org/get"}, sslOpts);
```

The default certificate and private key files are in PEM format, and DER format files can also be imported via `DerCert` and `DerKey` if desired.

## Certificate Authority (CA) Bundle

The default trust store depends on libcurl's build settings and TLS backend. It can be a CA bundle, a certificate directory, or the operating system's certificate store. See [libcurl's CA bundle documentation](https://curl.se/libcurl/c/CURLOPT_CAINFO.html).

If you need to verify a self-signed certificate, you can use the `CaInfo` to specify the CA certificate bundle file, or `CaPath` to specify the directory where multiple CA certificate files are located. If `libcurl` is built against OpenSSL, the certificate directory must be prepared using the openssl `c_rehash` utility.

Use `cpr::ssl::CaInfoBlob` with libcurl 7.77.0 or newer and a compatible TLS backend to pass a PEM bundle from memory. libcurl copies the bundle during request setup. See [the supported backends](https://curl.se/libcurl/c/CURLOPT_CAINFO_BLOB.html).

```cpp
// pem_bundle contains the certificate authorities you trust for this service.
cpr::SslOptions ssl_options = cpr::Ssl(cpr::ssl::CaInfoBlob{std::move(pem_bundle)});
cpr::Response response = cpr::Get(cpr::Url{"https://example.com"}, ssl_options);
```

For OpenSSL builds, `cpr::ssl::CaBuffer` also accepts a PEM bundle. The session stores its own copy of the bundle.

## Retrieving Certificate Information

After a successful HTTPS request with a [TLS backend that provides certificate information](https://curl.se/libcurl/c/CURLOPT_CERTINFO.html), call `Response::GetCertInfos()` to retrieve a `std::vector<cpr::CertInfo>`. Each certificate has several text entries. The accessor reads the underlying handle, so collect the information before reusing the session for another request.

```cpp
cpr::Response response = cpr::Get(cpr::Url{"https://github.com"});
if (!response.error) {
    for (const cpr::CertInfo& cert_info : response.GetCertInfos()) {
        for (const std::string& entry : cert_info) {
            std::cout << entry << '\n';
        }
    }
}
```

The output could look like:
```
[...]
Subject:C = US, ST = California, L = San Francisco, O = "GitHub, Inc.", CN = github.com
Issuer:C = US, O = DigiCert Inc, CN = DigiCert TLS Hybrid ECC SHA384 2020 CA1
Version:2
Serial Number:05189a54ebe8c7e903e0ab0d925545de
Signature Algorithm:ecdsa-with-SHA384
Public Key Algorithm:id-ecPublicKey
X509v3 Authority Key Identifier:keyid:0A:BC:08:29:17:8C:A5:39:6D:7A:0E:CE:33:C7:2E:B3:ED:FB:C3:7A
[...]
```
