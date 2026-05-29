"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AquaCellApi = exports.AquaCellApiError = void 0;
const client_cognito_identity_1 = require("@aws-sdk/client-cognito-identity");
const amazon_cognito_identity_js_1 = require("amazon-cognito-identity-js");
const aws4_1 = __importDefault(require("aws4"));
const settings_1 = require("./settings");
class AquaCellApiError extends Error {
    cause;
    constructor(message, cause) {
        super(message);
        this.cause = cause;
        this.name = 'AquaCellApiError';
    }
}
exports.AquaCellApiError = AquaCellApiError;
class AquaCellApi {
    username;
    password;
    session;
    constructor(username, password) {
        this.username = username;
        this.password = password;
    }
    async authenticate() {
        this.session = await this.loginWithPassword(this.username, this.password);
    }
    async authenticateWithRefresh(refreshToken) {
        const idToken = await this.refreshIdToken(this.username, refreshToken);
        this.session = { idToken, refreshToken };
    }
    getRefreshToken() {
        return this.session?.refreshToken;
    }
    async getAllSofteners() {
        const session = this.requireSession();
        const credentials = await this.getAwsCredentials(session.idToken);
        const body = await this.signedGet(settings_1.API_URL, credentials);
        const parsed = JSON.parse(body);
        return parsed.map((item) => ({
            dsn: item.dsn,
            name: item.name,
            ssn: item.ssn,
            brand: item.brand,
            battery: item.battery,
            wifiLevel: item.wifiLevel,
            lidInPlace: item.lidInPlace,
            fwVersion: item.fwVersion,
            lastUpdate: new Date(item.lastUpdate),
            salt: {
                leftPercent: item.salt.leftPercent ?? 0,
                rightPercent: item.salt.rightPercent ?? 0,
                leftDays: item.salt.leftDays,
                rightDays: item.salt.rightDays,
                leftBlocks: item.salt.leftBlocks,
                rightBlocks: item.salt.rightBlocks,
                daysLeft: item.salt.daysLeft,
            },
        }));
    }
    requireSession() {
        if (!this.session) {
            throw new AquaCellApiError('Not authenticated');
        }
        return this.session;
    }
    loginWithPassword(username, password) {
        const pool = new amazon_cognito_identity_js_1.CognitoUserPool({
            UserPoolId: settings_1.USER_POOL_ID,
            ClientId: settings_1.CLIENT_ID,
        });
        const user = new amazon_cognito_identity_js_1.CognitoUser({ Username: username, Pool: pool });
        const authDetails = new amazon_cognito_identity_js_1.AuthenticationDetails({
            Username: username,
            Password: password,
        });
        return new Promise((resolve, reject) => {
            user.authenticateUser(authDetails, {
                onSuccess: (result) => {
                    const refreshToken = result.getRefreshToken()?.getToken();
                    if (!refreshToken) {
                        reject(new AquaCellApiError('Missing refresh token from Cognito'));
                        return;
                    }
                    resolve({
                        idToken: result.getIdToken().getJwtToken(),
                        refreshToken,
                    });
                },
                onFailure: (error) => reject(new AquaCellApiError('Authentication failed', error)),
            });
        });
    }
    refreshIdToken(username, refreshToken) {
        const pool = new amazon_cognito_identity_js_1.CognitoUserPool({
            UserPoolId: settings_1.USER_POOL_ID,
            ClientId: settings_1.CLIENT_ID,
        });
        const user = new amazon_cognito_identity_js_1.CognitoUser({ Username: username, Pool: pool });
        return new Promise((resolve, reject) => {
            user.refreshSession(new amazon_cognito_identity_js_1.CognitoRefreshToken({ RefreshToken: refreshToken }), (error, session) => {
                if (error || !session) {
                    reject(new AquaCellApiError('Refresh token failed', error));
                    return;
                }
                resolve(session.getIdToken().getJwtToken());
            });
        });
    }
    async getAwsCredentials(idToken) {
        const logins = {
            [`cognito-idp.${settings_1.REGION}.amazonaws.com/${settings_1.USER_POOL_ID}`]: idToken,
        };
        const client = new client_cognito_identity_1.CognitoIdentityClient({ region: settings_1.REGION });
        const identity = await client.send(new client_cognito_identity_1.GetIdCommand({
            IdentityPoolId: settings_1.IDENTITY_POOL_ID,
            Logins: logins,
        }));
        if (!identity.IdentityId) {
            throw new AquaCellApiError('Missing Cognito identity ID');
        }
        const credentials = await client.send(new client_cognito_identity_1.GetCredentialsForIdentityCommand({
            IdentityId: identity.IdentityId,
            Logins: logins,
        }));
        const creds = credentials.Credentials;
        if (!creds?.AccessKeyId || !creds.SecretKey || !creds.SessionToken) {
            throw new AquaCellApiError('Missing AWS credentials from Cognito Identity');
        }
        return {
            accessKeyId: creds.AccessKeyId,
            secretAccessKey: creds.SecretKey,
            sessionToken: creds.SessionToken,
        };
    }
    async signedGet(url, credentials) {
        const parsed = new URL(url);
        const request = {
            host: parsed.host,
            path: parsed.pathname + parsed.search,
            method: 'GET',
            service: 'execute-api',
            region: settings_1.REGION,
            headers: {
                Host: parsed.host,
            },
        };
        aws4_1.default.sign(request, {
            accessKeyId: credentials.accessKeyId,
            secretAccessKey: credentials.secretAccessKey,
            sessionToken: credentials.sessionToken,
        });
        const response = await fetch(url, {
            method: 'GET',
            headers: request.headers,
        });
        if (!response.ok) {
            const text = await response.text();
            throw new AquaCellApiError(`API request failed (${response.status}): ${text.slice(0, 200)}`);
        }
        return response.text();
    }
}
exports.AquaCellApi = AquaCellApi;
//# sourceMappingURL=aquacell-api.js.map