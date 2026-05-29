import type { SensorDefinition, SoftenerDevice } from './types';
export declare const SENSOR_DEFINITIONS: SensorDefinition[];
export declare function readSensorValue(definition: SensorDefinition, device: SoftenerDevice, lowSaltThreshold: number): number | boolean | undefined;
//# sourceMappingURL=sensors.d.ts.map