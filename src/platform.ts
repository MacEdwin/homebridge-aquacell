import type {
  API,
  DynamicPlatformPlugin,
  Logging,
  PlatformAccessory,
  PlatformConfig,
} from 'homebridge';

import { AquaCellApi, AquaCellApiError } from './aquacell-api';
import {
  accessoryContextId,
  AquaCellAccessory,
  buildAccessoryName,
  PLATFORM_NAME,
  PLUGIN_NAME,
  SENSOR_DEFINITIONS,
} from './accessory';
import { DEFAULT_LOW_SALT_THRESHOLD, DEFAULT_POLL_INTERVAL } from './settings';
import type { AquaCellPlatformConfig } from './types';

export class AquaCellPlatform implements DynamicPlatformPlugin {
  private readonly handlers = new Map<string, AquaCellAccessory>();
  private readonly apiClient: AquaCellApi;
  private pollTimer?: NodeJS.Timeout;
  private softenerDsn?: string;
  private readonly pollIntervalMs: number;
  private readonly lowSaltThreshold: number;

  constructor(
    private readonly log: Logging,
    private readonly config: PlatformConfig & AquaCellPlatformConfig,
    private readonly api: API,
  ) {
    this.apiClient = new AquaCellApi(config.username, config.password);
    this.pollIntervalMs = (config.pollInterval ?? DEFAULT_POLL_INTERVAL) * 1000;
    this.lowSaltThreshold = config.lowSaltThreshold ?? DEFAULT_LOW_SALT_THRESHOLD;

    this.api.on('didFinishLaunching', () => {
      void this.start();
    });
  }

  configureAccessory(accessory: PlatformAccessory): void {
    const sensorId = accessory.context.sensorId as string | undefined;
    if (!sensorId) {
      this.log.warn(`Cached accessory "${accessory.displayName}" missing sensorId`);
      return;
    }

    const definition = SENSOR_DEFINITIONS.find((item) => item.id === sensorId);
    if (!definition) {
      this.log.warn(`Unknown sensorId "${sensorId}" for "${accessory.displayName}"`);
      return;
    }

    const handler = new AquaCellAccessory(this.api, this.log, accessory, definition);
    handler.setLowSaltThreshold(this.lowSaltThreshold);
    this.handlers.set(sensorId, handler);
    this.log.info(`Restored accessory: ${accessory.displayName}`);
  }

  private async start(): Promise<void> {
    try {
      await this.apiClient.authenticate();
      await this.ensureSoftener();
      await this.discoverDevices();
      await this.poll();
      this.pollTimer = setInterval(() => {
        void this.poll();
      }, this.pollIntervalMs);
      this.log.info(`Polling every ${this.pollIntervalMs / 1000} seconds`);
    } catch (error) {
      this.log.error(this.formatError(error));
    }
  }

  private async ensureSoftener(): Promise<void> {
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

  private async discoverDevices(): Promise<void> {
    const created: PlatformAccessory[] = [];

    for (const definition of SENSOR_DEFINITIONS) {
      if (this.handlers.has(definition.id)) {
        this.handlers.get(definition.id)?.setLowSaltThreshold(this.lowSaltThreshold);
        continue;
      }

      const displayName = buildAccessoryName(this.config.name, definition.name);
      const uuid = this.api.hap.uuid.generate(accessoryContextId(definition.id));
      const accessory = new this.api.platformAccessory(displayName, uuid);
      accessory.context.sensorId = definition.id;

      const handler = new AquaCellAccessory(this.api, this.log, accessory, definition);
      handler.setLowSaltThreshold(this.lowSaltThreshold);
      this.handlers.set(definition.id, handler);
      created.push(accessory);
      this.log.info(`Created accessory: ${displayName}`);
    }

    if (created.length > 0) {
      this.api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, created);
    }
  }

  private async poll(): Promise<void> {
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

      this.log.debug(
        `Updated — left ${device.salt.leftPercent}%, right ${device.salt.rightPercent}%, ` +
          `${device.salt.daysLeft} days, battery ${device.battery}%`,
      );
    } catch (error) {
      this.log.error(`Poll failed: ${this.formatError(error)}`);
    }
  }

  private formatError(error: unknown): string {
    if (error instanceof AquaCellApiError) {
      return error.message;
    }
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  }
}
