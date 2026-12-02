import path from "node:path";
import { fileURLToPath } from "node:url";
import { startStaticServer } from "@uppercut-labs/static-file-server";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

/**
 * Parses the listening port from `--port` CLI arguments or `PORT` env var.
 * @param {readonly string[]} argv
 * @param {NodeJS.ProcessEnv} env
 * @returns {number}
 */
function resolvePort(argv, env) {
    /** @type {string | undefined} */
    let rawPort = env.PORT;
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "--port" && i + 1 < argv.length) {
            rawPort = argv[i + 1];
            break;
        }
        if (arg.startsWith("--port=")) {
            rawPort = arg.slice("--port=".length);
            break;
        }
    }
    if (!rawPort) return 8080;
    const parsed = Number.parseInt(rawPort, 10);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 65535) {
        throw new Error(`Invalid port value: ${rawPort}`);
    }
    return parsed;
}

/**
 * Starts the local Web ISO Builder static server and wires graceful shutdown.
 * @returns {Promise<void>}
 */
async function main() {
    const port = resolvePort(process.argv.slice(2), process.env);
    const server = await startStaticServer({
        root: ROOT,
        host: "127.0.0.1",
        port,
    });
    console.log(`Balatro-PS2 Web ISO Builder serving ${ROOT} at ${server.url}`);

    let closing = false;
    /**
     * Gracefully closes the HTTP server on termination signals.
     * @param {NodeJS.Signals} signal
     * @returns {Promise<void>}
     */
    const shutdown = async (signal) => {
        if (closing) return;
        closing = true;
        console.log(`\nReceived ${signal}, shutting down static server...`);
        await server.close();
        process.exit(0);
    };

    process.on("SIGINT", () => {
        void shutdown("SIGINT");
    });
    process.on("SIGTERM", () => {
        void shutdown("SIGTERM");
    });
}

await main();
