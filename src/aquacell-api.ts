import {
  CognitoIdentityClient,
  GetCredentialsForIdentityCommand,
  GetIdCommand,
} from '@aws-sdk/client-cognito-identity';
import {
  AuthenticationDetails,
  CognitoRefreshToken,
  CognitoUser,
  CognitoUserPool,
} from 'amazon-cognito-identity-js';
import aws4 from 'aws4';

import {
  API_URL,
  CLIENT_ID,
  IDENTITY_POOL_ID,
  REGION,
  USER_POOL_ID,
} from './settings';
import type { AuthSession, SoftenerDevice } from './types';

export class AquaCellApiError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'AquaCellApiError';
  }
}

interface RawSoftener {
  dsn: string;
  name: string;
  ssn: string;
  brand: string;
  battery: number;
  wifiLevel: string;
  lidInPlace: boolean;
  fwVersion: string;
  lastUpdate: number;
  salt: {
    leftPercent?: number;
    rightPercent?: number;
    leftDays: number;
    rightDays: number;
    leftBlocks: number;
    rightBlocks: number;
    daysLeft: number;
  };
}

export class AquaCellApi {
  private session?: AuthSession;

  constructor(
    private readonly username: string,
    private readonly password: string,
  ) {}

  async authenticate(): Promise<void> {
    this.session = await this.loginWithPassword(this.username, this.password);
  }

  async authenticateWithRefresh(refreshToken: string): Promise<void> {
    const idToken = await this.refreshIdToken(this.username, refreshToken);
    this.session = { idToken, refreshToken };
  }

  getRefreshToken(): string | undefined {
    return this.session?.refreshToken;
  }

  async getAllSofteners(): Promise<SoftenerDevice[]> {
    const session = this.requireSession();
    const credentials = await this.getAwsCredentials(session.idToken);
    const body = await this.signedGet(API_URL, credentials);
    const parsed = JSON.parse(body) as RawSoftener[];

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

  private requireSession(): AuthSession {
    if (!this.session) {
      throw new AquaCellApiError('Not authenticated');
    }
    return this.session;
  }

  private loginWithPassword(username: string, password: string): Promise<AuthSession> {
    const pool = new CognitoUserPool({
      UserPoolId: USER_POOL_ID,
      ClientId: CLIENT_ID,
    });
    const user = new CognitoUser({ Username: username, Pool: pool });
    const authDetails = new AuthenticationDetails({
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

  private refreshIdToken(username: string, refreshToken: string): Promise<string> {
    const pool = new CognitoUserPool({
      UserPoolId: USER_POOL_ID,
      ClientId: CLIENT_ID,
    });
    const user = new CognitoUser({ Username: username, Pool: pool });

    return new Promise((resolve, reject) => {
      user.refreshSession(new CognitoRefreshToken({ RefreshToken: refreshToken }), (error, session) => {
        if (error || !session) {
          reject(new AquaCellApiError('Refresh token failed', error));
          return;
        }
        resolve(session.getIdToken().getJwtToken());
      });
    });
  }

  private async getAwsCredentials(idToken: string): Promise<{
    accessKeyId: string;
    secretAccessKey: string;
    sessionToken: string;
  }> {
    const logins = {
      [`cognito-idp.${REGION}.amazonaws.com/${USER_POOL_ID}`]: idToken,
    };
    const client = new CognitoIdentityClient({ region: REGION });

    const identity = await client.send(new GetIdCommand({
      IdentityPoolId: IDENTITY_POOL_ID,
      Logins: logins,
    }));

    if (!identity.IdentityId) {
      throw new AquaCellApiError('Missing Cognito identity ID');
    }

    const credentials = await client.send(new GetCredentialsForIdentityCommand({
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

  private async signedGet(
    url: string,
    credentials: { accessKeyId: string; secretAccessKey: string; sessionToken: string },
  ): Promise<string> {
    const parsed = new URL(url);
    const request = {
      host: parsed.host,
      path: parsed.pathname + parsed.search,
      method: 'GET' as const,
      service: 'execute-api',
      region: REGION,
      headers: {
        Host: parsed.host,
      },
    };

    aws4.sign(request, {
      accessKeyId: credentials.accessKeyId,
      secretAccessKey: credentials.secretAccessKey,
      sessionToken: credentials.sessionToken,
    });

    const response = await fetch(url, {
      method: 'GET',
      headers: request.headers as Record<string, string>,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new AquaCellApiError(`API request failed (${response.status}): ${text.slice(0, 200)}`);
    }

    return response.text();
  }
}
