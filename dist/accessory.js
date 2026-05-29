"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SENSOR_DEFINITIONS = exports.PLATFORM_NAME = exports.PLUGIN_NAME = exports.AquaCellAccessory = void 0;
exports.buildAccessoryName = buildAccessoryName;
exports.accessoryContextId = accessoryContextId;
const sensors_1 = require("./sensors");
Object.defineProperty(exports, "SENSOR_DEFINITIONS", { enumerable: true, get: function () { return sensors_1.SENSOR_DEFINITIONS; } });
const settings_1 = require("./settings");
Object.defineProperty(exports, "PLATFORM_NAME", { enumerable: true, get: function () { return settings_1.PLATFORM_NAME; } });
Object.defineProperty(exports, "PLUGIN_NAME", { enumerable: true, get: function () { return settings_1.PLUGIN_NAME; } });
class AquaCellAccessory {
    api;
    log;
    accessory;
    definition;
    service;
    device;
    lowSaltThreshold = 15;
    constructor(api, log, accessory, definition) {
        this.api = api;
        this.log = log;
        this.accessory = accessory;
        this.definition = definition;
        this.service = this.createService();
        if (!this.accessory.services.some((service) => service.UUID === this.service.UUID)) {
            this.accessory.addService(this.service);
        }
        this.bindHandlers();
    }
    getAccessory() {
        return this.accessory;
    }
    setLowSaltThreshold(threshold) {
        this.lowSaltThreshold = threshold;
    }
    update(device) {
        this.device = device;
        const value = (0, sensors_1.readSensorValue)(this.definition, device, this.lowSaltThreshold);
        if (value === undefined) {
            return;
        }
        const { Characteristic } = this.api.hap;
        switch (this.definition.kind) {
            case 'humidity':
                this.service.updateCharacteristic(Characteristic.CurrentRelativeHumidity, Math.min(100, Math.max(0, value)));
                break;
            case 'days':
                this.service.updateCharacteristic(Characteristic.CurrentAmbientLightLevel, this.toLightLevel(value));
                break;
            case 'battery':
                this.service.updateCharacteristic(Characteristic.BatteryLevel, Math.min(100, value));
                this.service.updateCharacteristic(Characteristic.StatusLowBattery, value <= 20
                    ? Characteristic.StatusLowBattery.BATTERY_LEVEL_LOW
                    : Characteristic.StatusLowBattery.BATTERY_LEVEL_NORMAL);
                break;
            case 'contact':
                this.service.updateCharacteristic(Characteristic.ContactSensorState, value
                    ? Characteristic.ContactSensorState.CONTACT_DETECTED
                    : Characteristic.ContactSensorState.CONTACT_NOT_DETECTED);
                break;
        }
    }
    createService() {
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
    bindHandlers() {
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
                    .onGet(() => this.getBooleanValue()
                    ? Characteristic.ContactSensorState.CONTACT_DETECTED
                    : Characteristic.ContactSensorState.CONTACT_NOT_DETECTED);
                break;
        }
        const info = this.accessory.getService(Service.AccessoryInformation)
            ?? this.accessory.addService(Service.AccessoryInformation);
        info
            .setCharacteristic(Characteristic.Manufacturer, 'Culligan')
            .setCharacteristic(Characteristic.Model, 'AquaCell')
            .setCharacteristic(Characteristic.Name, this.definition.name);
    }
    getNumberValue() {
        if (!this.device) {
            return this.definition.kind === 'days' ? 0.0001 : 0;
        }
        const value = (0, sensors_1.readSensorValue)(this.definition, this.device, this.lowSaltThreshold);
        if (typeof value !== 'number') {
            return this.definition.kind === 'days' ? 0.0001 : 0;
        }
        return this.definition.kind === 'days' ? this.toLightLevel(value) : value;
    }
    getBooleanValue() {
        if (!this.device) {
            return false;
        }
        const value = (0, sensors_1.readSensorValue)(this.definition, this.device, this.lowSaltThreshold);
        return Boolean(value);
    }
    toLightLevel(value) {
        const clamped = Math.max(0, value);
        return clamped === 0 ? 0.0001 : clamped;
    }
}
exports.AquaCellAccessory = AquaCellAccessory;
function buildAccessoryName(platformName, sensorName) {
    return `${platformName} ${sensorName}`;
}
function accessoryContextId(sensorId) {
    return `aquacell-${sensorId}`;
}
//# sourceMappingURL=accessory.js.map