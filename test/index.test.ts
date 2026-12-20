
import { setServers } from '../src/index';

// Mock NitroModules
const mockNitroDns = {
    setServers: jest.fn(),
};

jest.mock('react-native-nitro-modules', () => ({
    NitroModules: {
        createHybridObject: () => mockNitroDns
    }
}));

describe('NitroDns JS API', () => {
    it('should correctly stringify servers in setServers', () => {
        const servers = ['tcp://8.8.8.8', 'udp://1.1.1.1'];
        setServers(servers);
        expect(mockNitroDns.setServers).toHaveBeenCalledWith(JSON.stringify(servers));
    });

    it('should handle IPv6 with protocol', () => {
        const servers = ['tcp://[::1]'];
        setServers(servers);
        expect(mockNitroDns.setServers).toHaveBeenCalledWith(JSON.stringify(servers));
    });

    it('should accept split-DNS specs with bare IP and DoH custom paths', () => {
        const servers = [
            '/google.com/8.8.8.8',
            '/corp/10.0.0.1:5353',
            '/ipv6/[2001:4860:4860::8888]',
            '/corp/https://10.0.0.1/custom-dns-query',
            '/local/system',
        ];
        setServers(servers);
        expect(mockNitroDns.setServers).toHaveBeenCalledWith(JSON.stringify(servers));
    });

    it('should reject invalid split-DNS targets', () => {
        expect(() => setServers(['/corp/not-an-ip'])).toThrow('Invalid IP address: /corp/not-an-ip');
    });
});
