import type { SensorDefinition, SoftenerDevice } from './types';

export const SENSOR_DEFINITIONS: SensorDefinition[] = [
  { id: 'salt-left', name: 'Zout links', kind: 'humidity', field: 'leftPercent' },
  { id: 'salt-right', name: 'Zout rechts', kind: 'humidity', field: 'rightPercent' },
  { id: 'days-left', name: 'Dagen zout resterend', kind: 'days', field: 'daysLeft' },
  { id: 'salt-low-left', name: 'Zout OK links', kind: 'contact', field: 'saltOkLeft' },
  { id: 'salt-low-right', name: 'Zout OK rechts', kind: 'contact', field: 'saltOkRight' },
  { id: 'battery', name: 'i-Lid batterij', kind: 'battery', field: 'battery' },
  { id: 'lid', name: 'i-Lid dicht', kind: 'contact', field: 'lidInPlace' },
];

export function readSensorValue(
  definition: SensorDefinition,
  device: SoftenerDevice,
  lowSaltThreshold: number,
): number | boolean | undefined {
  switch (definition.field) {
    case 'leftPercent':
      return device.salt.leftPercent;
    case 'rightPercent':
      return device.salt.rightPercent;
    case 'daysLeft':
      return device.salt.daysLeft;
    case 'saltOkLeft':
      return device.salt.leftPercent > lowSaltThreshold;
    case 'saltOkRight':
      return device.salt.rightPercent > lowSaltThreshold;
    case 'battery':
      return device.battery;
    case 'lidInPlace':
      return device.lidInPlace;
    default:
      return undefined;
  }
}
