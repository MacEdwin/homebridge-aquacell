import type { API, Logging, PlatformAccessory } from 'homebridge';
import { SENSOR_DEFINITIONS } from './sensors';
import { PLATFORM_NAME, PLUGIN_NAME } from './settings';
import type { SensorDefinition, SoftenerDevice } from './types';
export declare class AquaCellAccessory {
    private readonly api;
    private readonly log;
    private readonly accessory;
    private readonly definition;
    private readonly service;
    private device?;
    private lowSaltThreshold;
    constructor(api: API, log: Logging, accessory: PlatformAccessory, definition: SensorDefinition);
    getAccessory(): PlatformAccessory;
    setLowSaltThreshold(threshold: number): void;
    update(device: SoftenerDevice): void;
    private createService;
    private bindHandlers;
    private getNumberValue;
    private getBooleanValue;
    private toLightLevel;
}
export declare function buildAccessoryName(platformName: string, sensorName: string): string;
export declare function accessoryContextId(sensorId: string): string;
export { PLUGIN_NAME, PLATFORM_NAME, SENSOR_DEFINITIONS };
//# sourceMappingURL=accessory.d.ts.map