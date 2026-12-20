import { NitroModules } from 'react-native-nitro-modules'
import {
    type NitroDns,
    type NitroResolver,
    CachePolicy
} from './NitroDns.nitro'
import { LoopRef } from './loopRef'

const NitroDnsModule = NitroModules.createHybridObject<NitroDns>('NitroDns')

export { CachePolicy };

// --------------------------------------------------------------------------
// Public & Internal Types
// --------------------------------------------------------------------------

export interface DnsErrnoException extends Error {
    errno?: number;
    code?: string;
    path?: string;
    syscall?: string;
    hostname?: string;
}

export type ResultOrder = 'ipv4first' | 'ipv6first' | 'verbatim';

export interface LookupOptions {
    family?: number;
    hints?: number;
    all?: boolean;
    verbatim?: boolean;
    order?: ResultOrder;
}

export interface LookupOneOptions extends LookupOptions {
    all?: false;
}

export interface LookupAllOptions extends LookupOptions {
    all: true;
}

export interface LookupAddress {
    address: string;
    family: number;
}

export interface LookupServiceResult {
    hostname: string;
    service: string;
}

export interface ResolveOptions {
    ttl?: boolean;
}

export interface ResolveWithTtlOptions extends ResolveOptions {
    ttl: true;
}

export interface RecordWithTtl {
    address: string;
    ttl: number;
}

export interface MxRecord {
    priority: number;
    exchange: string;
}

export interface NaptrRecord {
    flags: string;
    service: string;
    regexp: string;
    replacement: string;
    order: number;
    preference: number;
}

export interface SoaRecord {
    nsname: string;
    hostmaster: string;
    serial: number;
    refresh: number;
    retry: number;
    expire: number;
    minttl: number;
}

export interface SrvRecord {
    priority: number;
    weight: number;
    port: number;
    name: string;
}

export interface CaaRecord {
    critical: number;
    issue?: string;
    issuewild?: string;
    iodef?: string;
    contactemail?: string;
    contactphone?: string;
}

export interface TlsaRecord {
    certUsage: number;
    selector: number;
    matchingType: number;
    data: string;
}

export interface AnyARecord extends RecordWithTtl {
    type: 'A';
}

export interface AnyAaaaRecord extends RecordWithTtl {
    type: 'AAAA';
}

export interface AnyCnameRecord {
    type: 'CNAME';
    value: string;
}

export interface AnyMxRecord extends MxRecord {
    type: 'MX';
}

export interface AnyNaptrRecord extends NaptrRecord {
    type: 'NAPTR';
}

export interface AnyNsRecord {
    type: 'NS';
    value: string;
}

export interface AnyPtrRecord {
    type: 'PTR';
    value: string;
}

export interface AnySoaRecord extends SoaRecord {
    type: 'SOA';
}

export interface AnySrvRecord extends SrvRecord {
    type: 'SRV';
}

export interface AnyTxtRecord {
    type: 'TXT';
    entries: string[];
}

export interface AnyCaaRecord extends CaaRecord {
    type: 'CAA';
}

export interface AnyTlsaRecord extends TlsaRecord {
    type: 'TLSA';
}

export type AnyRecord =
    | AnyARecord
    | AnyAaaaRecord
    | AnyCnameRecord
    | AnyMxRecord
    | AnyNaptrRecord
    | AnyNsRecord
    | AnyPtrRecord
    | AnySoaRecord
    | AnySrvRecord
    | AnyTxtRecord
    | AnyCaaRecord
    | AnyTlsaRecord;

export interface ResolveRecordMap {
    A: string[];
    AAAA: string[];
    ANY: AnyRecord[];
    CNAME: string[];
    MX: MxRecord[];
    NAPTR: NaptrRecord[];
    NS: string[];
    PTR: string[];
    SOA: SoaRecord;
    SRV: SrvRecord[];
    TXT: string[][];
    CAA: CaaRecord[];
    TLSA: TlsaRecord[];
}

export type ResourceRecordType = keyof ResolveRecordMap;

export type ResolveResultValue = ResolveRecordMap[ResourceRecordType] | RecordWithTtl[];

export interface ResolverOptions {
    servers?: string[];
    timeout?: number;
    tries?: number;
    maxTimeout?: number;
    cacheSize?: number;
}

interface ResolverConfigPayload {
    servers?: string[];
    timeout?: number;
    attempts?: number;
    maxTimeout?: number;
    cacheSize?: number;
}

interface RawIpRecord {
    address: string;
    ttl: number;
    family?: number;
}

type InspectableValue =
    | string
    | number
    | boolean
    | bigint
    | symbol
    | object
    | ((...args: never[]) => void)
    | null
    | undefined;

export type LookupServiceCallback = (err: DnsErrnoException | null, hostname: string, service: string) => void;
export type LookupCallback = (err: DnsErrnoException | null, address: string | LookupAddress[], family?: number) => void;
export type LookupOneCallback = (err: DnsErrnoException | null, address: string, family: number) => void;
export type LookupAllCallback = (err: DnsErrnoException | null, addresses: LookupAddress[]) => void;
export type ResolveCallback<T = ResolveResultValue> = (err: DnsErrnoException | null, records: T) => void;

export class QueryReqWrap {}
export class GetAddrInfoReqWrap {}
export class GetNameInfoReqWrap {}

// Constants（与 Node 对齐：getaddrinfo 的 AI_* 实际值；Node 没有 HINTS 导出）
export const ADDRCONFIG = 1024;
export const V4MAPPED = 2048;
export const ALL = 256;

let defaultResultOrder: ResultOrder = 'verbatim';

/**
 * Sets the default value of the `order` parameter used in `dns.lookup()`.
 */
export function setDefaultResultOrder(order: ResultOrder): void {
    if (order !== 'verbatim' && order !== 'ipv4first' && order !== 'ipv6first') {
        throw makeDnsError(
            `The argument 'dnsOrder' must be one of: 'verbatim', 'ipv4first', 'ipv6first'. Received ${_inspect(order)}`,
            'ERR_INVALID_ARG_VALUE',
            TypeError
        );
    }
    defaultResultOrder = order;
}

/**
 * Returns the default value of `order` parameter used in `dns.lookup()`.
 */
export function getDefaultResultOrder(): ResultOrder {
    return defaultResultOrder;
}

