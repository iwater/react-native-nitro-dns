import { NitroModules } from 'react-native-nitro-modules'
import {
    type NitroDns,
    type NitroResolver,
    CachePolicy
} from './NitroDns.nitro'
import { LoopRef } from './loopRef'

const NitroDnsModule = NitroModules.createHybridObject<NitroDns>('NitroDns')

export { CachePolicy };

// Types
export interface LookupOptions {
    family?: number;
    hints?: number;
    all?: boolean;
    verbatim?: boolean;
    order?: 'ipv4first' | 'ipv6first' | 'verbatim';
}

export interface LookupAddress {
    address: string;
    family: number;
}

export type LookupServiceCallback = (err: Error | null, hostname: string, service: string) => void;
export type LookupCallback = (err: Error | null, address: string | LookupAddress[], family?: number) => void;
export type ResolveCallback = (err: Error | null, records: any) => void;

// Constants（与 Node 对齐：getaddrinfo 的 AI_* 实际值；Node 没有 HINTS 导出）
export const ADDRCONFIG = 1024;
export const V4MAPPED = 2048;
export const ALL = 256;

let defaultResultOrder: 'ipv4first' | 'ipv6first' | 'verbatim' = 'verbatim';

/**
 * Sets the default value of the `order` parameter used in `dns.lookup()`.
 */
export function setDefaultResultOrder(order: 'ipv4first' | 'ipv6first' | 'verbatim'): void {
    if (order !== 'verbatim' && order !== 'ipv4first' && order !== 'ipv6first') {
        const err: any = new TypeError(
            `The argument 'dnsOrder' must be one of: 'verbatim', 'ipv4first', 'ipv6first'. Received ${_inspect(order)}`
        );
        err.code = 'ERR_INVALID_ARG_VALUE';
        throw err;
    }
    defaultResultOrder = order;
}

/**
 * Returns the default value of `order` parameter used in `dns.lookup()`.
 */
export function getDefaultResultOrder(): string {
    return defaultResultOrder;
}

// Error helpers
function createError(code: string, message: string, hostname?: string) {
    const err: any = new Error(`${code} ${message} ${hostname || ''}`);
    err.code = code;
    err.hostname = hostname;
    return err;
}

// --------------------------------------------------------------------------
// Node 兼容的参数校验（lookupService 用）
// isIP 正则逐字移植自 node v22 lib/internal/net.js；校验顺序、错误类型与
// code 对齐 lib/dns.js 的 lookupService 与 lib/internal/validators.js 的
// validatePort（均为同步抛出）。
// --------------------------------------------------------------------------
const _v4Seg = '(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])';
const _v4Str = `(?:${_v4Seg}\\.){3}${_v4Seg}`;
const _IPv4Reg = new RegExp(`^${_v4Str}$`);
const _v6Seg = '(?:[0-9a-fA-F]{1,4})';
const _IPv6Reg = new RegExp('^(?:' +
    `(?:${_v6Seg}:){7}(?:${_v6Seg}|:)|` +
    `(?:${_v6Seg}:){6}(?:${_v4Str}|:${_v6Seg}|:)|` +
    `(?:${_v6Seg}:){5}(?::${_v4Str}|(?::${_v6Seg}){1,2}|:)|` +
    `(?:${_v6Seg}:){4}(?:(?::${_v6Seg}){0,1}:${_v4Str}|(?::${_v6Seg}){1,3}|:)|` +
    `(?:${_v6Seg}:){3}(?:(?::${_v6Seg}){0,2}:${_v4Str}|(?::${_v6Seg}){1,4}|:)|` +
    `(?:${_v6Seg}:){2}(?:(?::${_v6Seg}){0,3}:${_v4Str}|(?::${_v6Seg}){1,5}|:)|` +
    `(?:${_v6Seg}:){1}(?:(?::${_v6Seg}){0,4}:${_v4Str}|(?::${_v6Seg}){1,6}|:)|` +
    `(?::(?:(?::${_v6Seg}){0,5}:${_v4Str}|(?::${_v6Seg}){1,7}|:))` +
')(?:%[0-9a-zA-Z-.:]{1,})?$');

function _isIP(s: any): number {
    if (typeof s !== 'string') return 0;
    if (_IPv4Reg.test(s)) return 4;
    if (_IPv6Reg.test(s)) return 6;
    return 0;
}

function _inspect(v: any): string {
    return typeof v === 'string' ? `'${v}'` : String(v);
}

function _throwInvalidArgValue(name: string, value: any): never {
    const err: any = new TypeError(`The argument '${name}' is invalid. Received ${_inspect(value)}`);
    err.code = 'ERR_INVALID_ARG_VALUE';
    throw err;
}

