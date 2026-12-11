
const express = require("express");
const router = express.Router();
const db = require("../config/db.cjs");

// Get all parking slots
router.get("/", async (req, res) => {
  try {
    const [results] = await db.query(
      "SELECT * FROM parking_slots ORDER BY slot_id"
    );

    res.json(results);
  } catch (err) {
    console.error("Parking fetch error:", err);
    res.status(500).json({
      message: "Failed to fetch parking slots"
    });
  }
});

// Add a vehicle to an available slot
router.put("/:slotId/vehicle", async (req, res) => {
  const { slotId } = req.params;
  const { vehicleNumber } = req.body;

  if (!vehicleNumber || !vehicleNumber.trim()) {
    return res.status(400).json({
      message: "Vehicle number is required"
    });
  }

  try {
    const [result] = await db.query(
      `UPDATE parking_slots
       SET status = 'Occupied', vehicle_number = ?
       WHERE slot_id = ? AND status = 'Available'`,
      [vehicleNumber.trim().toUpperCase(), slotId]
    );

    if (result.affectedRows === 0) {
      return res.status(409).json({
        message: "Slot not found or already occupied"
      });
    }

    res.json({
      message: "Vehicle added successfully"
    });

  } catch (err) {
    console.error("Parking update error:", err);

    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "This vehicle is already assigned to a slot"
      });
    }

    res.status(500).json({
      message: "Failed to assign vehicle"
    });
  }
});

// Remove a vehicle from a slot
router.delete("/:slotId/vehicle", async (req, res) => {
  const { slotId } = req.params;

  try {
    const [result] = await db.query(
      `UPDATE parking_slots
       SET status = 'Available', vehicle_number = NULL
       WHERE slot_id = ? AND status = 'Occupied'`,
      [slotId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Slot not found or already available"
      });
    }

    res.json({
      message: "Vehicle removed successfully"
    });

  } catch (err) {
    console.error("Parking delete error:", err);

    res.status(500).json({
      message: "Failed to remove vehicle"
    });
  }
});

module.exports = router;
