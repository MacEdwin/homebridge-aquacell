import type { API, DynamicPlatformPlugin, Logging, PlatformAccessory, PlatformConfig } from 'homebridge';
import type { AquaCellPlatformConfig } from './types';
export declare class AquaCellPlatform implements DynamicPlatformPlugin {
    private readonly log;
    private readonly config;
    private readonly api;
    private readonly handlers;
    private readonly apiClient;
    private pollTimer?;
    private softenerDsn?;
    private readonly pollIntervalMs;
    private readonly lowSaltThreshold;
    constructor(log: Logging, config: PlatformConfig & AquaCellPlatformConfig, api: API);
    configureAccessory(accessory: PlatformAccessory): void;
    private start;
    private ensureSoftener;
    private discoverDevices;
    private poll;
    private formatError;
}
//# sourceMappingURL=platform.d.ts.map