// node:internal/validators validatePort 的逐字移植（lookupService 处恒为
// name='Port', allowZero=true，故去掉 allowZero 参数与 `port === 0` 分支）
function _validatePort(port: any): void {
    if ((typeof port !== 'number' && typeof port !== 'string') ||
        (typeof port === 'string' && port.trim().length === 0) ||
        +port !== (+port >>> 0) ||
        Number(port) > 0xFFFF) {
        const err: any = new RangeError(
            `Port should be >= 0 and < 65536. Received type ${typeof port} (${_inspect(port)}).`);
        err.code = 'ERR_SOCKET_BAD_PORT';
        throw err;
    }
}

// callback 与 promises 两个入口共享的输入校验（同步抛，与 Node 一致）
function _validateLookupServiceInput(address: any, port: any): void {
    if (_isIP(address) === 0) {
        _throwInvalidArgValue('address', address);
    }
    _validatePort(port);
}

function _formatServerList(servers: string[]): string[] {
    return servers.map(s => {
        let out = s.replace(/^(?:udp|tcp):\/\//, '');
        if (out.startsWith('[')) {
            const m = out.match(/^\[([^\]]+)\](?::(\d+))?$/);
            if (m) {
                if (!m[2] || m[2] === '53') return m[1];
                return out;
            }
        }
        if (out.endsWith(':53') && out.indexOf(':') === out.lastIndexOf(':')) {
            return out.slice(0, -3);
        }
        return out;
    });
}

function _validateServers(servers: unknown): string[] {
    if (!Array.isArray(servers)) {
        const err: any = new TypeError(
            `The "servers" argument must be an instance of Array. Received ${servers === null ? 'null' : `type ${typeof servers} (${_inspect(servers)})`}`
        );
        err.code = 'ERR_INVALID_ARG_TYPE';
        throw err;
    }
    const out: string[] = [];
    for (const s of servers) {
        if (typeof s !== 'string') {
            const err: any = new TypeError(`The "servers[${out.length}]" property must be of type string. Received ${typeof s}`);
            err.code = 'ERR_INVALID_ARG_TYPE';
            throw err;
        }
        let ip = s;
        if (s.startsWith('[')) {
            const m = s.match(/^\[([^\]]+)\](?::(\d+))?$/);
            if (!m || _isIP(m[1]) !== 6 || (m[2] !== undefined && (Number(m[2]) <= 0 || Number(m[2]) > 65535))) {
                const err: any = new TypeError(`Invalid IP address: ${s}`);
                err.code = 'ERR_INVALID_IP_ADDRESS';
                throw err;
            }
            ip = s;
        } else if (s.includes(':') && _isIP(s) === 0) {
            const idx = s.lastIndexOf(':');
            const host = s.slice(0, idx);
            const portStr = s.slice(idx + 1);
            const portNum = Number(portStr);
            if (_isIP(host) !== 4 || !/^\d+$/.test(portStr) || portNum <= 0 || portNum > 65535) {
                const err: any = new TypeError(`Invalid IP address: ${s}`);
                err.code = 'ERR_INVALID_IP_ADDRESS';
                throw err;
            }
        } else if (_isIP(s) === 0) {
            const err: any = new TypeError(`Invalid IP address: ${s}`);
            err.code = 'ERR_INVALID_IP_ADDRESS';
            throw err;
        }
        out.push(ip);
    }
    return out;
}
class GetAddrInfoReqWrap {}
class GetNameInfoReqWrap {}

// --------------------------------------------------------------------------
export function lookup(hostname: string, options?: number | LookupOptions | LookupCallback, callback?: LookupCallback): any {
    let cb: any;
    let opts: LookupOptions = {};

    if (typeof options === 'function') {
        cb = options;
    } else if (typeof options === 'number') {
        opts = { family: options };
        if (typeof callback === 'function') cb = callback;
    } else if (typeof options === 'object' && options !== null) {
        opts = options;
        if (typeof callback === 'function') cb = callback;
    } else {
        if (typeof callback === 'function') cb = callback;
    }

    const family = opts.family ?? 0;
    if (family !== 0 && family !== 4 && family !== 6) {
        const err: any = new TypeError(
            `The property 'options.family' must be one of: 0, 4, 6. Received ${_inspect(family)}`
        );
        err.code = 'ERR_INVALID_ARG_VALUE';
        throw err;
    }

    // Match Node.js lib/dns.js: IP literals bypass DNS resolution and return immediately (async callback)
    const ipFamily = _isIP(hostname);
    if (ipFamily !== 0) {
        if (cb) {
            setImmediate(() => {
                if (opts.all) {
                    cb(null, [{ address: hostname, family: ipFamily }]);
                } else {
                    cb(null, hostname, ipFamily);
                }
            });
        }
        return new GetAddrInfoReqWrap();
    }

    try {
        const resJson = NitroDnsModule.lookup(hostname, family);
        let ips: string[] = JSON.parse(resJson);

        if (!cb) return new GetAddrInfoReqWrap();

        if (ips.length === 0) {
            setImmediate(() => cb(createError('ENOTFOUND', 'not found', hostname), "", 4));
            return new GetAddrInfoReqWrap();
        }

        // Sorting logic: options.order > options.verbatim > defaultResultOrder
        let order = opts.order;
        if (order === undefined) {
            if (opts.verbatim === false) {
                order = 'ipv4first';
            } else if (opts.verbatim === true) {
                order = 'verbatim';
            } else {
                order = defaultResultOrder;
            }
        }

        if (order === 'ipv4first' || order === 'ipv6first') {
            ips = ips.sort((a, b) => {
                const aIsV4 = !a.includes(':');
                const bIsV4 = !b.includes(':');
                if (aIsV4 === bIsV4) return 0;
                if (order === 'ipv4first') {
                    return aIsV4 ? -1 : 1;
                } else {
                    return aIsV4 ? 1 : -1;
                }
            });
        }

        if (opts.all) {
            const addresses: LookupAddress[] = ips.map(ip => ({
                address: ip,
                family: ip.includes(':') ? 6 : 4
            }));
            setImmediate(() => cb(null, addresses));
        } else {
            const ip = ips[0];
            setImmediate(() => cb(null, ip, ip.includes(':') ? 6 : 4));
        }

    } catch (e: any) {
        if (cb) setImmediate(() => cb(createError('EAI_AGAIN', e.message || 'lookup failed', hostname), "", 4));
    }
    return new GetAddrInfoReqWrap();
}