// --------------------------------------------------------------------------
// Error Helpers
// --------------------------------------------------------------------------

type ErrorCtor = ErrorConstructor | TypeErrorConstructor | RangeErrorConstructor;

function makeDnsError(
    message: string,
    code: string,
    Ctor: ErrorCtor = Error,
    syscall?: string,
    hostname?: string
): DnsErrnoException {
    const err: DnsErrnoException = new Ctor(message);
    err.code = code;
    if (syscall !== undefined) err.syscall = syscall;
    if (hostname !== undefined) err.hostname = hostname;
    return err;
}

function createError(code: string, message: string, hostname?: string): DnsErrnoException {
    return makeDnsError(`${code} ${message} ${hostname || ''}`, code, Error, undefined, hostname);
}

function toErrorObject(caught: object | string | number | boolean | null | undefined): Error {
    return caught instanceof Error ? caught : new Error(String(caught));
}

// --------------------------------------------------------------------------
// Node 兼容的参数校验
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

function _isIP(s: InspectableValue): number {
    if (typeof s !== 'string') return 0;
    if (_IPv4Reg.test(s)) return 4;
    if (_IPv6Reg.test(s)) return 6;
    return 0;
}

function _inspect(v: InspectableValue): string {
    return typeof v === 'string' ? `'${v}'` : String(v);
}

function _throwInvalidArgValue(name: string, value: InspectableValue): never {
    throw makeDnsError(
        `The argument '${name}' is invalid. Received ${_inspect(value)}`,
        'ERR_INVALID_ARG_VALUE',
        TypeError
    );
}

function _validatePort(port: InspectableValue): void {
    if ((typeof port !== 'number' && typeof port !== 'string') ||
        (typeof port === 'string' && port.trim().length === 0) ||
        +port !== (+port >>> 0) ||
        Number(port) > 0xFFFF) {
        throw makeDnsError(
            `Port should be >= 0 and < 65536. Received type ${typeof port} (${_inspect(port)}).`,
            'ERR_SOCKET_BAD_PORT',
            RangeError
        );
    }
}

function _validateLookupServiceInput(address: InspectableValue, port: InspectableValue): void {
    if (_isIP(address) === 0) {
        _throwInvalidArgValue('address', address);
    }
    _validatePort(port);
}

function _formatServerList(servers: string[]): string[] {
    return servers.map(s => {
        const out = s.replace(/^(?:udp|tcp):\/\//, '');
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

const NITRO_DNS_SCHEME_RE = /^(?:https?|tls|quic|tcp|udp):\/\/\S+$/i;

function _splitNitroDnsDomainPrefix(s: string): { domain: string | undefined; target: string } {
    if (!s.startsWith('/')) {
        return { domain: undefined, target: s };
    }
    const secondSlash = s.indexOf('/', 1);
    if (secondSlash <= 1) {
        return { domain: undefined, target: s };
    }
    return {
        domain: s.slice(1, secondSlash),
        target: s.slice(secondSlash + 1),
    };
}

function _isNitroDnsServerSpec(s: string): boolean {
    if (s === 'system') return true;
    const { domain, target } = _splitNitroDnsDomainPrefix(s);
    if (domain === undefined) {
        return s === 'system' || NITRO_DNS_SCHEME_RE.test(target);
    }
    if (domain.length === 0 || target.length === 0) return false;
    return target === 'system' || NITRO_DNS_SCHEME_RE.test(target);
}

function _validateServers(servers: InspectableValue): string[] {
    if (!Array.isArray(servers)) {
        throw makeDnsError(
            `The "servers" argument must be an instance of Array. Received ${servers === null ? 'null' : `type ${typeof servers} (${_inspect(servers)})`}`,
            'ERR_INVALID_ARG_TYPE',
            TypeError
        );
    }
    const out: string[] = [];
    for (const s of servers) {
        if (typeof s !== 'string') {
            throw makeDnsError(
                `The "servers[${out.length}]" property must be of type string. Received ${typeof s}`,
                'ERR_INVALID_ARG_TYPE',
                TypeError
            );
        }
        if (_isNitroDnsServerSpec(s)) {
            out.push(s);
            continue;
        }
        const { target } = _splitNitroDnsDomainPrefix(s);
        if (target.startsWith('[')) {
            const m = target.match(/^\[([^\]]+)\](?::(\d+))?$/);
            if (!m || _isIP(m[1]) !== 6 || (m[2] !== undefined && (Number(m[2]) <= 0 || Number(m[2]) > 65535))) {
                throw makeDnsError(`Invalid IP address: ${s}`, 'ERR_INVALID_IP_ADDRESS', TypeError);
            }
        } else if (target.includes(':') && _isIP(target) === 0) {
            const idx = target.lastIndexOf(':');
            const host = target.slice(0, idx);
            const portStr = target.slice(idx + 1);
            const portNum = Number(portStr);
            if (_isIP(host) !== 4 || !/^\d+$/.test(portStr) || portNum <= 0 || portNum > 65535) {
                throw makeDnsError(`Invalid IP address: ${s}`, 'ERR_INVALID_IP_ADDRESS', TypeError);
            }
        } else if (_isIP(target) === 0) {
            throw makeDnsError(`Invalid IP address: ${s}`, 'ERR_INVALID_IP_ADDRESS', TypeError);
        }
        out.push(s);
    }
    return out;
}

function _validateLookupFamily(options?: number | LookupOptions): void {
    if (typeof options === 'number') {
        if (options !== 0 && options !== 4 && options !== 6) {
            throw makeDnsError(
                `The argument 'family' must be one of: 0, 4, 6. Received ${_inspect(options)}`,
                'ERR_INVALID_ARG_VALUE',
                TypeError
            );
        }
    } else if (typeof options === 'object' && options !== null && options.family !== undefined) {
        if (options.family !== 0 && options.family !== 4 && options.family !== 6) {
            throw makeDnsError(
                `The property 'options.family' must be one of: 0, 4, 6. Received ${_inspect(options.family)}`,
                'ERR_INVALID_ARG_VALUE',
                TypeError
            );
        }
    }
}

// --------------------------------------------------------------------------
// Lookup
// --------------------------------------------------------------------------

export function lookup(hostname: string, callback: LookupOneCallback): GetAddrInfoReqWrap;
export function lookup(hostname: string, family: number, callback: LookupOneCallback): GetAddrInfoReqWrap;
export function lookup(hostname: string, options: LookupAllOptions, callback: LookupAllCallback): GetAddrInfoReqWrap;
export function lookup(hostname: string, options: LookupOneOptions, callback: LookupOneCallback): GetAddrInfoReqWrap;
export function lookup(hostname: string, options: LookupOptions, callback: LookupCallback): GetAddrInfoReqWrap;
export function lookup(
    hostname: string,
    options?: number | LookupOptions | LookupCallback | LookupOneCallback | LookupAllCallback,
    callback?: LookupCallback | LookupOneCallback | LookupAllCallback
): GetAddrInfoReqWrap {
    let cb: LookupCallback | undefined;
    let opts: LookupOptions = {};

    if (typeof options === 'function') {
        cb = options as LookupCallback;
    } else if (typeof options === 'number') {
        opts = { family: options };
        if (typeof callback === 'function') cb = callback as LookupCallback;
    } else if (typeof options === 'object' && options !== null) {
        opts = options;
        if (typeof callback === 'function') cb = callback as LookupCallback;
    } else if (typeof callback === 'function') {
        cb = callback as LookupCallback;
    }

    const family = opts.family ?? 0;
    if (family !== 0 && family !== 4 && family !== 6) {
        throw makeDnsError(
            `The property 'options.family' must be one of: 0, 4, 6. Received ${_inspect(family)}`,
            'ERR_INVALID_ARG_VALUE',
            TypeError
        );
    }

    const ipFamily = _isIP(hostname);
    if (ipFamily !== 0) {
        if (cb) {
            const fn = cb;
            setImmediate(() => {
                if (opts.all) {
                    fn(null, [{ address: hostname, family: ipFamily }]);
                } else {
                    fn(null, hostname, ipFamily);
                }
            });
        }
        return new GetAddrInfoReqWrap();
    }

    try {
        const resJson = NitroDnsModule.lookup(hostname, family);
        let ips: string[] = JSON.parse(resJson);

        if (!cb) return new GetAddrInfoReqWrap();
        const fn = cb;

        if (ips.length === 0) {
            setImmediate(() => fn(createError('ENOTFOUND', 'not found', hostname), '', 4));
            return new GetAddrInfoReqWrap();
        }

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
                return order === 'ipv4first' ? (aIsV4 ? -1 : 1) : (aIsV4 ? 1 : -1);
            });
        }

        if (opts.all) {
            const addresses: LookupAddress[] = ips.map(ip => ({
                address: ip,
                family: ip.includes(':') ? 6 : 4
            }));
            setImmediate(() => fn(null, addresses));
        } else {
            const ip = ips[0];
            setImmediate(() => fn(null, ip, ip.includes(':') ? 6 : 4));
        }
    } catch (caught) {
        if (cb) {
            const fn = cb;
            const msg = toErrorObject(caught as Error).message || 'lookup failed';
            setImmediate(() => fn(createError('EAI_AGAIN', msg, hostname), '', 4));
        }
    }
    return new GetAddrInfoReqWrap();
}

