"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const aquacell_api_1 = require("./aquacell-api");
async function main() {
    const username = process.env.AQUACELL_USER;
    const password = process.env.AQUACELL_PASS;
    if (!username || !password) {
        console.error('Set AQUACELL_USER and AQUACELL_PASS environment variables.');
        process.exit(1);
    }
    const api = new aquacell_api_1.AquaCellApi(username, password);
    console.log('Authenticating with Mijn AquaCell (AWS Cognito)...');
    await api.authenticate();
    console.log('Auth OK\n');
    const softeners = await api.getAllSofteners();
    for (const softener of softeners) {
        console.log(`Name:        ${softener.name}`);
        console.log(`DSN:         ${softener.dsn}`);
        console.log(`Zout links:  ${softener.salt.leftPercent}%`);
        console.log(`Zout rechts: ${softener.salt.rightPercent}%`);
        console.log(`Dagen over:  ${softener.salt.daysLeft}`);
        console.log(`Batterij:    ${softener.battery}%`);
        console.log(`Laatste update: ${softener.lastUpdate.toISOString()}`);
        console.log('');
    }
}
main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
//# sourceMappingURL=discover-cli.js.map