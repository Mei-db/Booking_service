const axios = require("axios");
const Booking = require("../model/bookingmodel");
const Passenger = require("../model/passengermodel");

const { statusCodes } = require("../response/httpstatuscodes");

class BookingService {
  async createBooking(user_id, data, token) {
    try {
      const {
        schedule_id,
        passengers,
        from_station,
        to_station,
        total_fare,
        mpin,
      } = data;

      const num_passengers = passengers.length;

      const profileRes = await axios.get(
        `http://localhost:8000/user/me`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!profileRes.data.status) {
        return {
          status: false,
          statusCode: statusCodes.HTTP_UNAUTHORIZED,
          message: "Could not verify user profile",
          data: null,
        };
      }

      const user = profileRes.data.data;

      if (!user.mpin || !user.adhaar_no) {
        return {
          status: false,
          statusCode: statusCodes.HTTP_BAD_REQUEST,
          message: "MPIN or Aadhaar not verified for booking",
          data: null,
        };
      }

      let source_station_id = null;
      let destination_station_id = null;
      let from_station_name = "N/A";
      let to_station_name = "N/A";
      let from_station_code = from_station?.toUpperCase() || "N/A";
      let to_station_code = to_station?.toUpperCase() || "N/A";

      if (from_station) {
        try {
          const fromRes = await axios.get(
            `http://localhost:3000/code/${from_station.toUpperCase()}`,
            {
              headers: { Authorization: `Bearer ${token}` },
              validateStatus: (status) => status < 500,
            }
          );

          if (fromRes.status === 200 && fromRes.data.data) {
            source_station_id = fromRes.data.data.station_id;
            from_station_name = fromRes.data.data.station_name;
          }
        } catch (e) {}
      }

      if (to_station) {
        try {
          const toRes = await axios.get(
            `http://localhost:3000/code/${to_station.toUpperCase()}`,
            {
              headers: { Authorization: `Bearer ${token}` },
              validateStatus: (status) => status < 500,
            }
          );

          if (toRes.status === 200 && toRes.data.data) {
            destination_station_id = toRes.data.data.station_id;
            to_station_name = toRes.data.data.station_name;
          }
        } catch (e) {}
      }

      if (!source_station_id || !destination_station_id) {
        return {
          status: false,
          statusCode: statusCodes.HTTP_BAD_REQUEST,
          message: "Invalid source or destination station",
          data: null,
        };
      }

      const scheduleResponse = await axios.get(
        `http://localhost:3000/available/${schedule_id}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!scheduleResponse.data.status) {
        return {
          status: false,
          statusCode:
            scheduleResponse.data.statusCode ||
            statusCodes.HTTP_BAD_REQUEST,
          message:
            scheduleResponse.data.message ||
            "Failed to fetch available seats",
          data: null,
        };
      }

      const availableSeats = scheduleResponse.data.data;
      const scheduleInfo = availableSeats.length > 0 ? availableSeats[0].Schedule : null;
      
      const waitingLimit = scheduleInfo?.waiting_limit || 20;

      let booking_status = "confirmed";
      let seat_ids = [];
      let allocatedSeats = [];
      let waiting_list_start = 0;

      if (availableSeats.length >= num_passengers) {
        booking_status = "confirmed";
        allocatedSeats = availableSeats.slice(0, num_passengers);
        seat_ids = allocatedSeats.map((s) => s.seat_id);
      } else {
        const waitingBookingsCount = await Passenger.count({
          include: [{
            model: Booking,
            as: "Booking",
            where: { schedule_id, booking_status: "waiting" }
          }]
        });

        if (waitingBookingsCount + num_passengers <= waitingLimit) {
          booking_status = "waiting";
          
          const lastPassenger = await Passenger.findOne({
            include: [{
              model: Booking,
              as: "Booking",
              where: { schedule_id, booking_status: "waiting" }
            }],
            order: [["waiting_list_number", "DESC"]]
          });
          waiting_list_start = lastPassenger ? lastPassenger.waiting_list_number : 0;
        } else {
          return {
            status: false,
            statusCode: statusCodes.HTTP_BAD_REQUEST,
            message: "No seats or waiting list available",
            data: null,
          };
        }
      }

      const booking = await Booking.create({
        user_id,
        schedule_id,
        source_station_id,
        destination_station_id,
        total_passengers: num_passengers,
        total_amount: total_fare,
        booking_status,
      });

      if (booking_status === "confirmed") {
        const bookSeatsResponse = await axios.patch(
          `http://localhost:3000/book`,
          { seat_ids, mpin, booking_id: booking.booking_id },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        if (!bookSeatsResponse.data.status) {
          await booking.destroy();
          return {
            status: false,
            statusCode: bookSeatsResponse.data.statusCode || statusCodes.HTTP_BAD_REQUEST,
            message: bookSeatsResponse.data.message || "Failed to book seats in Train Service",
            data: null,
          };
        }
      }

      const pnr_number = Math.random().toString().slice(2, 12);

      const train_number = scheduleInfo?.Train?.train_number || "N/A";
      const train_name = scheduleInfo?.Train?.train_name || "N/A";
      const journey_date = scheduleInfo?.journey_date || "N/A";

      const passengerData = passengers.map((p, index) => ({
        booking_id: booking.booking_id,
        seat_id: booking_status === "confirmed" ? seat_ids[index] : null,
        waiting_list_number: booking_status === "waiting" ? waiting_list_start + index + 1 : null,
        pnr_number,
        train_number,
        coach_number: booking_status === "confirmed" ? allocatedSeats[index].coach_number : null,
        seat_number: booking_status === "confirmed" ? allocatedSeats[index].seat_number : null,
        seat_type: booking_status === "confirmed" ? allocatedSeats[index].seat_type : "N/A",
        name: p.name,
        age: p.age,
        gender: p.gender,
      }));

      await Passenger.bulkCreate(passengerData);

      try {
        console.log(`Triggering notification for PNR: ${pnr_number} to ${user.email}...`);
        const notifyRes = await axios.post("http://localhost:5001/notification/email/send-ticket", {
          email: user.email,
          bookingData: {
            booking: {
                ...booking.toJSON(),
                pnr_number,
                num_passengers
            },
            passengers: passengerData,
            journey: {
              from_station: `${from_station_name} (${from_station_code})`,
              to_station: `${to_station_name} (${to_station_code})`,
              date: journey_date,
              departure_time: "10:00 AM",
              arrival_time: "6:00 PM",
              duration: "8h"
            },
            train: {
              train_number,
              train_name,
              class: passengerData[0].seat_type
            },
            user: {
              email: user.email,
              phone: user.phone || "N/A"
            }
          },
        });
        console.log("Notification Service Response:", notifyRes.data.message);
      } catch (err) {
        console.error("Failed to trigger notification service:", err.message);
        if (err.response) {
            console.error("Response Status:", err.response.status);
            console.error("Response Data:", err.response.data);
        } else if (err.request) {
            console.error("No response received from Notification Service. Check if it is running on port 5001.");
        }
      }

      return {
        status: true,
        statusCode: statusCodes.HTTP_CREATED,
        message: "Booking successful",
        data: {
          booking,
          passengers: passengerData,
        },
      };
    } catch (error) {
      return {
        status: false,
        statusCode:
          error.response?.status ||
          statusCodes.HTTP_INTERNAL_SERVER_ERROR,
        message:
          "Booking failed : " +
          (error.response?.data?.message || error.message),
        data: null,
      };
    }
  }
  async cancelBooking(identifier, user_id, token) {
    try {
      console.log(`[CANCEL] Identifier: ${identifier}, UserID: ${user_id}`);
      
      let booking = null;
      if (!isNaN(identifier)) {
        console.log(`[CANCEL] Trying as booking_id...`);
        booking = await Booking.findOne({
          where: { booking_id: identifier, user_id, booking_status: ["confirmed", "waiting"] },
          include: [{ model: Passenger, as: "Passengers" }]
        });
      }

      if (!booking) {
        console.log(`[CANCEL] Trying as pnr_number...`);
        const passenger = await Passenger.findOne({
          where: { pnr_number: identifier },
          include: [{ 
            model: Booking, 
            as: "Booking",
            where: { user_id, booking_status: ["confirmed", "waiting"] }
          }]
        });

        if (passenger) {
          console.log(`[CANCEL] Found passenger for PNR. Loading full booking ${passenger.booking_id}`);
          booking = await Booking.findOne({
            where: { booking_id: passenger.booking_id },
            include: [{ model: Passenger, as: "Passengers" }]
          });
        }
      }

      if (!booking) {
        return {
          status: false,
          statusCode: statusCodes.HTTP_NOT_FOUND,
          message: "Booking not found, already cancelled, or you don't have permission",
        };
      }

      const seat_ids = booking.Passengers.map(p => p.seat_id).filter(id => id);

      if (seat_ids.length > 0) {
        await axios.patch(`http://localhost:3000/release-seats`, { seat_ids }, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }

      booking.booking_status = "cancelled";
      await booking.save();

      try {
        const userRes = await axios.get(`http://localhost:8000/user/me`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (userRes.data.status) {
          await axios.post("http://localhost:5001/notification/email/send-mail", {
            email: userRes.data.data.email,
            subject: "Ticket Cancelled",
            content: `Your booking for PNR ${booking.Passengers[0]?.pnr_number} has been cancelled.`
          });
        }
      } catch (e) {
        console.error("Cancellation notification failed");
      }

      this.processUpgrades(booking.schedule_id, token);

      return {
        status: true,
        statusCode: statusCodes.HTTP_OK,
        message: "Booking cancelled successfully",
        data: booking,
      };
    } catch (error) {
      return {
        status: false,
        statusCode: statusCodes.HTTP_INTERNAL_SERVER_ERROR,
        message: error.message,
      };
    }
  }

  async processUpgrades(schedule_id, token) {
    try {
      console.log(`Processing upgrades for schedule: ${schedule_id}`);
      
      const scheduleRes = await axios.get(`http://localhost:3000/available/${schedule_id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!scheduleRes.data.status) return;

      let availableSeats = scheduleRes.data.data;
      const scheduleInfo = availableSeats.length > 0 ? availableSeats[0].Schedule : null;
      if (!scheduleInfo) return;

      while (availableSeats.length > 0) {
        const wlBooking = await Booking.findOne({
          where: { schedule_id, booking_status: "waiting" },
          order: [["createdAt", "ASC"]],
          include: [{ model: Passenger, as: "Passengers" }]
        });

        if (!wlBooking) break;
        if (availableSeats.length < wlBooking.total_passengers) break;

        const allocated = availableSeats.slice(0, wlBooking.total_passengers);
        const seat_ids = allocated.map(s => s.seat_id);

        await axios.patch(`http://localhost:3000/book`, {
          seat_ids,
          booking_id: wlBooking.booking_id,
          mpin: "N/A" // Cron/System doesn't need MPIN if we skip middleware or handle it
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });

        wlBooking.booking_status = "confirmed";
        await wlBooking.save();

        const userRes = await axios.get(`http://localhost:8000/user/${wlBooking.user_id}`);
        if (userRes.data.status) {
          await axios.post("http://localhost:5001/notification/email/send-mail", {
            email: userRes.data.data.email,
            subject: "Ticket Upgraded - Confirmed",
            content: `Your booking for PNR ${wlBooking.Passengers[0]?.pnr_number} has been upgraded to CONFIRMED.`
          });
        }

        for (let i = 0; i < wlBooking.Passengers.length; i++) {
          await wlBooking.Passengers[i].update({
            seat_id: seat_ids[i],
            waiting_list_number: null,
            coach_number: allocated[i].coach_number,
            seat_number: allocated[i].seat_number,
            seat_type: allocated[i].seat_type
          });
        }

        availableSeats = availableSeats.slice(wlBooking.total_passengers);
        console.log(`Upgraded Waiting booking ${wlBooking.booking_id} to CONFIRMED`);
      }

    } catch (error) {
      console.error("Upgrade process failed:", error.message);
    }
  }

  async getUserBookings(user_id) {
    try {
      const bookings = await Booking.findAll({
        where: { user_id },
        include: [{ model: Passenger, as: "Passengers" }],
        order: [["createdAt", "DESC"]]
      });

      return {
        status: true,
        statusCode: statusCodes.HTTP_OK,
        message: "User bookings fetched successfully",
        data: bookings,
      };
    } catch (error) {
      return {
        status: false,
        statusCode: statusCodes.HTTP_INTERNAL_SERVER_ERROR,
        message: error.message,
      };
    }
  }
}

module.exports = new BookingService();