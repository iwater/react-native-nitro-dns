# API Compatibility Audit

This document outlines the API coverage of `react-native-nitro-dns` compared to the standard Node.js `dns` module, and lists current implementation limitations.

## Summary

| Feature Category | Coverage | Notes |
| :--- | :--- | :--- |
| **Lookup** | ✅ Full (with caveats) | Supported: `family`, `all`, `verbatim`, `order`. `hints` is accepted but ignored. |
| **Resolution** | ✅ Full | All standard record types supported, including `TLSA`. |
| **Server Config** | ✅ Full | `getServers` / `setServers` (Global & Instance-based), plus split-DNS, `system`, SNI override, and DoH/DoT/DoQ/TCP/UDP URIs. |
| **Resolver Class** | ⚠️ Partial | Supports `timeout`, `tries`, `servers`, `cacheSize`, `setLocalAddress`. `maxTimeout` is ignored and `cancel()` is a no-op. |
| **Promises API** | ✅ Full (with caveats) | `dns.promises` mirrors the callback feature set plus cache helpers. See known limitations below. |
| **Utilities** | ✅ Full | `lookupService`, `reverse`, and `setDefaultResultOrder` / `getDefaultResultOrder` implemented. |

---

## Detailed Breakdown

### 1. Lookup
| Method | Status | Notes |
| :--- | :--- | :--- |
| `dns.lookup(hostname, [options], callback)` | ✅ Supported | **Applied options**: `family` (0, 4, 6), `all` (boolean), `verbatim` (boolean), `order` (`'ipv4first'`, `'ipv6first'`, `'verbatim'`). `hints` is accepted for compatibility but currently ignored. Returns `GetAddrInfoReqWrap`. |
| `dns.lookupService(address, port, callback)` | ✅ Supported | Validates `address` (IPv4/IPv6) and `port` synchronously. Returns `GetNameInfoReqWrap`. |
| `dns.setDefaultResultOrder(order)` | ✅ Supported | Sets the default sorting order for `dns.lookup`. |
| `dns.getDefaultResultOrder()` | ✅ Supported | Exported from both the default export and `dns.promises`. |

### 2. Resolution Functions
| Method | Status | Notes |
| :--- | :--- | :--- |
| `dns.resolve(hostname, [rrtype], callback)` | ✅ Supported | Default `rrtype` is `'A'`. Dispatches to specific methods; invalid `rrtype` throws `ERR_INVALID_ARG_VALUE`. Returns `QueryReqWrap`. |
| `dns.resolve4(hostname, [options], callback)` | ✅ Supported | Supports `{ ttl: true }` option. |
| `dns.resolve6(hostname, [options], callback)` | ✅ Supported | Supports `{ ttl: true }` option. |
| `dns.resolveAny(hostname, callback)` | ✅ Supported | Full record details returned (A, AAAA, MX, NS, SOA, TXT, etc). |
| `dns.resolveCaa(hostname, callback)` | ✅ Supported | |
| `dns.resolveCname(hostname, callback)` | ✅ Supported | |
| `dns.resolveMx(hostname, callback)` | ✅ Supported | Includes `priority` and `exchange`. |
| `dns.resolveNaptr(hostname, callback)` | ✅ Supported | |
| `dns.resolveNs(hostname, callback)` | ✅ Supported | |
| `dns.resolvePtr(hostname, callback)` | ✅ Supported | |
| `dns.resolveSoa(hostname, callback)` | ✅ Supported | |
| `dns.resolveSrv(hostname, callback)` | ✅ Supported | Includes `priority`, `weight`, `port`, `name`. |
| `dns.resolveTxt(hostname, callback)` | ✅ Supported | |
| `dns.resolveTlsa(hostname, callback)` | ✅ Supported | Supported in both callback and promise APIs. |
| `dns.reverse(ip, callback)` | ✅ Supported | Invalid IP throws `EINVAL` synchronously. |

