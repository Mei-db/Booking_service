const jwt = require("jsonwebtoken");
const Booking = require("./model/bookingmodel");
const BookingService = require("./service/bookingservice");

const cron = () => {
  setInterval(async () => {
    try {
      const token = jwt.sign({ user_id: 0, role: "admin" }, process.env.JWT_SECRET);
      
      const activeSchedules = await Booking.findAll({
        attributes: ["schedule_id"],
        where: { booking_status: ["waiting"] },
        group: ["schedule_id"],
      });

      for (const schedule of activeSchedules) {
        console.log(`Cron: Processing upgrades for schedule ${schedule.schedule_id}`);
        await BookingService.processUpgrades(schedule.schedule_id, token);
      }
    } catch (error) {
      console.error("Cron execution failed:", error.message);
    }
  }, 60000); 
};

module.exports = cron;
