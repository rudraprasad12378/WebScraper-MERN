const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const scraperRoutes = require("./routes/scraperRoutes");

dotenv.config();

const app = express();

app.set("trust proxy", 1);

const allowedOrigins = (process.env.CLIENT_URL || process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const isProduction =
    process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin) {
                return callback(null, true);
            }
            const normalizedOrigin = origin.replace(/\/+$/, "");
            if (allowedOrigins.length > 0) {
                if (allowedOrigins.includes(normalizedOrigin)) {
                    return callback(null, true);
                }
                const corsError = new Error("Origin not allowed by CORS");
                corsError.statusCode = 403;
                return callback(corsError);
            }
            if (!isProduction) {
                return callback(null, true);
            }
            const corsError = new Error("CORS origin is not configured for production");
            corsError.statusCode = 403;
            return callback(corsError);
        },
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"]
    })
);

app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) => {
    res.json({
        message: "Web Scraper API is running successfully!",
        status: "OK"
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/scraper", scraperRoutes);

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.originalUrl}`
    });
});

app.use((err, req, res, _next) => {
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON payload"
        });
    }

    if (err.name === "ValidationError") {
        const messages = Object.values(err.errors).map((e) => e.message);
        return res.status(400).json({
            success: false,
            message: messages.join(", ")
        });
    }

    if (err.code === 11000) {
        const field = Object.keys(err.keyPattern || {})[0] || "field";
        return res.status(409).json({
            success: false,
            message: `Duplicate value for ${field}`
        });
    }

    if (err.name === "CastError") {
        return res.status(400).json({
            success: false,
            message: "Invalid ID format"
        });
    }

    const statusCode = err.statusCode || 500;
    const message = statusCode === 500 ? "Internal server error" : err.message;

    if (statusCode === 500) {
        console.error("Server Error:", err);
    }

    res.status(statusCode).json({
        success: false,
        message
    });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

if (require.main === module) {
    startServer();
}

module.exports = app;
