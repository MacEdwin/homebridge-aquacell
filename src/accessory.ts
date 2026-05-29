import type { API, Logging, PlatformAccessory, Service } from 'homebridge';

import { readSensorValue, SENSOR_DEFINITIONS } from './sensors';
import { PLATFORM_NAME, PLUGIN_NAME } from './settings';
import type { SensorDefinition, SoftenerDevice } from './types';

export class AquaCellAccessory {
  private readonly service: Service;
  private device?: SoftenerDevice;
  private lowSaltThreshold = 15;

  constructor(
    private readonly api: API,
    private readonly log: Logging,
    private readonly accessory: PlatformAccessory,
    private readonly definition: SensorDefinition,
  ) {
    this.service = this.createService();
    if (!this.accessory.services.some((service) => service.UUID === this.service.UUID)) {
      this.accessory.addService(this.service);
    }
    this.bindHandlers();
  }

  getAccessory(): PlatformAccessory {
    return this.accessory;
  }

  setLowSaltThreshold(threshold: number): void {
    this.lowSaltThreshold = threshold;
  }

  update(device: SoftenerDevice): void {
    this.device = device;
    const value = readSensorValue(this.definition, device, this.lowSaltThreshold);
    if (value === undefined) {
      return;
    }

    const { Characteristic } = this.api.hap;

    switch (this.definition.kind) {
      case 'humidity':
        this.service.updateCharacteristic(
          Characteristic.CurrentRelativeHumidity,
          Math.min(100, Math.max(0, value as number)),
        );
        break;
      case 'days':
        this.service.updateCharacteristic(
          Characteristic.CurrentAmbientLightLevel,
          this.toLightLevel(value as number),
        );
        break;
      case 'battery':
        this.service.updateCharacteristic(Characteristic.BatteryLevel, Math.min(100, value as number));
        this.service.updateCharacteristic(
          Characteristic.StatusLowBattery,
          (value as number) <= 20
            ? Characteristic.StatusLowBattery.BATTERY_LEVEL_LOW
            : Characteristic.StatusLowBattery.BATTERY_LEVEL_NORMAL,
        );
        break;
      case 'contact':
        this.service.updateCharacteristic(
          Characteristic.ContactSensorState,
          (value as boolean)
            ? Characteristic.ContactSensorState.CONTACT_DETECTED
            : Characteristic.ContactSensorState.CONTACT_NOT_DETECTED,
        );
        break;
    }
  }

  private createService(): Service {
    const { Service } = this.api.hap;
    switch (this.definition.kind) {
      case 'humidity': {
        const existing = this.accessory.getService(Service.HumiditySensor);
        return existing ?? new Service.HumiditySensor(this.definition.name);
      }
      case 'days': {
        const existing = this.accessory.getService(Service.LightSensor);
        return existing ?? new Service.LightSensor(this.definition.name);
      }
      case 'battery': {
        const existing = this.accessory.getService(Service.Battery);
        return existing ?? new Service.Battery(this.definition.name);
      }
      case 'contact': {
        const existing = this.accessory.getService(Service.ContactSensor);
        return existing ?? new Service.ContactSensor(this.definition.name);
      }
      default:
        return new Service.AccessoryInformation();
    }
  }

  private bindHandlers(): void {
    const { Characteristic, Service } = this.api.hap;

    switch (this.definition.kind) {
      case 'humidity':
        this.service
          .getCharacteristic(Characteristic.CurrentRelativeHumidity)
          .onGet(() => this.getNumberValue());
        break;
      case 'days':
        this.service
          .getCharacteristic(Characteristic.CurrentAmbientLightLevel)
          .onGet(() => this.getNumberValue());
        break;
      case 'battery':
        this.service
          .getCharacteristic(Characteristic.BatteryLevel)
          .onGet(() => this.getNumberValue());
        break;
      case 'contact':
        this.service
          .getCharacteristic(Characteristic.ContactSensorState)
          .onGet(() =>
            this.getBooleanValue()
              ? Characteristic.ContactSensorState.CONTACT_DETECTED
              : Characteristic.ContactSensorState.CONTACT_NOT_DETECTED,
          );
        break;
    }

    const info = this.accessory.getService(Service.AccessoryInformation)
      ?? this.accessory.addService(Service.AccessoryInformation);
    info
      .setCharacteristic(Characteristic.Manufacturer, 'Culligan')
      .setCharacteristic(Characteristic.Model, 'AquaCell')
      .setCharacteristic(Characteristic.Name, this.definition.name);
  }

  private getNumberValue(): number {
    if (!this.device) {
      return this.definition.kind === 'days' ? 0.0001 : 0;
    }
    const value = readSensorValue(this.definition, this.device, this.lowSaltThreshold);
    if (typeof value !== 'number') {
      return this.definition.kind === 'days' ? 0.0001 : 0;
    }
    return this.definition.kind === 'days' ? this.toLightLevel(value) : value;
  }

  private getBooleanValue(): boolean {
    if (!this.device) {
      return false;
    }
    const value = readSensorValue(this.definition, this.device, this.lowSaltThreshold);
    return Boolean(value);
  }

  private toLightLevel(value: number): number {
    const clamped = Math.max(0, value);
    return clamped === 0 ? 0.0001 : clamped;
  }
}

export function buildAccessoryName(platformName: string, sensorName: string): string {
  return `${platformName} ${sensorName}`;
}

export function accessoryContextId(sensorId: string): string {
  return `aquacell-${sensorId}`;
}

export { PLUGIN_NAME, PLATFORM_NAME, SENSOR_DEFINITIONS };