// --------------------------------------------------------------------------
// Lookup Service
// --------------------------------------------------------------------------
export function lookupService(address: string, port: number, callback: (err: Error | null, hostname: string, service: string) => void): any {
    // 校验与 node:dns.lookupService 同序、同步抛出（lib/dns.js，Node v22）
    if (arguments.length !== 3) {
        const err: any = new TypeError(
            'The "address", "port", and "callback" arguments must be specified');
        err.code = 'ERR_MISSING_ARGS';
        throw err;
    }
    _validateLookupServiceInput(address, port);
    if (typeof callback !== 'function') {
        const err: any = new TypeError(
            `Callback must be a function. Received ${_inspect(callback)}`);
        err.code = 'ERR_INVALID_CALLBACK';
        throw err;
    }
    port = +port;
    const done = trackRequest();
    NitroDnsModule.lookupService(address, port).then(json => {
        try {
            const res = JSON.parse(json);
            callback(null, res.hostname, res.service);
        } finally { done(); }
    }).catch((e: any) => {
        try {
            const err = createError('ENOTFOUND', 'lookupService failed');
            callback(err, "", "");
        } finally { done(); }
    });
    return new GetNameInfoReqWrap();
}


// --------------------------------------------------------------------------
// Resolver Class
// --------------------------------------------------------------------------
let _globalServersOverride: string[] | null = null;

class QueryReqWrap {}

const RRTYPE_SYSCALL: Record<string, string> = {
    A: 'queryA',
    AAAA: 'queryAaaa',
    ANY: 'queryAny',
    CNAME: 'queryCname',
    MX: 'queryMx',
    NAPTR: 'queryNaptr',
    NS: 'queryNs',
    PTR: 'queryPtr',
    SOA: 'querySoa',
    SRV: 'querySrv',
    TXT: 'queryTxt',
    CAA: 'queryCaa',
    TLSA: 'queryTlsa',
};

const _resolverOptionsMap = new WeakMap<object, Record<string, any>>();
const _resolverServersMap = new WeakMap<object, string[] | null>();

function _buildNitroResolver(options?: any, outConfig?: Record<string, any>): NitroResolver {
    let configJson: string | undefined = undefined;
    if (typeof options === 'object' && options !== null) {
        const config: any = {};
        if (Array.isArray(options.servers) && options.servers.length > 0) config.servers = options.servers;
        if (typeof options.timeout === 'number' && Number.isFinite(options.timeout) && options.timeout > 0) config.timeout = options.timeout;
        if (typeof options.tries === 'number' && Number.isFinite(options.tries)) config.attempts = options.tries;
        if (typeof options.maxTimeout === 'number' && Number.isFinite(options.maxTimeout)) config.maxTimeout = options.maxTimeout;
        if (typeof options.cacheSize === 'number' && Number.isFinite(options.cacheSize)) config.cacheSize = options.cacheSize;
        if (outConfig) Object.assign(outConfig, config);
        if (Object.keys(config).length > 0) {
            configJson = JSON.stringify(config);
        }
    }
    return NitroDnsModule.createResolver(configJson);
}

export class Resolver {
    private _handle: NitroResolver;

    constructor() {
        const options: { servers?: string[], timeout?: number, tries?: number, maxTimeout?: number, cacheSize?: number } | undefined = arguments[0];
        const cfg: Record<string, any> = {};
        this._handle = _buildNitroResolver(options, cfg);
        _resolverOptionsMap.set(this, cfg);
        _resolverServersMap.set(this, null);
    }

