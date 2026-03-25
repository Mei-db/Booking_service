const sendSuccessResponse = (req, res, status, message, data) => {
  return res.status(status).json({
    status,
    message,
    data,
  });
};

const sendErrorResponse = (req, res, status, message, data) => {
  return res.status(status).json({
    status,
    message,
    data,
  });
};

module.exports = { sendErrorResponse, sendSuccessResponse };
