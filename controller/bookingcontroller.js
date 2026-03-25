const BookingService = require("../service/bookingservice");
const {
  sendErrorResponse,
  sendSuccessResponse,
} = require("../response/response");

class BookingController {

  async create(req, res) {
    const token = req.headers.authorization?.split(" ")[1];
    const result = await BookingService.createBooking(req.user.user_id, req.body, token);

    if (!result.status) {
      return sendErrorResponse(
        req,
        res,
        result.statusCode,
        result.message,
        result.data
      );
    }

    return sendSuccessResponse(
      req,
      res,
      result.statusCode,
      result.message,
      result.data,
    );
  }

  async cancel(req, res) {
    const result = await BookingService.cancelBooking(
      req.params.id,
      req.user.user_id,
      req.headers.authorization.split(" ")[1]
    );

    if (!result.status) {
      return sendErrorResponse(
        req,
        res,
        result.statusCode,
        result.message,
        result.data
      );
    }

    return sendSuccessResponse(
      req,
      res,
      result.statusCode,
      result.message,
      result.data
    );
  }

  async myBookings(req, res) {
    const result = await BookingService.getUserBookings(req.user.user_id);
    if (!result.status) {
      return sendErrorResponse(
        req,
        res,
        result.statusCode,
        result.message,
        result.data
      );
    }

    return sendSuccessResponse(
      req,
      res,
      result.statusCode,
      result.message,
      result.data,
    );
  }
}

module.exports = new BookingController();