    cancel(): void {
        this._handle.cancel();
    }

    getServers(): string[] {
        const custom = _resolverServersMap.get(this);
        if (Array.isArray(custom)) return [...custom];
        return _formatServerList(JSON.parse(this._handle.getServers()));
    }

    setServers(servers: string[]): void {
        const validated = _validateServers(servers);
        _resolverServersMap.set(this, [...validated]);
        if (validated.length === 0) {
            return;
        }
        try {
            this._handle.setServers(JSON.stringify(validated));
        } catch {
            const opts = _resolverOptionsMap.get(this) || {};
            this._handle = _buildNitroResolver({ ...opts, servers: validated });
        }
    }

    setLocalAddress(ipv4?: string, ipv6?: string): void {
        if (typeof ipv4 !== 'string') {
            const err: any = new TypeError(`The "ipv4" argument must be of type string. Received ${ipv4 === undefined ? 'undefined' : typeof ipv4}`);
            err.code = 'ERR_INVALID_ARG_TYPE';
            throw err;
        }
        if (_isIP(ipv4) !== 4) {
            const err: any = new TypeError('Invalid IP address.');
            err.code = 'ERR_INVALID_ARG_VALUE';
            throw err;
        }
        if (ipv6 !== undefined) {
            if (typeof ipv6 !== 'string' || _isIP(ipv6) !== 6) {
                const err: any = new TypeError('Invalid IP address.');
                err.code = 'ERR_INVALID_ARG_VALUE';
                throw err;
            }
        }
        this._handle.setLocalAddress(ipv4, ipv6 || '::0');
    }

    clearCache(): void {
        this._handle.clearCache();
    }

    resolve(hostname: string, rrtype: string = 'A', callback?: ResolveCallback): any {
        return resolveDispatch(this._handle, hostname, rrtype, callback);
    }

    resolve4(hostname: string, options?: any, callback?: ResolveCallback): any {
        let cb = callback || (typeof options === 'function' ? options : undefined);
        let opts = (typeof options === 'object' && options !== null) ? options : {};
        return resolveHelperIp(this._handle.resolveipv4.bind(this._handle), hostname, opts, cb, 'queryA');
    }

    resolve6(hostname: string, options?: any, callback?: ResolveCallback): any {
        let cb = callback || (typeof options === 'function' ? options : undefined);
        let opts = (typeof options === 'object' && options !== null) ? options : {};
        return resolveHelperIp(this._handle.resolveipv6.bind(this._handle), hostname, opts, cb, 'queryAaaa');
    }

    resolveAny(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolveAny.bind(this._handle), hostname, callback, undefined, 'queryAny'); }
    resolveCname(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolveCname.bind(this._handle), hostname, callback, undefined, 'queryCname'); }
    resolveMx(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolveMx.bind(this._handle), hostname, callback, undefined, 'queryMx'); }
    resolveNaptr(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolveNaptr.bind(this._handle), hostname, callback, undefined, 'queryNaptr'); }
    resolveNs(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolveNs.bind(this._handle), hostname, callback, undefined, 'queryNs'); }
    resolvePtr(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolvePtr.bind(this._handle), hostname, callback, undefined, 'queryPtr'); }
    resolveSoa(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolveSoa.bind(this._handle), hostname, callback, undefined, 'querySoa'); }
    resolveSrv(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolveSrv.bind(this._handle), hostname, callback, undefined, 'querySrv'); }
    resolveCaa(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolveCaa.bind(this._handle), hostname, callback, undefined, 'queryCaa'); }
    resolveTxt(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolveTxt.bind(this._handle), hostname, callback, undefined, 'queryTxt'); }
    resolveTlsa(hostname: string, callback: ResolveCallback): any { return resolveHelper(this._handle.resolveTlsa.bind(this._handle), hostname, callback, undefined, 'queryTlsa'); }

    reverse(ip: string, callback: ResolveCallback): any {
        if (_isIP(ip) === 0) {
            const err: any = new Error(`getHostByAddr EINVAL ${ip}`);
            err.code = 'EINVAL';
            err.syscall = 'getHostByAddr';
            err.hostname = ip;
            throw err;
        }
        return resolveHelper(this._handle.reverse.bind(this._handle), ip, callback, undefined, 'getHostByAddr');
    }
}

// --------------------------------------------------------------------------
// Global Functions
// --------------------------------------------------------------------------

export function getServers(): string[] {
    if (_globalServersOverride !== null) return [..._globalServersOverride];
    return _formatServerList(JSON.parse(NitroDnsModule.getServers()));
}

export function setServers(servers: string[]): void {
    const validated = _validateServers(servers);
    _globalServersOverride = [...validated];
    if (validated.length === 0) {
        return;
    }
    NitroDnsModule.setServers(JSON.stringify(validated));
}

