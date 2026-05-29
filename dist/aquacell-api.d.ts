import type { SoftenerDevice } from './types';
export declare class AquaCellApiError extends Error {
    readonly cause?: unknown | undefined;
    constructor(message: string, cause?: unknown | undefined);
}
export declare class AquaCellApi {
    private readonly username;
    private readonly password;
    private session?;
    constructor(username: string, password: string);
    authenticate(): Promise<void>;
    authenticateWithRefresh(refreshToken: string): Promise<void>;
    getRefreshToken(): string | undefined;
    getAllSofteners(): Promise<SoftenerDevice[]>;
    private requireSession;
    private loginWithPassword;
    private refreshIdToken;
    private getAwsCredentials;
    private signedGet;
}
//# sourceMappingURL=aquacell-api.d.ts.map