// --------------------------------------------------------------------------
// Lookup Service
// --------------------------------------------------------------------------

export function lookupService(address: string, port: number, callback: LookupServiceCallback): GetNameInfoReqWrap {
    if (arguments.length !== 3) {
        throw makeDnsError(
            'The "address", "port", and "callback" arguments must be specified',
            'ERR_MISSING_ARGS',
            TypeError
        );
    }
    _validateLookupServiceInput(address, port);
    if (typeof callback !== 'function') {
        throw makeDnsError(
            `Callback must be a function. Received ${_inspect(callback)}`,
            'ERR_INVALID_CALLBACK',
            TypeError
        );
    }
    const numericPort = +port;
    const done = trackRequest();
    NitroDnsModule.lookupService(address, numericPort).then(json => {
        try {
            const res: LookupServiceResult = JSON.parse(json);
            callback(null, res.hostname, res.service);
        } finally { done(); }
    }).catch(() => {
        try {
            const err = createError('ENOTFOUND', 'lookupService failed');
            callback(err, '', '');
        } finally { done(); }
    });
    return new GetNameInfoReqWrap();
}

// --------------------------------------------------------------------------
// Resolver Class
// --------------------------------------------------------------------------

const _resolverOptionsMap = new WeakMap<Resolver, ResolverConfigPayload>();
const _resolverServersMap = new WeakMap<Resolver, string[] | null>();
const _resolverHandleMap = new WeakMap<Resolver, NitroResolver>();