// --------------------------------------------------------------------------
// 在途请求的 handle-ref（请求型）
// --------------------------------------------------------------------------
//
// 本模块的原生请求是真异步：`resolve*` / `lookupService` 返回的 Promise 要等
// Rust 侧查完才 settle。带有空闲退出语义的宿主 EventLoop 看不见这个在途请求，
// 于是「脚本最后一个动作是 dns.resolve4(host, cb)」时 loop 会**先收泵** →
// 回调静默丢失（实测：进程 exit 0，cb 根本不跑）。
// Node 里没有这个问题：在途请求本身就是 loop 的活跃项。
//
// ⚠️ 实测澄清（2026-09-22）：`dns.lookup()` **不在此列** —— 它的原生方法是
// **同步**返回 JSON 的（`NitroDnsModule.lookup()` 直接给字符串，没有 Promise），
// 回调在调用栈里就跑完了，不需要登记。
//
// 用法：发起前 `const done = trackRequest()`，settle 后 `done()`（成功/失败都要，
// 用 try/finally 包住回调，避免回调自己抛错时漏一次 release → 进程挂死）。
function normalizeDnsError(err: any, syscall: string = 'queryA', hostname: string = ''): any {
    if (!err || typeof err !== 'object') return err;
    if (!err.code && typeof err.message === 'string') {
        const msg = err.message;
        if (/no record found/i.test(msg)) {
            err.code = syscall === 'getHostByAddr' ? 'ENOTFOUND' : 'ENODATA';
        } else if (/NXDOMAIN|not found|Non-Existent/i.test(msg)) {
            err.code = 'ENOTFOUND';
        } else if (/timed?\s*out/i.test(msg)) {
            err.code = 'ETIMEOUT';
        } else if (/cancel/i.test(msg)) {
            err.code = 'ECANCELLED';
        } else if (/Operation not permitted|refused|Connection refused/i.test(msg)) {
            err.code = syscall === 'getHostByAddr' ? 'ENOTFOUND' : 'ECONNREFUSED';
        } else {
            err.code = 'ECONNREFUSED';
        }
    }
    if (err.code) {
        err.syscall = syscall;
        err.hostname = hostname;
        err.message = hostname ? `${syscall} ${err.code} ${hostname}` : `${syscall} ${err.code}`;
    }
    return err;
}

function trackRequest(): () => void {
    const ref = new LoopRef('dns.request');
    ref.acquire();
    return () => ref.release();
}

// Resolve Helpers
function resolveHelper<T>(
    promiseCall: (host: string) => Promise<string>,
    hostname: string,
    callback?: ResolveCallback,
    transform?: (data: any) => T,
    syscall: string = 'query'
): QueryReqWrap | undefined {
    if (!callback) return undefined;
    const p = promiseCall(hostname);
    const done = trackRequest();
    p.then(json => {
        try {
            const data = JSON.parse(json);
            callback(null, transform ? transform(data) : data);
        } finally { done(); }
    }).catch((err: any) => {
        try { callback(normalizeDnsError(err, syscall, hostname), null); } finally { done(); }
    });
    return new QueryReqWrap();
}

// Specialized helper for IPs with TTL support
function resolveHelperIp(
    promiseCall: (host: string) => Promise<string>,
    hostname: string,
    options: { ttl?: boolean },
    callback?: ResolveCallback,
    syscall: string = 'queryA'
): QueryReqWrap | undefined {
    if (!callback) return undefined;
    const p = promiseCall(hostname);
    const done = trackRequest();
    p.then(json => {
        try {
            const data = JSON.parse(json); // [{address, ttl, family}]
            if (options && options.ttl) {
                const result = data.map((d: any) => ({ address: d.address, ttl: d.ttl }));
                callback(null, result);
            } else {
                const result = data.map((d: any) => d.address);
                callback(null, result);
            }
        } finally { done(); }
    }).catch((err: any) => {
        try { callback(normalizeDnsError(err, syscall, hostname), null); } finally { done(); }
    });
    return new QueryReqWrap();
}