### 3. Server Management
| Method | Status | Notes |
| :--- | :--- | :--- |
| `dns.getServers()` | ✅ Supported | |
| `dns.setServers(servers)` | ✅ Supported | Accepts `https://` (DoH, custom path), `tls://` (DoT), `quic://` (DoQ), `tcp://`, `udp://`, and legacy `http://`. Also supports split-DNS (`/domain/target`), `system`, IPv6 brackets/ports, and `#hostname` SNI overrides. Invalid entries throw `ERR_INVALID_IP_ADDRESS` / `ERR_INVALID_ARG_TYPE`. |
| `Resolver#getServers()` / `Resolver#setServers()` | ⚠️ Supported with caveats | `setServers()` on an instance is implemented by rebuilding the native resolver in JS because native per-resolver `setServers` is not implemented. |

> Server protocol notes:
> - `https://` uses DoH; a custom HTTP path is preserved.
> - `http://` is accepted by validation but currently mapped to the `Https` protocol with default port 80. Prefer `https://`.
> - `#hostname` applies SNI / TLS validation for `tls://`, `https://`, and `quic://`.
> - `system` refers to the device's original DNS configuration.

### 4. Resolver Class
| Class / Method | Status | Notes |
| :--- | :--- | :--- |
| `new dns.Resolver([options])` | ✅ Supported | Supports `servers`, `timeout`, `tries` (mapped to native `attempts`), and `cacheSize`. `maxTimeout` is accepted but not applied by the underlying resolver. |
| `resolver.cancel()` | ❌ Not implemented | Currently a no-op; outstanding callbacks are not cancelled and will not receive `ECANCELLED`. |
| `resolver.getServers()` | ✅ Supported | |
| `resolver.setServers(servers)` | ⚠️ Supported with caveats | Native per-instance `setServers` throws; the JS wrapper catches this and recreates the native resolver with the new server list. |
| `resolver.setLocalAddress(ipv4[, ipv6])` | ⚠️ Partial | Requires an explicit valid IPv4 address; IPv6 is optional. Node.js allows omitting IPv4 to use the default. |
| `resolver.clearCache()` | ✅ Custom extension | Clears the cache for this resolver instance only. |
| `resolver.resolve*()` | ✅ Supported | All `dns.resolve*` methods are available on `Resolver` instances. |
| `resolver.reverse()` | ✅ Supported | |

### 5. Promises API
The `dns.promises` API provides promise-based versions of the resolution, lookup, server, and cache methods.

| Method | Status | Notes |
| :--- | :--- | :--- |
| `dns.promises.lookup(hostname, [options])` | ✅ Supported | Validates options synchronously. `all: true` returns `LookupAddress[]`. |
| `dns.promises.lookupService(address, port)` | ✅ Supported | |
| `dns.promises.resolve(hostname, [rrtype])` | ✅ Supported | |
| `dns.promises.resolve4(hostname, [options])` | ✅ Supported | |
| `dns.promises.resolve6(hostname, [options])` | ✅ Supported | |
| `dns.promises.resolveAny(hostname)` | ✅ Supported | |
| `dns.promises.resolveCaa(hostname)` | ✅ Supported | |
| `dns.promises.resolveCname(hostname)` | ✅ Supported | |
| `dns.promises.resolveMx(hostname)` | ✅ Supported | |
| `dns.promises.resolveNaptr(hostname)` | ✅ Supported | |
| `dns.promises.resolveNs(hostname)` | ✅ Supported | |
| `dns.promises.resolvePtr(hostname)` | ✅ Supported | |
| `dns.promises.resolveSoa(hostname)` | ✅ Supported | |
| `dns.promises.resolveSrv(hostname)` | ✅ Supported | |
| `dns.promises.resolveTxt(hostname)` | ✅ Supported | |
| `dns.promises.resolveTlsa(hostname)` | ✅ Supported | |
| `dns.promises.reverse(ip)` | ✅ Supported | Rejects with `EINVAL` for invalid IP input. |
| `dns.promises.getServers()` | ✅ Supported | |
| `dns.promises.setServers(servers)` | ✅ Supported | |
| `dns.promises.getDefaultResultOrder()` | ✅ Supported | |
| `dns.promises.setDefaultResultOrder(order)` | ✅ Supported | |
| `dns.promises.clearCache()` | ✅ Custom extension | Returns `Promise<void>`. |
| `dns.promises.setCacheSize(size)` | ✅ Custom extension | Returns `Promise<void>`. Default is 32. |
| `dns.promises.setCachePolicy(policy, staleTtl?)` | ✅ Custom extension | Returns `Promise<void>`. Supports SWR/SIE policies. |
| `new dns.promises.Resolver([options])` | ✅ Supported | Promise-based `Resolver` class; same options as `dns.Resolver`. After `setServers()` rebuilds the underlying native resolver handle, all `resolve*` methods (including `resolve4()` / `resolve6()`) use the updated handle. |

