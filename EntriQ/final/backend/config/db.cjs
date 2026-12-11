
const mysql = require("mysql2/promise");
const path = require("path");
const dotenv = require("dotenv");

// Load environment variables from backend/.env
dotenv.config({
  path: path.join(__dirname, "../.env")
});

// Create one shared MySQL connection pool
const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "entriq_final",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = db;
