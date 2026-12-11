
const express = require("express");
const router = express.Router();
const db = require("../config/db.cjs");

// GET: Fetch all visitors, Entry Logs and Exit Logs
router.get("/", async (req, res) => {
  const { search, status, logType } = req.query;

  try {
    let query = "SELECT * FROM visitors WHERE 1=1";
    const params = [];

    // Filter actual entry records
    if (logType === "entry") {
      query += " AND entry_time IS NOT NULL";
    }

    // Filter actual exit records
    if (logType === "exit") {
      query += " AND exit_time IS NOT NULL";
    }

    // Filter by visitor status
    if (status && status !== "all") {
      query += " AND status = ?";
      params.push(status);
    }

    // Search visitors
    if (search) {
      query += " AND (visitor_name LIKE ? OR flat_number LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
    }

    query += " ORDER BY created_at DESC";

    const [rows] = await db.query(query, params);

    res.json(rows);
  } catch (error) {
    console.error("Fetch All Visitors Error:", error);
    res.status(500).json({
      error: "Failed to fetch visitors",
    });
  }
});

// GET: Fetch visitors belonging to one resident
router.get("/:residentId", async (req, res) => {
  const { residentId } = req.params;

  try {
    const [rows] = await db.query(
      "SELECT * FROM visitors WHERE resident_id = ? ORDER BY created_at DESC",
      [residentId]
    );

    res.json(rows);
  } catch (error) {
    console.error("Fetch Resident Visitors Error:", error);
    res.status(500).json({
      error: "Failed to fetch visitors",
    });
  }
});

// PUT: Register a visitor for a resident
router.put("/:residentId", async (req, res) => {
  const { residentId } = req.params;

  const name = req.body.visitor_name || req.body.name;
  const phone = req.body.phone;
  const purpose = req.body.purpose || req.body.type || "Guest";

  const vehicleNumber =
    req.body.vehicle_number || req.body.vehicle_no || null;

  if (!name || !phone) {
    return res.status(400).json({
      error: "Visitor name and phone number are required",
    });
  }

  try {
    // Get resident's flat number
    const [residents] = await db.query(
      "SELECT residentId, unit FROM resident WHERE residentId = ?",
      [residentId]
    );

    if (residents.length === 0) {
      return res.status(404).json({
        error: "Resident not found",
      });
    }

    const flatNumber = residents[0].unit;

    // Insert visitor into shared visitors table
    const [result] = await db.query(
      `INSERT INTO visitors
       (visitor_name, phone, flat_number, resident_id,
        purpose, vehicle_number, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending')`,
      [name, phone, flatNumber, residentId, purpose, vehicleNumber]
    );

    res.status(201).json({
      id: result.insertId,
      visitor_name: name,
      phone,
      flat_number: flatNumber,
      resident_id: Number(residentId),
      purpose,
      vehicle_number: vehicleNumber,
      status: "Pending",
      message: "Visitor registered successfully",
    });
  } catch (error) {
    console.error("Create Visitor Error:", error);
    res.status(500).json({
      error: "Failed to create visitor record",
    });
  }
});

// PATCH: Record visitor entry
router.patch("/:id/entry", async (req, res) => {
  try {
    const [result] = await db.query(
      `UPDATE visitors
       SET entry_time = NOW(), status = 'Entered'
       WHERE id = ?`,
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        error: "Visitor not found",
      });
    }

    res.json({
      message: "Visitor entry recorded successfully",
    });
  } catch (error) {
    console.error("Visitor Entry Error:", error);
    res.status(500).json({
      error: "Failed to record visitor entry",
    });
  }
});

// PATCH: Record visitor exit
router.patch("/:id/exit", async (req, res) => {
  try {
    const [result] = await db.query(
      `UPDATE visitors
       SET exit_time = NOW(), status = 'Exited'
       WHERE id = ?`,
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        error: "Visitor not found",
      });
    }

    res.json({
      message: "Visitor exit recorded successfully",
    });
  } catch (error) {
    console.error("Visitor Exit Error:", error);
    res.status(500).json({
      error: "Failed to record visitor exit",
    });
  }
});

module.exports = router;
