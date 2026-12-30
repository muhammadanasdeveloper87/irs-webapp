"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_path_1 = require("node:path");
require("reflect-metadata");
const core_1 = require("@nestjs/core");
const swagger_1 = require("@nestjs/swagger");
const compression_1 = __importDefault(require("compression"));
const app_module_1 = require("./app.module");
const allowed_origins_1 = require("./common/allowed-origins");
function loadEnvironment() {
    try {
        // Node 22 provides a built-in .env loader; values already set in the process win.
        process.loadEnvFile((0, node_path_1.resolve)(__dirname, '..', '.env'));
    }
    catch (error) {
        const code = error.code;
        if (code !== 'ENOENT')
            throw error;
    }
}
async function bootstrap() {
    loadEnvironment();
    if (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET.length < 32) {
        throw new Error('Set JWT_ACCESS_SECRET in backend/.env (minimum 32 characters).');
    }
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    app.use((request, response, next) => {
        const startedAt = process.hrtime.bigint();
        response.on('finish', () => {
            const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
            if (durationMs >= Number(process.env.SLOW_HTTP_LOG_MS || 750)) {
                // Path only (not query string) keeps tokens and search terms out of logs.
                console.warn(`[IRS slow API] ${request.method} ${request.path} ${response.statusCode} ${durationMs.toFixed(0)}ms`);
            }
        });
        next();
    });
    // gzip JSON responses (job lists are large and repetitive).
    app.use((0, compression_1.default)());
    app.setGlobalPrefix('api/v1');
    app.enableShutdownHooks();
    app.enableCors({
        origin: (origin, callback) => {
            if ((0, allowed_origins_1.isAllowedOrigin)(origin))
                return callback(null, true);
            return callback(new Error('Origin is not allowed by IRS API CORS policy.'), false);
        },
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-IRS-Client'],
    });
    const swaggerConfig = new swagger_1.DocumentBuilder()
        .setTitle('IRS Management API')
        .setDescription('Central API for the IRS Admin, Client, Custodian and Team applications.')
        .setVersion('1.0.0')
        .addBearerAuth()
        .build();
    swagger_1.SwaggerModule.setup('docs', app, swagger_1.SwaggerModule.createDocument(app, swaggerConfig));
    const port = Number(process.env.PORT || 4000);
    await app.listen(port);
    console.log(`IRS API listening on http://localhost:${port}/api/v1`);
    console.log(`Swagger documentation: http://localhost:${port}/docs`);
}
void bootstrap();