### 6. Module Constants
| Constant | Status | Notes |
| :--- | :--- | :--- |
| `dns.ADDRCONFIG` | ✅ Exported | Aligned with Node's `AI_*` value (1024). Accepted in `hints` but not applied. |
| `dns.V4MAPPED` | ✅ Exported | Aligned with Node's `AI_*` value (2048). Accepted in `hints` but not applied. |
| `dns.ALL` | ✅ Exported | Aligned with Node's `AI_*` value (256). Accepted in `hints` but not applied. |

### 7. Custom Extensions (Non-standard)
The following methods and syntaxes are added for enhanced React Native functionality:

| Feature | Status | Description |
| :--- | :--- | :--- |
| `dns.setNativeInterceptionEnabled(bool)` | ✅ Added | Intercepts system-wide fetch/network requests on Android (`OkHttpClientFactory`) and iOS (`NSURLProtocol`). |
| `dns.setVerbose(bool)` | ✅ Added | Enables Rust tracing logs once. Calling with `false` afterwards does not remove the installed subscriber. |
| `dns.clearCache()` | ✅ Added | Clears global DNS caches. |
| `dns.setCacheSize(size)` | ✅ Added | Sets global cache size; default is 32. |
| `dns.setCachePolicy(policy, staleTtl?)` | ✅ Added | Sets global cache policy; supports `FollowDnsTtl`, `Bypass`, `StaleWhileRevalidate`, and `StaleIfError`. Default `staleTtl` is 3600 seconds. |
| `resolver.clearCache()` | ✅ Added | Clears the cache for a single resolver instance. |
| Split-DNS routing (`/domain/server`) | ✅ Added | Routes matching domains/subdomains to a specific server; `system` is supported as a target. |
| Bootstrap IP / SNI (`protocol://ip/path#hostname`) | ✅ Added | Forces connection to a hardcoded IP while using `hostname` for TLS/SNI validation. |
| TCP/UDP/DoQ server URLs | ✅ Added | `tcp://`, `udp://`, `quic://` are accepted in `setServers`. |
| `Resolver` `servers` / `cacheSize` options | ✅ Added | Can be supplied in the constructor options object. |

---

## Behavior Notes

- **Error normalization**: Native errors without `err.code` are mapped to Node-style codes:
  - `NXDOMAIN` / `not found` / `Non-Existent` → `ENOTFOUND`
  - `no record found` → `ENODATA` (or `ENOTFOUND` for `getHostByAddr`)
  - timeout → `ETIMEOUT`
  - cancel → `ECANCELLED`
  - operation not permitted / refused → `ECONNREFUSED` (or `ENOTFOUND` for `getHostByAddr`)
- **Trailing dots**: Returned domain names have trailing dots stripped for `CNAME`, `MX`, `NS`, `PTR`, `SOA`, `SRV`, `NAPTR`, and `ANY` record fields.
- **IP literals**: `dns.lookup()` and `dns.promises.lookup()` short-circuit IPv4/IPv6 literals without a native DNS query, including `{ all: true }`.
- **Caching**: `StaleWhileRevalidate` returns cached/stale data during the stale grace window without scheduling a background refresh; a fresh lookup occurs after the grace window expires. The secondary SWR/SIE cache uses a fixed 60-second fresh window before the configured stale grace period, while the underlying resolver cache follows DNS TTLs.

## Known Limitations

1. `Resolver.cancel()` is a no-op.
2. `lookup` `hints` and `Resolver` `maxTimeout` are accepted for compatibility but not applied.
3. `Resolver.setLocalAddress()` requires an explicit IPv4 address.
4. `Resolver#setServers()` on instances rebuilds the native resolver in JS rather than updating it natively.
5. `setVerbose(false)` does not disable logging after `setVerbose(true)` has been called.
6. SWR/SIE does not perform background revalidation.
