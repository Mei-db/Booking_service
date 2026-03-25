const express = require("express");
const router = express.Router();

const bookingController = require("../controller/bookingcontroller");
const authMiddleware = require("../middleware/authmiddleware");
const secureAction = require("../middleware/secureAction");

router.post("/book", authMiddleware, secureAction, bookingController.create);
router.post("/cancel/:id", authMiddleware, secureAction, bookingController.cancel);
router.get("/my-bookings", authMiddleware, bookingController.myBookings);

module.exports = router;