function _buildNitroResolver(options?: ResolverOptions, outConfig?: ResolverConfigPayload): NitroResolver {
    let configJson: string | undefined;
    if (typeof options === 'object' && options !== null) {
        const config: ResolverConfigPayload = {};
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

    constructor(...args: [ResolverOptions?]) {
        const options = args[0];
        const cfg: ResolverConfigPayload = {};
        this._handle = _buildNitroResolver(options, cfg);
        _resolverOptionsMap.set(this, cfg);
        _resolverServersMap.set(this, null);
        _resolverHandleMap.set(this, this._handle);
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
            _resolverHandleMap.set(this, this._handle);
        }
    }

    setLocalAddress(ipv4?: string, ipv6?: string): void {
        if (typeof ipv4 !== 'string') {
            throw makeDnsError(
                `The "ipv4" argument must be of type string. Received ${ipv4 === undefined ? 'undefined' : typeof ipv4}`,
                'ERR_INVALID_ARG_TYPE',
                TypeError
            );
        }
        if (_isIP(ipv4) !== 4) {
            throw makeDnsError('Invalid IP address.', 'ERR_INVALID_ARG_VALUE', TypeError);
        }
        if (ipv6 !== undefined && (typeof ipv6 !== 'string' || _isIP(ipv6) !== 6)) {
            throw makeDnsError('Invalid IP address.', 'ERR_INVALID_ARG_VALUE', TypeError);
        }
        this._handle.setLocalAddress(ipv4, ipv6 || '::0');
    }

    clearCache(): void {
        this._handle.clearCache();
    }

    resolve(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap;
    resolve<K extends ResourceRecordType>(hostname: string, rrtype: K, callback: ResolveCallback<ResolveRecordMap[K]>): QueryReqWrap;
    resolve(hostname: string, rrtype: string, callback: ResolveCallback): QueryReqWrap;
    resolve(hostname: string, rrtype: string | ResolveCallback<never> = 'A', callback?: ResolveCallback<never>): QueryReqWrap {
        return resolveDispatch(this._handle, hostname, rrtype, callback);
    }

    resolve4(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap;
    resolve4(hostname: string, options: ResolveWithTtlOptions, callback: ResolveCallback<RecordWithTtl[]>): QueryReqWrap;
    resolve4(hostname: string, options: ResolveOptions, callback: ResolveCallback<string[] | RecordWithTtl[]>): QueryReqWrap;
    resolve4(hostname: string, options?: ResolveOptions | ResolveCallback<string[]> | ResolveCallback<RecordWithTtl[]> | ResolveCallback<string[] | RecordWithTtl[]>, callback?: ResolveCallback<string[]> | ResolveCallback<RecordWithTtl[]> | ResolveCallback<string[] | RecordWithTtl[]>): QueryReqWrap {
        const cb = (callback || (typeof options === 'function' ? options : undefined)) as ResolveCallback<string[] | RecordWithTtl[]> | undefined;
        const opts: ResolveOptions = (typeof options === 'object' && options !== null) ? options : {};
        return resolveHelperIp(this._handle.resolveipv4.bind(this._handle), hostname, opts, cb, 'queryA');
    }

    resolve6(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap;
    resolve6(hostname: string, options: ResolveWithTtlOptions, callback: ResolveCallback<RecordWithTtl[]>): QueryReqWrap;
    resolve6(hostname: string, options: ResolveOptions, callback: ResolveCallback<string[] | RecordWithTtl[]>): QueryReqWrap;
    resolve6(hostname: string, options?: ResolveOptions | ResolveCallback<string[]> | ResolveCallback<RecordWithTtl[]> | ResolveCallback<string[] | RecordWithTtl[]>, callback?: ResolveCallback<string[]> | ResolveCallback<RecordWithTtl[]> | ResolveCallback<string[] | RecordWithTtl[]>): QueryReqWrap {
        const cb = (callback || (typeof options === 'function' ? options : undefined)) as ResolveCallback<string[] | RecordWithTtl[]> | undefined;
        const opts: ResolveOptions = (typeof options === 'object' && options !== null) ? options : {};
        return resolveHelperIp(this._handle.resolveipv6.bind(this._handle), hostname, opts, cb, 'queryAaaa');
    }

    resolveAny(hostname: string, callback: ResolveCallback<AnyRecord[]>): QueryReqWrap { return resolveHelper(this._handle.resolveAny.bind(this._handle), hostname, callback, 'queryAny'); }
    resolveCname(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap { return resolveHelper(this._handle.resolveCname.bind(this._handle), hostname, callback, 'queryCname'); }
    resolveMx(hostname: string, callback: ResolveCallback<MxRecord[]>): QueryReqWrap { return resolveHelper(this._handle.resolveMx.bind(this._handle), hostname, callback, 'queryMx'); }
    resolveNaptr(hostname: string, callback: ResolveCallback<NaptrRecord[]>): QueryReqWrap { return resolveHelper(this._handle.resolveNaptr.bind(this._handle), hostname, callback, 'queryNaptr'); }
    resolveNs(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap { return resolveHelper(this._handle.resolveNs.bind(this._handle), hostname, callback, 'queryNs'); }
    resolvePtr(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap { return resolveHelper(this._handle.resolvePtr.bind(this._handle), hostname, callback, 'queryPtr'); }
    resolveSoa(hostname: string, callback: ResolveCallback<SoaRecord>): QueryReqWrap { return resolveHelper(this._handle.resolveSoa.bind(this._handle), hostname, callback, 'querySoa'); }
    resolveSrv(hostname: string, callback: ResolveCallback<SrvRecord[]>): QueryReqWrap { return resolveHelper(this._handle.resolveSrv.bind(this._handle), hostname, callback, 'querySrv'); }
    resolveCaa(hostname: string, callback: ResolveCallback<CaaRecord[]>): QueryReqWrap { return resolveHelper(this._handle.resolveCaa.bind(this._handle), hostname, callback, 'queryCaa'); }
    resolveTxt(hostname: string, callback: ResolveCallback<string[][]>): QueryReqWrap { return resolveHelper(this._handle.resolveTxt.bind(this._handle), hostname, callback, 'queryTxt'); }
    resolveTlsa(hostname: string, callback: ResolveCallback<TlsaRecord[]>): QueryReqWrap { return resolveHelper(this._handle.resolveTlsa.bind(this._handle), hostname, callback, 'queryTlsa'); }

    reverse(ip: string, callback: ResolveCallback<string[]>): QueryReqWrap {
        if (_isIP(ip) === 0) {
            throw makeDnsError(`getHostByAddr EINVAL ${ip}`, 'EINVAL', Error, 'getHostByAddr', ip);
        }
        return resolveHelper(this._handle.reverse.bind(this._handle), ip, callback, 'getHostByAddr');
    }
}

// --------------------------------------------------------------------------
// Global Functions
// --------------------------------------------------------------------------

let _globalServersOverride: string[] | null = null;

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
// Request Tracking & Error Normalization
// --------------------------------------------------------------------------

function normalizeDnsError(err: DnsErrnoException, syscall: string = 'queryA', hostname: string = ''): DnsErrnoException {
    if (!err.code && typeof err.message === 'string') {
        const msg = err.message;
        if (/NXDOMAIN|not found|Non-Existent/i.test(msg)) {
            err.code = 'ENOTFOUND';
        } else if (/no record found/i.test(msg)) {
            err.code = syscall === 'getHostByAddr' ? 'ENOTFOUND' : 'ENODATA';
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

// --------------------------------------------------------------------------
// Resolve Helpers
// --------------------------------------------------------------------------

function stripTrailingDot(s: string): string {
    if (s === '.') return '';
    return s.endsWith('.') ? s.slice(0, -1) : s;
}

function normalizeAnyItem(item: any): any {
    if (!item || typeof item !== 'object') return item;
    const t = item.type;
    if (t === 'A' || t === 'AAAA') {
        return { type: t, address: item.address, ttl: item.ttl };
    }
    if (t === 'TXT') {
        return { type: 'TXT', entries: item.entries };
    }
    if (t === 'MX') {
        return { type: 'MX', exchange: stripTrailingDot(String(item.exchange ?? '')), priority: item.priority };
    }
    if (t === 'NS' || t === 'CNAME' || t === 'PTR') {
        return { type: t, value: stripTrailingDot(String(item.value ?? '')) };
    }
    if (t === 'SRV') {
        return { type: 'SRV', name: stripTrailingDot(String(item.name ?? '')), port: item.port, priority: item.priority, weight: item.weight };
    }
    if (t === 'SOA') {
        return {
            type: 'SOA',
            nsname: stripTrailingDot(String(item.nsname ?? '')),
            hostmaster: stripTrailingDot(String(item.hostmaster ?? '')),
            serial: item.serial,
            refresh: item.refresh,
            retry: item.retry,
            expire: item.expire,
            minttl: item.minttl,
        };
    }
    if (t === 'CAA') {
        const out: any = { type: 'CAA', critical: item.critical };
        if (item.issue_option) out[item.issue_option] = item.value;
        return out;
    }
    if (t === 'NAPTR') {
        return {
            type: 'NAPTR',
            flags: item.flags,
            service: item.service ?? item.services ?? '',
            regexp: item.regexp,
            replacement: stripTrailingDot(String(item.replacement ?? '')),
            order: item.order,
            preference: item.preference,
        };
    }
    return item;
}

function normalizeDnsData(syscall: string, data: any): any {
    if (data === null || data === undefined) return data;
    if (syscall === 'queryCname' || syscall === 'queryNs' || syscall === 'queryPtr') {
        return Array.isArray(data) ? data.map((s: any) => typeof s === 'string' ? stripTrailingDot(s) : s) : data;
    }
    if (syscall === 'queryMx' && Array.isArray(data)) {
        return data.map((item: any) => ({
            exchange: stripTrailingDot(String(item.exchange ?? '')),
            priority: item.priority,
        }));
    }
    if (syscall === 'querySrv' && Array.isArray(data)) {
        return data.map((item: any) => ({
            name: stripTrailingDot(String(item.name ?? '')),
            port: item.port,
            priority: item.priority,
            weight: item.weight,
        }));
    }
    if (syscall === 'querySoa' && typeof data === 'object') {
        return {
            nsname: stripTrailingDot(String(data.nsname ?? '')),
            hostmaster: stripTrailingDot(String(data.hostmaster ?? '')),
            serial: data.serial,
            refresh: data.refresh,
            retry: data.retry,
            expire: data.expire,
            minttl: data.minttl,
        };
    }
    if (syscall === 'queryCaa' && Array.isArray(data)) {
        return data.map((item: any) => {
            const out: any = { critical: item.critical };
            if (item.issue_option) out[item.issue_option] = item.value;
            else {
                for (const k of Object.keys(item)) {
                    if (k !== 'ttl') out[k] = item[k];
                }
            }
            return out;
        });
    }
    if (syscall === 'queryNaptr' && Array.isArray(data)) {
        return data.map((item: any) => ({
            flags: item.flags,
            service: item.service ?? item.services ?? '',
            regexp: item.regexp,
            replacement: stripTrailingDot(String(item.replacement ?? '')),
            order: item.order,
            preference: item.preference,
        }));
    }
    if (syscall === 'queryAny' && Array.isArray(data)) {
        return data.map(normalizeAnyItem);
    }
    return data;
}

function resolveHelper<T>(
    promiseCall: (host: string) => Promise<string>,
    hostname: string,
    callback?: ResolveCallback<T>,
    syscall: string = 'query'
): QueryReqWrap {
    if (!callback) return new QueryReqWrap();
    const p = promiseCall(hostname);
    const done = trackRequest();
    p.then(json => {
        try {
            const data: T = normalizeDnsData(syscall, JSON.parse(json));
            callback(null, data);
        } finally { done(); }
    }).catch((caught: Error) => {
        try { callback(normalizeDnsError(toErrorObject(caught), syscall, hostname), null as never); } finally { done(); }
    });
    return new QueryReqWrap();
}

function resolveHelperIp(
    promiseCall: (host: string) => Promise<string>,
    hostname: string,
    options: ResolveOptions,
    callback?: ResolveCallback<string[] | RecordWithTtl[]>,
    syscall: string = 'queryA'
): QueryReqWrap {
    if (!callback) return new QueryReqWrap();
    const p = promiseCall(hostname);
    const done = trackRequest();
    p.then(json => {
        try {
            const data: RawIpRecord[] = JSON.parse(json);
            if (options.ttl) {
                const result: RecordWithTtl[] = data.map(d => ({ address: d.address, ttl: d.ttl }));
                callback(null, result);
            } else {
                const result: string[] = data.map(d => d.address);
                callback(null, result);
            }
        } finally { done(); }
    }).catch((caught: Error) => {
        try { callback(normalizeDnsError(toErrorObject(caught), syscall, hostname), null as never); } finally { done(); }
    });
    return new QueryReqWrap();
}

const RRTYPE_SYSCALL: Record<ResourceRecordType, string> = {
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

function isResourceRecordType(value: string): value is ResourceRecordType {
    return Object.prototype.hasOwnProperty.call(RRTYPE_SYSCALL, value);
}

function resolveDispatch(
    resolver: NitroDns | NitroResolver,
    hostname: string,
    rrtype: string | ResolveCallback<never>,
    callback?: ResolveCallback<never>
): QueryReqWrap {
    let type: ResourceRecordType = 'A';
    let cb: ResolveCallback<never> | undefined = callback;
    if (typeof rrtype === 'function') {
        cb = rrtype;
    } else if (rrtype !== undefined) {
        if (typeof rrtype !== 'string' || !isResourceRecordType(rrtype)) {
            throw makeDnsError(
                `The argument 'rrtype' is invalid. Received ${_inspect(rrtype)}`,
                'ERR_INVALID_ARG_VALUE',
                TypeError
            );
        }
        type = rrtype;
    }

    let p: Promise<string>;
    const syscall = RRTYPE_SYSCALL[type];

    switch (type) {
        case 'A':
            p = 'resolve4' in resolver ? resolver.resolve4(hostname) : resolver.resolveipv4(hostname);
            break;
        case 'AAAA':
            p = 'resolve6' in resolver ? resolver.resolve6(hostname) : resolver.resolveipv6(hostname);
            break;
        case 'ANY': p = resolver.resolveAny(hostname); break;
        case 'CNAME': p = resolver.resolveCname(hostname); break;
        case 'MX': p = resolver.resolveMx(hostname); break;
        case 'NAPTR': p = resolver.resolveNaptr(hostname); break;
        case 'NS': p = resolver.resolveNs(hostname); break;
        case 'PTR': p = resolver.resolvePtr(hostname); break;
        case 'SOA': p = resolver.resolveSoa(hostname); break;
        case 'SRV': p = resolver.resolveSrv(hostname); break;
        case 'TXT': p = resolver.resolveTxt(hostname); break;
        case 'CAA': p = resolver.resolveCaa(hostname); break;
        case 'TLSA': p = resolver.resolveTlsa(hostname); break;
    }

    if (cb) {
        const fn = cb;
        const done = trackRequest();
        p.then(s => {
            try {
                const parsed: ResolveResultValue | RawIpRecord[] = JSON.parse(s);
                let res: ResolveResultValue;
                if ((type === 'A' || type === 'AAAA') && Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'object' && parsed[0] !== null && 'address' in parsed[0]) {
                    res = (parsed as RawIpRecord[]).map(item => item.address);
                } else {
                    res = normalizeDnsData(syscall, parsed) as ResolveResultValue;
                }
                fn(null, res as never);
            } finally { done(); }
        }).catch((caught: Error) => {
            try { fn(normalizeDnsError(toErrorObject(caught), syscall, hostname), null as never); } finally { done(); }
        });
    }
    return new QueryReqWrap();
}

export function resolve(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap;
export function resolve<K extends ResourceRecordType>(hostname: string, rrtype: K, callback: ResolveCallback<ResolveRecordMap[K]>): QueryReqWrap;
export function resolve(hostname: string, rrtype: string, callback: ResolveCallback): QueryReqWrap;
export function resolve(hostname: string, rrtype: string | ResolveCallback<never> = 'A', callback?: ResolveCallback<never>): QueryReqWrap {
    return resolveDispatch(NitroDnsModule, hostname, rrtype, callback);
}

export function resolve4(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap;
export function resolve4(hostname: string, options: ResolveWithTtlOptions, callback: ResolveCallback<RecordWithTtl[]>): QueryReqWrap;
export function resolve4(hostname: string, options: ResolveOptions, callback: ResolveCallback<string[] | RecordWithTtl[]>): QueryReqWrap;
export function resolve4(hostname: string, options?: ResolveOptions | ResolveCallback<string[]> | ResolveCallback<RecordWithTtl[]> | ResolveCallback<string[] | RecordWithTtl[]>, callback?: ResolveCallback<string[]> | ResolveCallback<RecordWithTtl[]> | ResolveCallback<string[] | RecordWithTtl[]>): QueryReqWrap {
    const cb = (callback || (typeof options === 'function' ? options : undefined)) as ResolveCallback<string[] | RecordWithTtl[]> | undefined;
    const opts: ResolveOptions = (typeof options === 'object' && options !== null) ? options : {};
    return resolveHelperIp(NitroDnsModule.resolve4.bind(NitroDnsModule), hostname, opts, cb, 'queryA');
}

export function resolve6(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap;
export function resolve6(hostname: string, options: ResolveWithTtlOptions, callback: ResolveCallback<RecordWithTtl[]>): QueryReqWrap;
export function resolve6(hostname: string, options: ResolveOptions, callback: ResolveCallback<string[] | RecordWithTtl[]>): QueryReqWrap;
export function resolve6(hostname: string, options?: ResolveOptions | ResolveCallback<string[]> | ResolveCallback<RecordWithTtl[]> | ResolveCallback<string[] | RecordWithTtl[]>, callback?: ResolveCallback<string[]> | ResolveCallback<RecordWithTtl[]> | ResolveCallback<string[] | RecordWithTtl[]>): QueryReqWrap {
    const cb = (callback || (typeof options === 'function' ? options : undefined)) as ResolveCallback<string[] | RecordWithTtl[]> | undefined;
    const opts: ResolveOptions = (typeof options === 'object' && options !== null) ? options : {};
    return resolveHelperIp(NitroDnsModule.resolve6.bind(NitroDnsModule), hostname, opts, cb, 'queryAaaa');
}

export function resolveAny(hostname: string, callback: ResolveCallback<AnyRecord[]>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolveAny.bind(NitroDnsModule), hostname, callback, 'queryAny'); }
export function resolveCname(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolveCname.bind(NitroDnsModule), hostname, callback, 'queryCname'); }
export function resolveMx(hostname: string, callback: ResolveCallback<MxRecord[]>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolveMx.bind(NitroDnsModule), hostname, callback, 'queryMx'); }
export function resolveNaptr(hostname: string, callback: ResolveCallback<NaptrRecord[]>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolveNaptr.bind(NitroDnsModule), hostname, callback, 'queryNaptr'); }
export function resolveNs(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolveNs.bind(NitroDnsModule), hostname, callback, 'queryNs'); }
export function resolvePtr(hostname: string, callback: ResolveCallback<string[]>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolvePtr.bind(NitroDnsModule), hostname, callback, 'queryPtr'); }
export function resolveSoa(hostname: string, callback: ResolveCallback<SoaRecord>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolveSoa.bind(NitroDnsModule), hostname, callback, 'querySoa'); }
export function resolveSrv(hostname: string, callback: ResolveCallback<SrvRecord[]>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolveSrv.bind(NitroDnsModule), hostname, callback, 'querySrv'); }
export function resolveCaa(hostname: string, callback: ResolveCallback<CaaRecord[]>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolveCaa.bind(NitroDnsModule), hostname, callback, 'queryCaa'); }
export function resolveTxt(hostname: string, callback: ResolveCallback<string[][]>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolveTxt.bind(NitroDnsModule), hostname, callback, 'queryTxt'); }
export function resolveTlsa(hostname: string, callback: ResolveCallback<TlsaRecord[]>): QueryReqWrap { return resolveHelper(NitroDnsModule.resolveTlsa.bind(NitroDnsModule), hostname, callback, 'queryTlsa'); }

export function reverse(ip: string, callback: ResolveCallback<string[]>): QueryReqWrap {
    if (_isIP(ip) === 0) {
        throw makeDnsError(`getHostByAddr EINVAL ${ip}`, 'EINVAL', Error, 'getHostByAddr', ip);
    }
    return resolveHelper(NitroDnsModule.reverse.bind(NitroDnsModule), ip, callback, 'getHostByAddr');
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

async function handlePromise<T>(fn: (h: string) => Promise<string>, host: string, syscall: string = 'query'): Promise<T> {
    const done = trackRequest();
    try {
        return JSON.parse(await fn(host)) as T;
    } catch (caught) {
        throw normalizeDnsError(toErrorObject(caught as Error), syscall, host);
    } finally { done(); }
}

async function handlePromiseIp(fn: (h: string) => Promise<string>, host: string, options?: ResolveOptions, syscall: string = 'queryA'): Promise<string[] | RecordWithTtl[]> {
    const done = trackRequest();
    try {
        const json = await fn(host);
        const data: RawIpRecord[] = JSON.parse(json);
        if (options && options.ttl) {
            return data.map(d => ({ address: d.address, ttl: d.ttl }));
        }
        return data.map(d => d.address);
    } catch (caught) {
        throw normalizeDnsError(toErrorObject(caught as Error), syscall, host);
    } finally { done(); }
}

const _promiseResolverMap = new WeakMap<ResolverPromises, Resolver>();

export class ResolverPromises {
    constructor(...args: [(Resolver | ResolverOptions)?]) {
        const resolverOrOptions = args[0];
        const r = resolverOrOptions instanceof Resolver
            ? resolverOrOptions
            : new Resolver(resolverOrOptions);
        _promiseResolverMap.set(this, r);
    }

    getServers(): string[] { return _promiseResolverMap.get(this)!.getServers(); }
    setServers(s: string[]): void { _promiseResolverMap.get(this)!.setServers(s); }
    setLocalAddress(ipv4?: string, ipv6?: string): void { _promiseResolverMap.get(this)!.setLocalAddress(ipv4, ipv6); }
    cancel(): void { _promiseResolverMap.get(this)!.cancel(); }
    clearCache(): void { _promiseResolverMap.get(this)!.clearCache(); }

    resolve(hostname: string): Promise<string[]>;
    resolve<K extends ResourceRecordType>(hostname: string, rrtype: K): Promise<ResolveRecordMap[K]>;
    resolve(hostname: string, rrtype?: string): Promise<ResolveResultValue>;
    resolve(hostname: string, rrtype: string = 'A'): Promise<ResolveResultValue> {
        if (rrtype !== undefined && (typeof rrtype !== 'string' || !isResourceRecordType(rrtype))) {
            throw makeDnsError(
                `The argument 'rrtype' is invalid. Received ${_inspect(rrtype)}`,
                'ERR_INVALID_ARG_VALUE',
                TypeError
            );
        }
        const r = _promiseResolverMap.get(this)!;
        return new Promise((res, rej) => r.resolve(hostname, rrtype, (e, d) => e ? rej(e) : res(d)));
    }

    resolve4(hostname: string): Promise<string[]>;
    resolve4(hostname: string, options: ResolveWithTtlOptions): Promise<RecordWithTtl[]>;
    resolve4(hostname: string, options?: ResolveOptions): Promise<string[] | RecordWithTtl[]>;
    resolve4(hostname: string, options?: ResolveOptions): Promise<string[] | RecordWithTtl[]> {
        const handle = _resolverHandleMap.get(_promiseResolverMap.get(this)!)!;
        return handlePromiseIp((h) => handle.resolveipv4(h), hostname, options, 'queryA');
    }

    resolve6(hostname: string): Promise<string[]>;
    resolve6(hostname: string, options: ResolveWithTtlOptions): Promise<RecordWithTtl[]>;
    resolve6(hostname: string, options?: ResolveOptions): Promise<string[] | RecordWithTtl[]>;
    resolve6(hostname: string, options?: ResolveOptions): Promise<string[] | RecordWithTtl[]> {
        const handle = _resolverHandleMap.get(_promiseResolverMap.get(this)!)!;
        return handlePromiseIp((h) => handle.resolveipv6(h), hostname, options, 'queryAaaa');
    }

    resolveAny(hostname: string): Promise<AnyRecord[]> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveAny(hostname, (e, d) => e ? rej(e) : res(d))); }
    resolveCname(hostname: string): Promise<string[]> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveCname(hostname, (e, d) => e ? rej(e) : res(d))); }
    resolveMx(hostname: string): Promise<MxRecord[]> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveMx(hostname, (e, d) => e ? rej(e) : res(d))); }
    resolveNaptr(hostname: string): Promise<NaptrRecord[]> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveNaptr(hostname, (e, d) => e ? rej(e) : res(d))); }
    resolveNs(hostname: string): Promise<string[]> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveNs(hostname, (e, d) => e ? rej(e) : res(d))); }
    resolvePtr(hostname: string): Promise<string[]> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolvePtr(hostname, (e, d) => e ? rej(e) : res(d))); }
    resolveSoa(hostname: string): Promise<SoaRecord> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveSoa(hostname, (e, d) => e ? rej(e) : res(d))); }
    resolveSrv(hostname: string): Promise<SrvRecord[]> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveSrv(hostname, (e, d) => e ? rej(e) : res(d))); }
    resolveCaa(hostname: string): Promise<CaaRecord[]> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveCaa(hostname, (e, d) => e ? rej(e) : res(d))); }
    resolveTxt(hostname: string): Promise<string[][]> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveTxt(hostname, (e, d) => e ? rej(e) : res(d))); }
    resolveTlsa(hostname: string): Promise<TlsaRecord[]> { const r = _promiseResolverMap.get(this)!; return new Promise((res, rej) => r.resolveTlsa(hostname, (e, d) => e ? rej(e) : res(d))); }

    reverse(ip: string): Promise<string[]> {
        if (_isIP(ip) === 0) {
            return Promise.reject(makeDnsError(`getHostByAddr EINVAL ${ip}`, 'EINVAL', Error, 'getHostByAddr', ip));
        }
        const r = _promiseResolverMap.get(this)!;
        return new Promise((res, rej) => r.reverse(ip, (e, d) => e ? rej(e) : res(d)));
    }
}