function resolveDispatch(resolver: any, hostname: string, rrtype: string | ResolveCallback, callback?: ResolveCallback): QueryReqWrap | undefined {
    let type = 'A';
    let cb: any = callback;
    if (typeof rrtype === 'function') {
        cb = rrtype;
    } else if (rrtype !== undefined) {
        if (typeof rrtype !== 'string' || !RRTYPE_SYSCALL[rrtype]) {
            const err: any = new TypeError(`The argument 'rrtype' is invalid. Received ${_inspect(rrtype)}`);
            err.code = 'ERR_INVALID_ARG_VALUE';
            throw err;
        }
        type = rrtype;
    }

    const r = (resolver as any);
    let p: Promise<string>;
    const syscall = RRTYPE_SYSCALL[type] || 'queryA';

    switch (type) {
        case 'A': p = r.resolve4 ? r.resolve4(hostname) : r.resolveipv4(hostname); break;
        case 'AAAA': p = r.resolve6 ? r.resolve6(hostname) : r.resolveipv6(hostname); break;
        case 'ANY': p = r.resolveAny(hostname); break;
        case 'CNAME': p = r.resolveCname(hostname); break;
        case 'MX': p = r.resolveMx(hostname); break;
        case 'NAPTR': p = r.resolveNaptr(hostname); break;
        case 'NS': p = r.resolveNs(hostname); break;
        case 'PTR': p = r.resolvePtr(hostname); break;
        case 'SOA': p = r.resolveSoa(hostname); break;
        case 'SRV': p = r.resolveSrv(hostname); break;
        case 'TXT': p = r.resolveTxt(hostname); break;
        case 'CAA': p = r.resolveCaa(hostname); break;
        case 'TLSA': p = r.resolveTlsa(hostname); break;
        default: {
            const err: any = new TypeError(`The argument 'rrtype' is invalid. Received ${_inspect(type)}`);
            err.code = 'ERR_INVALID_ARG_VALUE';
            throw err;
        }
    }

    if (cb) {
        const done = trackRequest();
        p.then(s => {
            try {
                let res = JSON.parse(s);
                if ((type === 'A' || type === 'AAAA') && Array.isArray(res) && res.length > 0 && typeof res[0] === 'object') {
                    res = res.map((r: any) => r.address);
                }
                cb(null, res)
            } finally { done(); }
        }).catch((e: any) => {
            try { cb(normalizeDnsError(e, syscall, hostname), null); } finally { done(); }
        });
    }
    return new QueryReqWrap();
}


export function resolve(hostname: string, rrtype: string = 'A', callback?: ResolveCallback): any {
    return resolveDispatch(NitroDnsModule, hostname, rrtype, callback);
}

export function resolve4(hostname: string, options?: any, callback?: ResolveCallback): any {
    let cb = callback || (typeof options === 'function' ? options : undefined);
    let opts = (typeof options === 'object' && options !== null) ? options : {};
    return resolveHelperIp(NitroDnsModule.resolve4.bind(NitroDnsModule), hostname, opts, cb, 'queryA');
}

export function resolve6(hostname: string, options?: any, callback?: ResolveCallback): any {
    let cb = callback || (typeof options === 'function' ? options : undefined);
    let opts = (typeof options === 'object' && options !== null) ? options : {};
    return resolveHelperIp(NitroDnsModule.resolve6.bind(NitroDnsModule), hostname, opts, cb, 'queryAaaa');
}

export function resolveAny(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolveAny.bind(NitroDnsModule), hostname, callback, undefined, 'queryAny'); }
export function resolveCname(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolveCname.bind(NitroDnsModule), hostname, callback, undefined, 'queryCname'); }
export function resolveMx(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolveMx.bind(NitroDnsModule), hostname, callback, undefined, 'queryMx'); }
export function resolveNaptr(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolveNaptr.bind(NitroDnsModule), hostname, callback, undefined, 'queryNaptr'); }
export function resolveNs(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolveNs.bind(NitroDnsModule), hostname, callback, undefined, 'queryNs'); }
export function resolvePtr(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolvePtr.bind(NitroDnsModule), hostname, callback, undefined, 'queryPtr'); }
export function resolveSoa(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolveSoa.bind(NitroDnsModule), hostname, callback, undefined, 'querySoa'); }
export function resolveSrv(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolveSrv.bind(NitroDnsModule), hostname, callback, undefined, 'querySrv'); }
export function resolveCaa(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolveCaa.bind(NitroDnsModule), hostname, callback, undefined, 'queryCaa'); }
export function resolveTxt(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolveTxt.bind(NitroDnsModule), hostname, callback, undefined, 'queryTxt'); }
export function resolveTlsa(hostname: string, callback: ResolveCallback): any { return resolveHelper(NitroDnsModule.resolveTlsa.bind(NitroDnsModule), hostname, callback, undefined, 'queryTlsa'); }

export function reverse(ip: string, callback: ResolveCallback): any {
    if (_isIP(ip) === 0) {
        const err: any = new Error(`getHostByAddr EINVAL ${ip}`);
        err.code = 'EINVAL';
        err.syscall = 'getHostByAddr';
        err.hostname = ip;
        throw err;
    }
    return resolveHelper(NitroDnsModule.reverse.bind(NitroDnsModule), ip, callback, undefined, 'getHostByAddr');
}

export function setNativeInterceptionEnabled(enabled: boolean): void {
    NitroDnsModule.setNativeInterceptionEnabled(enabled);
}

export function setVerbose(enabled: boolean): void {
    NitroDnsModule.setVerbose(enabled);
}

export function clearCache(): void {
    NitroDnsModule.clearCache();
}

export function setCacheSize(size: number): void {
    NitroDnsModule.setCacheSize(size);
}

export function setCachePolicy(policy: CachePolicy, staleTtl: number = 3600): void {
    NitroDnsModule.setCachePolicy(policy, staleTtl);
}

