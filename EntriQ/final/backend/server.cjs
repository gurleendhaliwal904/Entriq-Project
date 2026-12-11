
const express = require("express");
const cors = require("cors");
const path = require("path");
const dotenv = require("dotenv");

// Load environment variables first
dotenv.config({
  path: path.join(__dirname, ".env")
});

// Import all backend routes
const visitorRoute = require("./routes/visitor.cjs");
const residentRoute = require("./routes/resident.cjs");
const visitorPassRoute = require("./routes/visitorPass.cjs");
const visitorRequestRoute = require("./routes/visitorRequest.cjs");
const parkingRoute = require("./routes/parking.cjs");
const complaintsRoute = require("./routes/complaints.cjs");
const noticeRoutes = require("./routes/notice.cjs");
const guardRoute = require("./routes/guard.cjs");

const app = express();

app.use(cors());
app.use(express.json());

// API routes
app.use("/api/visitors", visitorRoute);
app.use("/api/resident", residentRoute);
app.use("/api/visitor_passes", visitorPassRoute);
app.use("/api/visitor_requests", visitorRequestRoute);
app.use("/api/parking", parkingRoute);
app.use("/api/complaints", complaintsRoute);
app.use("/api/notices", noticeRoutes);
app.use("/api/guard", guardRoute);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`EntriQ Backend running on port ${PORT}`);
});