function lookupPromise(hostname: string, family?: number): Promise<LookupAddress>;
function lookupPromise(hostname: string, options: LookupAllOptions): Promise<LookupAddress[]>;
function lookupPromise(hostname: string, options: LookupOneOptions): Promise<LookupAddress>;
function lookupPromise(hostname: string, options?: number | LookupOptions): Promise<LookupAddress | LookupAddress[]>;
function lookupPromise(hostname: string, options?: number | LookupOptions): Promise<LookupAddress | LookupAddress[]> {
    _validateLookupFamily(options);
    return new Promise((res, rej) => {
        const cb: LookupCallback = (err, address, family) => {
            if (err) return rej(err);
            if (Array.isArray(address)) {
                return res(address);
            }
            return res({ address, family: family ?? 4 });
        };
        lookup(hostname, (options ?? {}) as LookupOptions, cb);
    });
}

function resolvePromise(hostname: string): Promise<string[]>;
function resolvePromise<K extends ResourceRecordType>(hostname: string, rrtype: K): Promise<ResolveRecordMap[K]>;
function resolvePromise(hostname: string, rrtype?: string): Promise<ResolveResultValue>;
function resolvePromise(hostname: string, rrtype: string = 'A'): Promise<ResolveResultValue> {
    if (rrtype !== undefined && (typeof rrtype !== 'string' || !isResourceRecordType(rrtype))) {
        throw makeDnsError(
            `The argument 'rrtype' is invalid. Received ${_inspect(rrtype)}`,
            'ERR_INVALID_ARG_VALUE',
            TypeError
        );
    }
    return new Promise((res, rej) => resolve(hostname, rrtype, (e, d) => e ? rej(e) : res(d)));
}