// --------------------------------------------------------------------------
// Promises API
// --------------------------------------------------------------------------
// ⚠️ 这两个是**第二个入口面**（promises 面），与回调面（resolveHelper /
// resolveHelperIp / resolveDispatch / lookupService）走的是同一批原生请求，
// 所以同样必须登记 handle-ref —— 否则在途请求顶不住 loop、promise 永不 settle、
// 进程静默 exit 0。
// 用 try/finally：回调（这里是 await）自己抛错时也不能漏一次 release。
async function handlePromise(fn: (h: string) => Promise<string>, host: string, syscall: string = 'query') {
    const done = trackRequest();
    try {
        return JSON.parse(await fn(host));
    } catch (e: any) { throw normalizeDnsError(e, syscall, host); } finally { done(); }
}
async function handlePromiseIp(fn: (h: string) => Promise<string>, host: string, options?: any, syscall: string = 'queryA') {
    const done = trackRequest();
    try {
        const json = await fn(host);
        const data = JSON.parse(json);
        if (options && options.ttl) {
            return data.map((d: any) => ({ address: d.address, ttl: d.ttl }));
        }
        return data.map((d: any) => d.address);
    } catch (e: any) { throw normalizeDnsError(e, syscall, host); } finally { done(); }
}


const _promiseResolverMap = new WeakMap<object, Resolver>();

export class ResolverPromises {
    private _handle: any;
    constructor() {
        const resolverOrOptions: any = arguments[0];
        const r = resolverOrOptions && typeof resolverOrOptions._handle === 'object'
            ? resolverOrOptions
            : new (Resolver as any)(resolverOrOptions);
        _promiseResolverMap.set(this, r);
        this._handle = (r as any)._handle;
    }

    getServers() { return _promiseResolverMap.get(this)!.getServers(); }
    setServers(s: string[]) { _promiseResolverMap.get(this)!.setServers(s); }
    setLocalAddress(ipv4?: string, ipv6?: string) { _promiseResolverMap.get(this)!.setLocalAddress(ipv4, ipv6); }
    cancel() { _promiseResolverMap.get(this)!.cancel(); }
    clearCache() { _promiseResolverMap.get(this)!.clearCache(); }

    resolve(hostname: string, rrtype: string = 'A') {
        if (rrtype !== undefined && (typeof rrtype !== 'string' || !RRTYPE_SYSCALL[rrtype])) {
            const err: any = new TypeError(`The argument 'rrtype' is invalid. Received ${_inspect(rrtype)}`);
            err.code = 'ERR_INVALID_ARG_VALUE';
            throw err;
        }
        const r = _promiseResolverMap.get(this)!;
        return new Promise((res, rej) => r.resolve(hostname, rrtype, (e: any, d: any) => e ? rej(e) : res(d)));
    }
    resolve4(hostname: string, options?: any) { return handlePromiseIp((h) => (_promiseResolverMap.get(this) as any)._handle.resolveipv4(h), hostname, options, 'queryA'); }
    resolve6(hostname: string, options?: any) { return handlePromiseIp((h) => (_promiseResolverMap.get(this) as any)._handle.resolveipv6(h), hostname, options, 'queryAaaa'); }

