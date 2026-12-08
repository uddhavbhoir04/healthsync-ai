const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
require("dotenv").config(); // fallback to cwd

const { Sequelize } = require("sequelize");

/**
 * Resolves an optional custom CA certificate from a file path (e.g. Render Secret File)
 * or an inline PEM environment variable. Returns undefined to use Node.js's built-in
 * trusted CA store (recommended for TiDB Cloud Serverless).
 */
function resolveCaCertificate() {
    if (process.env.DB_CA_CERT_PATH) {
        return fs.readFileSync(process.env.DB_CA_CERT_PATH, "utf8");
    }
    if (process.env.DB_CA_CERT) {
        return process.env.DB_CA_CERT.replace(/\\n/g, "\n");
    }
    return undefined;
}

const isTidbCloud = (process.env.DB_HOST || "").includes("tidbcloud.com");
const useSsl =
    process.env.DB_SSL === "true" ||
    isTidbCloud ||
    (process.env.DB_SSL !== "false" && process.env.NODE_ENV === "production");

const ca = resolveCaCertificate();
const dialectOptions = useSsl
    ? {
        ssl: {
            minVersion: "TLSv1.2",
            rejectUnauthorized: true,
            ...(ca ? { ca } : {})
        }
    }
    : {};

const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        dialect: "mysql",

        logging: false,

        pool: {
            max: 5,
            min: 0,
            acquire: 30000,
            idle: 10000
        },

        dialectOptions
    }
);

module.exports = sequelize;