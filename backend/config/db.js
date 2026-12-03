const { execFile } = require("child_process");
const { promisify } = require("util");
const mongoose = require("mongoose");

const execFileAsync = promisify(execFile);

const isSrvDnsError = (error) => {
    const message = error?.message || "";
    const code = error?.code || "";
    return (
        message.includes("querySrv") ||
        message.includes("SRV") ||
        ["ENOTFOUND", "ESERVFAIL", "ETIMEOUT", "EREFUSED", "ECONNREFUSED"].includes(code)
    );
};

const parseSrvLookupOutput = (output) => {
    const hosts = [];

    // Windows nslookup format: port = 27017 ... svr hostname = host
    const winRegex = /port\s*=\s*(\d+)[\s\S]*?svr hostname\s*=\s*([^\s\r\n]+)/gi;
    let match;
    while ((match = winRegex.exec(output)) !== null) {
        hosts.push(`${match[2].replace(/\.$/, "")}:${match[1]}`);
    }

    if (hosts.length > 0) return hosts;

    // POSIX nslookup format: service = 0 0 27017 host.
    const posixRegex = /service\s*=\s*\d+\s+\d+\s+(\d+)\s+([^\s\r\n]+)/gi;
    while ((match = posixRegex.exec(output)) !== null) {
        hosts.push(`${match[2].replace(/\.$/, "")}:${match[1]}`);
    }

    return hosts;
};

const parseTxtLookupOutput = (output) => {
    const params = new URLSearchParams();
    const txtRegex = /"([^"]+)"/g;
    let match;

    while ((match = txtRegex.exec(output)) !== null) {
        if (match[1].includes("=")) {
            const parsed = new URLSearchParams(match[1]);
            for (const [key, value] of parsed.entries()) {
                if (!params.has(key)) {
                    params.set(key, value);
                }
            }
        }
    }

    return params;
};

const buildStandardUriFromSrv = async (srvUri) => {
    const parsed = new URL(srvUri);
    const hostname = parsed.hostname;

    if (!/^[a-zA-Z0-9.-]+$/.test(hostname)) {
        throw new Error("Invalid MongoDB SRV hostname");
    }

    const { stdout: srvOutput } = await execFileAsync("nslookup", [
        "-type=SRV",
        `_mongodb._tcp.${hostname}`
    ]);
    const hosts = parseSrvLookupOutput(srvOutput);

    if (hosts.length === 0) {
        throw new Error("No SRV hosts resolved for MongoDB cluster");
    }

    let txtParams = new URLSearchParams();
    try {
        const { stdout: txtOutput } = await execFileAsync("nslookup", ["-type=TXT", hostname]);
        txtParams = parseTxtLookupOutput(txtOutput);
    } catch {
        // TXT record is optional; continue with existing query parameters
    }

    const mergedParams = new URLSearchParams(txtParams);
    for (const [key, value] of parsed.searchParams.entries()) {
        mergedParams.set(key, value);
    }
    if (!mergedParams.has("tls") && !mergedParams.has("ssl")) {
        mergedParams.set("tls", "true");
    }

    const credentials = parsed.username
        ? `${parsed.username}:${parsed.password}@`
        : "";
    const dbPath = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "/webscraper";

    return `mongodb://${credentials}${hosts.join(",")}${dbPath}?${mergedParams.toString()}`;
};

const ensureScrapedDataCollection = async () => {
    const db = mongoose.connection.db;
    const collections = await db.listCollections({ name: "scraped_data" }).toArray();
    if (collections.length === 0) {
        await db.createCollection("scraped_data");
    }
};

const connectWithFallback = async (primaryUri, standardUri, connectOptions) => {
    try {
        await mongoose.connect(primaryUri, connectOptions);
        return;
    } catch (error) {
        if (!primaryUri.startsWith("mongodb+srv://") || !isSrvDnsError(error)) {
            throw error;
        }

        console.warn("SRV DNS lookup failed. Falling back to standard MongoDB connection string...");

        if (standardUri) {
            await mongoose.connect(standardUri, connectOptions);
            return;
        }

        const resolvedStandardUri = await buildStandardUriFromSrv(primaryUri);
        await mongoose.connect(resolvedStandardUri, connectOptions);
    }
};

const connectDB = async () => {
    const primaryUri = process.env.MONGODB_URI;
    const standardUri = process.env.MONGODB_STANDARD_URI;

    if (!primaryUri) {
        console.error("MongoDB Connection Failed: MONGODB_URI is not set in environment variables.");
        process.exit(1);
    }

    const connectOptions = {
        dbName: "webscraper",
        serverSelectionTimeoutMS: 10000
    };

    try {
        await connectWithFallback(primaryUri, standardUri, connectOptions);
        await ensureScrapedDataCollection();
        console.log("MongoDB Connected Successfully (database: webscraper)!");

        mongoose.connection.on("error", (err) => {
            console.error("MongoDB Runtime Error:", err.message);
        });

        mongoose.connection.on("disconnected", () => {
            console.warn("MongoDB disconnected.");
        });
    } catch (error) {
        console.error("MongoDB Connection Failed:", error.message);
        process.exit(1);
    }
};

module.exports = connectDB;