    resolveAny(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveAny(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    resolveCname(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveCname(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    resolveMx(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveMx(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    resolveNaptr(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveNaptr(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    resolveNs(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveNs(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    resolvePtr(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolvePtr(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    resolveSoa(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveSoa(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    resolveSrv(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveSrv(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    resolveCaa(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveCaa(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    resolveTxt(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveTxt(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    resolveTlsa(hostname: string) { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveTlsa(hostname, (e: any, d: any) => e ? rej(e) : res(d))); }
    reverse(ip: string) {
        if (_isIP(ip) === 0) {
            const err: any = new Error(`getHostByAddr EINVAL ${ip}`);
            err.code = 'EINVAL';
            err.syscall = 'getHostByAddr';
            err.hostname = ip;
            return Promise.reject(err);
        }
        const r = _promiseResolverMap.get(this)!;
        return new Promise((res, rej) => r.reverse(ip, (e: any, d: any) => e ? rej(e) : res(d)));
    }
}


export const promises = {
    getDefaultResultOrder,
    setDefaultResultOrder,
    getServers,
    setServers,
    lookup: (hostname: string, options?: any) => {
        if (typeof options === 'number') {
            if (options !== 0 && options !== 4 && options !== 6) {
                const err: any = new TypeError(`The argument 'family' must be one of: 0, 4, 6. Received ${_inspect(options)}`);
                err.code = 'ERR_INVALID_ARG_VALUE';
                throw err;
            }
        } else if (typeof options === 'object' && options !== null && options.family !== undefined) {
            if (options.family !== 0 && options.family !== 4 && options.family !== 6) {
                const err: any = new TypeError(`The property 'options.family' must be one of: 0, 4, 6. Received ${_inspect(options.family)}`);
                err.code = 'ERR_INVALID_ARG_VALUE';
                throw err;
            }
        }
        return new Promise((res, rej) => lookup(hostname, options, (err, address, family) => {
            if (err) return rej(err);
            if (options && typeof options === 'object' && options.all) {
                return res(address as any);
            }
            return res({ address, family } as any);
        }));
    },
    lookupService: (address: string, port: number) => {
        // 与 Node 的 promises.lookupService 一致：输入校验**同步抛出**（在创建
        // Promise 之前），见 node:internal/dns/promises 的 lookupService
        _validateLookupServiceInput(address, port);
        return new Promise((res, rej) => lookupService(address, +port, (err, hostname, service) => err ? rej(err) : res({ hostname, service } as any)));
    },
    resolve: (hostname: string, rrtype: string = 'A') => {
        if (rrtype !== undefined && (typeof rrtype !== 'string' || !RRTYPE_SYSCALL[rrtype])) {
            const err: any = new TypeError(`The argument 'rrtype' is invalid. Received ${_inspect(rrtype)}`);
            err.code = 'ERR_INVALID_ARG_VALUE';
            throw err;
        }
        return new Promise((res, rej) => resolve(hostname, rrtype, (e: any, d: any) => e ? rej(e) : res(d)));
    },
    resolve4: async (hostname: string, options?: any) => new Promise((res, rej) => resolve4(hostname, options, (e: any, d: any) => e ? rej(e) : res(d))),
    resolve6: async (hostname: string, options?: any) => new Promise((res, rej) => resolve6(hostname, options, (e: any, d: any) => e ? rej(e) : res(d))),
    resolveAny: async (hostname: string) => handlePromise(NitroDnsModule.resolveAny.bind(NitroDnsModule), hostname, 'queryAny'),
    resolveCname: async (hostname: string) => handlePromise(NitroDnsModule.resolveCname.bind(NitroDnsModule), hostname, 'queryCname'),
    resolveMx: async (hostname: string) => handlePromise(NitroDnsModule.resolveMx.bind(NitroDnsModule), hostname, 'queryMx'),
    resolveNaptr: async (hostname: string) => handlePromise(NitroDnsModule.resolveNaptr.bind(NitroDnsModule), hostname, 'queryNaptr'),
    resolveNs: async (hostname: string) => handlePromise(NitroDnsModule.resolveNs.bind(NitroDnsModule), hostname, 'queryNs'),
    resolvePtr: async (hostname: string) => handlePromise(NitroDnsModule.resolvePtr.bind(NitroDnsModule), hostname, 'queryPtr'),
    resolveSoa: async (hostname: string) => handlePromise(NitroDnsModule.resolveSoa.bind(NitroDnsModule), hostname, 'querySoa'),
    resolveSrv: async (hostname: string) => handlePromise(NitroDnsModule.resolveSrv.bind(NitroDnsModule), hostname, 'querySrv'),
    resolveCaa: async (hostname: string) => handlePromise(NitroDnsModule.resolveCaa.bind(NitroDnsModule), hostname, 'queryCaa'),
    resolveTxt: async (hostname: string) => handlePromise(NitroDnsModule.resolveTxt.bind(NitroDnsModule), hostname, 'queryTxt'),
    resolveTlsa: async (hostname: string) => handlePromise(NitroDnsModule.resolveTlsa.bind(NitroDnsModule), hostname, 'queryTlsa'),
    reverse: async (ip: string) => {
        if (_isIP(ip) === 0) {
            const err: any = new Error(`getHostByAddr EINVAL ${ip}`);
            err.code = 'EINVAL';
            err.syscall = 'getHostByAddr';
            err.hostname = ip;
            throw err;
        }
        return handlePromise(NitroDnsModule.reverse.bind(NitroDnsModule), ip, 'getHostByAddr');
    },

    clearCache: async () => NitroDnsModule.clearCache(),
    setCacheSize: async (size: number) => NitroDnsModule.setCacheSize(size),
    setCachePolicy: async (policy: CachePolicy, staleTtl: number = 3600) => NitroDnsModule.setCachePolicy(policy, staleTtl),

    Resolver: ResolverPromises
};

export default {
    lookup,
    lookupService,
    getServers,
    setServers,
    resolve,
    resolve4,
    resolve6,
    resolveAny,
    resolveCname,
    resolveMx,
    resolveNaptr,
    resolveNs,
    resolvePtr,
    resolveSoa,
    resolveSrv,
    resolveCaa,
    resolveTxt,
    resolveTlsa,
    reverse,
    setNativeInterceptionEnabled,
    setVerbose,
    clearCache,
    setCacheSize,
    setCachePolicy,
    Resolver,
    promises,
    setDefaultResultOrder,
    getDefaultResultOrder,
    ADDRCONFIG,
    V4MAPPED,
    ALL
};
