"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AquaCellPlatform = void 0;
const aquacell_api_1 = require("./aquacell-api");
const accessory_1 = require("./accessory");
const settings_1 = require("./settings");
class AquaCellPlatform {
    log;
    config;
    api;
    handlers = new Map();
    apiClient;
    pollTimer;
    softenerDsn;
    pollIntervalMs;
    lowSaltThreshold;
    constructor(log, config, api) {
        this.log = log;
        this.config = config;
        this.api = api;
        this.apiClient = new aquacell_api_1.AquaCellApi(config.username, config.password);
        this.pollIntervalMs = (config.pollInterval ?? settings_1.DEFAULT_POLL_INTERVAL) * 1000;
        this.lowSaltThreshold = config.lowSaltThreshold ?? settings_1.DEFAULT_LOW_SALT_THRESHOLD;
        this.api.on('didFinishLaunching', () => {
            void this.start();
        });
    }
    configureAccessory(accessory) {
        const sensorId = accessory.context.sensorId;
        if (!sensorId) {
            this.log.warn(`Cached accessory "${accessory.displayName}" missing sensorId`);
            return;
        }
        const definition = accessory_1.SENSOR_DEFINITIONS.find((item) => item.id === sensorId);
        if (!definition) {
            this.log.warn(`Unknown sensorId "${sensorId}" for "${accessory.displayName}"`);
            return;
        }
        const handler = new accessory_1.AquaCellAccessory(this.api, this.log, accessory, definition);
        handler.setLowSaltThreshold(this.lowSaltThreshold);
        this.handlers.set(sensorId, handler);
        this.log.info(`Restored accessory: ${accessory.displayName}`);
    }
    async start() {
        try {
            await this.apiClient.authenticate();
            await this.ensureSoftener();
            await this.discoverDevices();
            await this.poll();
            this.pollTimer = setInterval(() => {
                void this.poll();
            }, this.pollIntervalMs);
            this.log.info(`Polling every ${this.pollIntervalMs / 1000} seconds`);
        }
        catch (error) {
            this.log.error(this.formatError(error));
        }
    }
    async ensureSoftener() {
        const softeners = await this.apiClient.getAllSofteners();
        if (softeners.length === 0) {
            throw new Error('No AquaCell softeners found on this account');
        }
        if (this.config.softenerDsn) {
            const selected = softeners.find((item) => item.dsn === this.config.softenerDsn);
            if (!selected) {
                throw new Error(`Configured softenerDsn not found: ${this.config.softenerDsn}`);
            }
            this.softenerDsn = selected.dsn;
            this.log.info(`Using configured softener: ${selected.name} (${selected.dsn})`);
            return;
        }
        if (softeners.length > 1) {
            this.log.warn(`Found ${softeners.length} softeners — using the first (${softeners[0].name})`);
        }
        this.softenerDsn = softeners[0].dsn;
        this.log.info(`Discovered softener: ${softeners[0].name} (${softeners[0].dsn})`);
    }
    async discoverDevices() {
        const created = [];
        for (const definition of accessory_1.SENSOR_DEFINITIONS) {
            if (this.handlers.has(definition.id)) {
                this.handlers.get(definition.id)?.setLowSaltThreshold(this.lowSaltThreshold);
                continue;
            }
            const displayName = (0, accessory_1.buildAccessoryName)(this.config.name, definition.name);
            const uuid = this.api.hap.uuid.generate((0, accessory_1.accessoryContextId)(definition.id));
            const accessory = new this.api.platformAccessory(displayName, uuid);
            accessory.context.sensorId = definition.id;
            const handler = new accessory_1.AquaCellAccessory(this.api, this.log, accessory, definition);
            handler.setLowSaltThreshold(this.lowSaltThreshold);
            this.handlers.set(definition.id, handler);
            created.push(accessory);
            this.log.info(`Created accessory: ${displayName}`);
        }
        if (created.length > 0) {
            this.api.registerPlatformAccessories(accessory_1.PLUGIN_NAME, accessory_1.PLATFORM_NAME, created);
        }
    }
    async poll() {
        try {
            const softeners = await this.apiClient.getAllSofteners();
            const device = softeners.find((item) => item.dsn === this.softenerDsn) ?? softeners[0];
            if (!device) {
                this.log.warn('Softener not found during poll');
                return;
            }
            for (const handler of this.handlers.values()) {
                handler.update(device);
            }
            this.log.debug(`Updated — left ${device.salt.leftPercent}%, right ${device.salt.rightPercent}%, ` +
                `${device.salt.daysLeft} days, battery ${device.battery}%`);
        }
        catch (error) {
            this.log.error(`Poll failed: ${this.formatError(error)}`);
        }
    }
    formatError(error) {
        if (error instanceof aquacell_api_1.AquaCellApiError) {
            return error.message;
        }
        if (error instanceof Error) {
            return error.message;
        }
        return String(error);
    }
}
exports.AquaCellPlatform = AquaCellPlatform;
//# sourceMappingURL=platform.js.map