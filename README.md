# react-native-nitro-dns 🚀

**react-native-nitro-dns** is a high-performance DNS module for React Native, powered by [Nitro Modules](https://nitro.margelo.com/) and a robust **Rust core**. It provides a Node.js-compatible `dns` API while extending modern privacy protocols (DoH, DoT, DoQ) and global network interception for mobile apps.

[![license](https://img.shields.io/badge/license-ISC-blue.svg)](https://github.com/iwater/rn-http-server/blob/main/LICENSE)
[![platform](https://img.shields.io/badge/platform-ios%20%7C%20android-lightgrey.svg)]()
[![compatibility](https://img.shields.io/badge/Node.js-dns%20API-green.svg)]()
[中文文档](./README_zh.md)

---

## ✨ Features

- 🚀 **Extreme Performance**: Core logic implemented in Rust with zero-copy JSI/C++ calls via Nitro Modules, bypassing the bridge.
- 📦 **Node.js Compatible**: Supports `lookup`, `resolve*`, `reverse`, `lookupService`, and `dns.promises` APIs.
- 🛡️ **Modern Privacy**:
  - **DoH** (DNS over HTTPS) - Custom paths supported.
  - **DoT** (DNS over TLS).
  - **DoQ** (DNS over QUIC).
- 🔌 **Global Interception**: Intercept all native network requests (`fetch`, `XMLHttpRequest`, etc.) and apply custom resolution rules.
- 🌐 **Cross-Platform Consistency**: Unified logic for Android (OkHttp Hook) and iOS (NSURLProtocol).
- 🧩 **Advanced Config**: SNI override (Bootstrap IP), timeout management, retry logic, and IPv4/IPv6 prioritization.
- ⚡ **Enhanced Caching**: High-performance native cache with **Stale-While-Revalidate (SWR)** and **Stale-If-Error (SIE)** support.

---

## 📥 Installation

```bash
# Using npm
npm install react-native-nitro-dns

# Using yarn
yarn add react-native-nitro-dns
```

### iOS Setup

iOS implementation is based on `NSURLProtocol`. It is automatically linked by Nitro, usually requiring no manual `AppDelegate` changes.

### Android Setup

To enable global OkHttp interception on Android, inject the Nitro factory in your `MainApplication.kt` (or `MainApplication.java`):

```kotlin
// MainApplication.kt (React Native 0.73+)
import com.nitrodns.NitroOkHttpClientFactory
import com.facebook.react.modules.network.OkHttpClientProvider

override fun onCreate() {
    super.onCreate()
    // Inject Nitro DNS factory for global fetch/XHR interception
    OkHttpClientProvider.setOkHttpClientFactory(NitroOkHttpClientFactory())
}
```

---

## 🚀 Quick Start

### 1. Domain Resolution (Node.js Style)

```typescript
import dns from 'react-native-nitro-dns';

// Using Promise APIs
const { address, family } = await dns.promises.lookup('google.com');

// Get all IP addresses via resolve4
const addresses = await dns.promises.resolve4('example.com');
```

### 2. DNS Server Configuration

```typescript
// Configure DoH with custom path
dns.setServers(['https://dns.alidns.com/dns-query']);

// Configure DoT
dns.setServers(['tls://dns.google']);

// Hybrid configuration (Load balancing or failover)
dns.setServers(['quic://dns.nextdns.io', '8.8.8.8']);

// Plain DNS over TCP / UDP is also supported
dns.setServers(['tcp://8.8.8.8', 'udp://1.1.1.1']);
```

### 3. Global Native Interception

Once enabled, all network requests (e.g., `fetch('https://...')`) will use Nitro DNS for resolution instead of system cache.

```typescript
// Enable interception
dns.setNativeInterceptionEnabled(true);

// This fetch call is now controlled by Nitro DNS (supporting DoH/DoT/etc.)
const res = await fetch('https://my-secure-api.com');
```

### 4. High-Performance Caching

Optimize resolution speed and reliability with advanced caching policies.

```typescript
import dns, { CachePolicy } from 'react-native-nitro-dns';

// Set global cache size
dns.setCacheSize(1000);

// Set global cache policy to Stale-While-Revalidate (SWR)
// Returns cached/stale data during the stale grace window; a fresh lookup
// happens after the grace window expires (no background refresh is scheduled).
dns.setCachePolicy(CachePolicy.StaleWhileRevalidate, 86400); // 1 day grace
```

---

## 📖 API Reference

### `dns.promises` API

| Method | Description | Return Value | Advanced |
| :--- | :--- | :--- | :--- |
| `lookup` | Resolves a hostname | `{address, family}` / `LookupAddress[]` | Supports `all`, `verbatim`, `family`, `order` via `options`; `hints` is accepted for Node compatibility but currently ignored |
| `lookupService` | Reverse lookup for IP/Port | `{hostname, service}` | - |
| `resolve` | Generic resolver | Record type depends on `rrtype` | Defaults to `A` |
| `resolve4` | Resolves IPv4 addresses | `string[]` | Set `{ttl: true}` for `[{address, ttl}]` |
| `resolve6` | Resolves IPv6 addresses | `string[]` | Set `{ttl: true}` for `[{address, ttl}]` |
| `resolveAny` | Resolves any record type | `AnyRecord[]` | - |
| `resolveCaa` | Resolves CA authorization records | `CaaRecord[]` | - |
| `resolveCname` | Resolves canonical name records | `string[]` | - |
| `resolveMx` | Resolves Mail Exchange records | `{exchange, priority}[]` | - |
| `resolveNaptr` | Resolves name authority pointer records | `NaptrRecord[]` | - |
| `resolveNs` | Resolves name server records | `string[]` | - |
| `resolvePtr` | Resolves pointer records | `string[]` | - |
| `resolveSoa` | Resolves start of authority records | `SoaRecord` | - |
| `resolveSrv` | Resolves service records | `SrvRecord[]` | - |
| `resolveTxt` | Resolves Text records | `string[][]` | - |
| `resolveTlsa` | Resolves DANE fingerprints | `TlsaRecord[]` | - |
| `reverse` | Reverse DNS lookup | `string[]` | - |
| `getServers` | Gets global DNS servers | `string[]` | - |
| `setServers` | Sets global DNS servers | `void` | Supports DoH/DoT/DoQ/TCP/UDP, split-DNS, `system`, and `#hostname` SNI |
| `getDefaultResultOrder` | Gets the default `lookup` order | `ResultOrder` | - |
| `setDefaultResultOrder` | Sets the default `lookup` order | `void` | `'verbatim' \| 'ipv4first' \| 'ipv6first'` |
| `clearCache` | Clears all DNS caches | `Promise<void>` | - |
| `setCacheSize` | Sets global cache size | `Promise<void>` | Default is 32 |
| `setCachePolicy`| Sets global cache strategy | `Promise<void>` | Supports SWR/SIE policies |
| `Resolver` | Promise-based resolver class | `ResolverPromises` | `new dns.promises.Resolver(options)` |

The default export also exposes the callback-style APIs (`lookup`, `lookupService`, `resolve*`, `reverse`, `getServers`, `setServers`, `setDefaultResultOrder`, `getDefaultResultOrder`) and the custom helpers `setNativeInterceptionEnabled`, `setVerbose`, `clearCache`, `setCacheSize`, and `setCachePolicy`.

### Constants

The module exports the following Node.js compatibility constants for `lookup`:
- `ADDRCONFIG`
- `V4MAPPED`
- `ALL`

> `hints` is accepted in `LookupOptions` for API compatibility, but the current native `lookup` implementation only applies `family` and the `order`/`verbatim` sorting options.

---

### Domain Routing (dnsmasq Style)

Route specific domains to specific servers while using defaults for others.

**Format: `/domain/server_url`**

```typescript
dns.setServers([
  '/google.com/8.8.8.8',      // Use 8.8.8.8 for google.com and its subdomains
  '/corp.local/10.0.0.1',     // Use internal DNS for local corp domains
  '1.1.1.1'                   // Default server for everyone else
]);
```

### System DNS Fallback (`system`)

Use the `system` keyword to refer to the device's original DNS configuration. This is useful for VPN/Intranet routing.

```typescript
dns.setServers([
  '/my-company.com/system',      // Use system resolver for company intranet
  'https://dns.google/dns-query' // Use Google DoH for everything else
]);
```

---

## 🛠️ Advanced Usage

### Independent Resolver Instances

If you need isolated DNS configurations (e.g., for different environments):

```typescript
const customResolver = new dns.promises.Resolver({
  servers: ['1.1.1.1'],
  timeout: 3000,   // ms
  tries: 2,        // retry attempts
  cacheSize: 500   // instance-specific cache capacity
});
const ips = await customResolver.resolve4('github.com');
```

For callback-style usage, use `new dns.Resolver(options)` and pass a callback to `resolve4()`. Supplying `servers` in the constructor is the most reliable way to configure an isolated resolver; `setServers()` on an existing promise resolver rebuilds the native resolver, and the current `resolve4()`/`resolve6()` promise methods may continue using the previous native handle.

### Bootstrap IP / SNI Override

To prevent DNS hijacking of the DoH/DoT server itself, specify a hardcoded IP and SNI:

**Format: `protocol://IP/path#OriginalHostname`**

```typescript
// Force connect to 8.8.8.8 for DoH, using dns.google for SNI validation
dns.setServers(['https://8.8.8.8/dns-query#dns.google']);

// Force connect to 223.5.5.5 for DoT, using dns.alidns.com for SNI
dns.setServers(['tls://223.5.5.5#dns.alidns.com']);
```

### Caching Policies

The `CachePolicy` enum defines how the internal resolver cache and the secondary stale cache behave:

| Policy | Description |
| :--- | :--- |
| `FollowDnsTtl` (0) | Default. Uses the underlying resolver cache, which follows the TTL returned by DNS servers. |
| `Bypass` (1) | Disables all caching; every request hits the network. |
| `StaleWhileRevalidate` (2) | Returns cached data during the fresh window and stale data during the stale grace window. When the grace window expires, the next request performs a fresh lookup. The current implementation does not schedule a background refresh. |
| `StaleIfError` (3) | Returns stale data if the DNS server is unreachable or returns an error, as long as the entry is still within the stale grace window. |

> The SWR/SIE secondary cache uses a fixed 60-second fresh window before the configured stale grace period; the underlying resolver cache still follows DNS TTLs for normal queries.

---

## ⚠️ Compatibility Notes

- `dns.lookup()` accepts `hints` for Node.js API compatibility, but the native lookup only applies `family` (plus `order`/`verbatim` sorting).
- `Resolver.cancel()` is currently a no-op; outstanding callbacks are not cancelled with `ECANCELLED`.
- `Resolver` accepts `maxTimeout` for Node.js API compatibility, but the underlying resolver does not apply it.
- `Resolver.setLocalAddress()` currently requires an explicit IPv4 address; the IPv6 address is optional.
- DNS errors are normalized to Node.js-style codes such as `ENOTFOUND`, `ENODATA`, `ETIMEOUT`, and `ECONNREFUSED`.
- Trailing dots are stripped from returned domain-name records (`CNAME`, `MX`, `NS`, `PTR`, `SOA`, `SRV`, `NAPTR`, etc.).
- `lookup()` returns IPv4/IPv6 literals directly without a native DNS query.
- `setVerbose(true)` enables native tracing once; calling `setVerbose(false)` afterwards does not remove the installed tracing subscriber.

---

## 🔌 Architecture

```mermaid
graph LR
    JS[JavaScript App] -- JSI --> Nitro[Nitro Modules C++]
    Nitro -- FFI --> Rust[Rust Core]
    Rust -- System --> OS[iOS/Android Network Stack]
```

### Interception Logic
- **iOS (`NSURLProtocol`)**: Intercepts all `NSURLSession` tasks. Handles HTTPS SNI validation by extracting certificates and verifying against the original hostname even when connecting via raw IP. Includes smart 3xx redirect handling.
- **Android (`OkHttp Hook`)**: Injects a custom `Dns` proxy into the `OkHttpClient`. This provides non-invasive support for most networking libraries (including React Native's core Networking).

---

## 📄 License

ISC
