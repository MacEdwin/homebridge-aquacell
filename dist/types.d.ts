export interface AquaCellPlatformConfig {
    name: string;
    username: string;
    password: string;
    softenerDsn?: string;
    pollInterval?: number;
    lowSaltThreshold?: number;
    _bridge?: {
        name?: string;
        username?: string;
        port?: number;
        pin?: string;
    };
}
export interface SoftenerSalt {
    leftPercent: number;
    rightPercent: number;
    leftDays: number;
    rightDays: number;
    leftBlocks: number;
    rightBlocks: number;
    daysLeft: number;
}
export interface SoftenerDevice {
    dsn: string;
    name: string;
    ssn: string;
    brand: string;
    battery: number;
    wifiLevel: string;
    lidInPlace: boolean;
    fwVersion: string;
    lastUpdate: Date;
    salt: SoftenerSalt;
}
export interface AuthSession {
    idToken: string;
    refreshToken: string;
}
export type SensorKind = 'humidity' | 'contact' | 'battery' | 'days';
export interface SensorDefinition {
    id: string;
    name: string;
    kind: SensorKind;
    field: 'leftPercent' | 'rightPercent' | 'daysLeft' | 'saltOkLeft' | 'saltOkRight' | 'battery' | 'lidInPlace';
}
//# sourceMappingURL=types.d.ts.map