function resolve4Promise(hostname: string): Promise<string[]>;
function resolve4Promise(hostname: string, options: ResolveWithTtlOptions): Promise<RecordWithTtl[]>;
function resolve4Promise(hostname: string, options?: ResolveOptions): Promise<string[] | RecordWithTtl[]>;
function resolve4Promise(hostname: string, options?: ResolveOptions): Promise<string[] | RecordWithTtl[]> {
    return new Promise((res, rej) => resolve4(hostname, options || {}, (e, d) => e ? rej(e) : res(d)));
}

function resolve6Promise(hostname: string): Promise<string[]>;
function resolve6Promise(hostname: string, options: ResolveWithTtlOptions): Promise<RecordWithTtl[]>;
function resolve6Promise(hostname: string, options?: ResolveOptions): Promise<string[] | RecordWithTtl[]>;
function resolve6Promise(hostname: string, options?: ResolveOptions): Promise<string[] | RecordWithTtl[]> {
    return new Promise((res, rej) => resolve6(hostname, options || {}, (e, d) => e ? rej(e) : res(d)));
}

export const promises = {
    getDefaultResultOrder,
    setDefaultResultOrder,
    getServers,
    setServers,
    lookup: lookupPromise,
    lookupService: (address: string, port: number): Promise<LookupServiceResult> => {
        _validateLookupServiceInput(address, port);
        return new Promise((res, rej) => {
            lookupService(address, +port, (err, hostname, service) => err ? rej(err) : res({ hostname, service }));
        });
    },
    resolve: resolvePromise,
    resolve4: resolve4Promise,
    resolve6: resolve6Promise,
    resolveAny: (hostname: string): Promise<AnyRecord[]> => handlePromise<AnyRecord[]>(NitroDnsModule.resolveAny.bind(NitroDnsModule), hostname, 'queryAny'),
    resolveCname: (hostname: string): Promise<string[]> => handlePromise<string[]>(NitroDnsModule.resolveCname.bind(NitroDnsModule), hostname, 'queryCname'),
    resolveMx: (hostname: string): Promise<MxRecord[]> => handlePromise<MxRecord[]>(NitroDnsModule.resolveMx.bind(NitroDnsModule), hostname, 'queryMx'),
    resolveNaptr: (hostname: string): Promise<NaptrRecord[]> => handlePromise<NaptrRecord[]>(NitroDnsModule.resolveNaptr.bind(NitroDnsModule), hostname, 'queryNaptr'),
    resolveNs: (hostname: string): Promise<string[]> => handlePromise<string[]>(NitroDnsModule.resolveNs.bind(NitroDnsModule), hostname, 'queryNs'),
    resolvePtr: (hostname: string): Promise<string[]> => handlePromise<string[]>(NitroDnsModule.resolvePtr.bind(NitroDnsModule), hostname, 'queryPtr'),
    resolveSoa: (hostname: string): Promise<SoaRecord> => handlePromise<SoaRecord>(NitroDnsModule.resolveSoa.bind(NitroDnsModule), hostname, 'querySoa'),
    resolveSrv: (hostname: string): Promise<SrvRecord[]> => handlePromise<SrvRecord[]>(NitroDnsModule.resolveSrv.bind(NitroDnsModule), hostname, 'querySrv'),
    resolveCaa: (hostname: string): Promise<CaaRecord[]> => handlePromise<CaaRecord[]>(NitroDnsModule.resolveCaa.bind(NitroDnsModule), hostname, 'queryCaa'),
    resolveTxt: (hostname: string): Promise<string[][]> => handlePromise<string[][]>(NitroDnsModule.resolveTxt.bind(NitroDnsModule), hostname, 'queryTxt'),
    resolveTlsa: (hostname: string): Promise<TlsaRecord[]> => handlePromise<TlsaRecord[]>(NitroDnsModule.resolveTlsa.bind(NitroDnsModule), hostname, 'queryTlsa'),
    reverse: async (ip: string): Promise<string[]> => {
        if (_isIP(ip) === 0) {
            throw makeDnsError(`getHostByAddr EINVAL ${ip}`, 'EINVAL', Error, 'getHostByAddr', ip);
        }
        return handlePromise<string[]>(NitroDnsModule.reverse.bind(NitroDnsModule), ip, 'getHostByAddr');
    },

    clearCache: async (): Promise<void> => NitroDnsModule.clearCache(),
    setCacheSize: async (size: number): Promise<void> => NitroDnsModule.setCacheSize(size),
    setCachePolicy: async (policy: CachePolicy, staleTtl: number = 3600): Promise<void> => NitroDnsModule.setCachePolicy(policy, staleTtl),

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
