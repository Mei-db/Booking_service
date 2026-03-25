const axios = require("axios");

const secureAction = async (req, res, next) => {
  try {
    const { mpin } = req.body;
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        status: false,
        message: "No token provided",
      });
    }

    const profileRes = await axios.get("http://localhost:8000/user/me", {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: (status) => status < 500,
    });

    if (profileRes.status !== 200 || !profileRes.data.status) {
      return res.status(profileRes.status).json({
        status: false,
        message: "Could not verify user profile with User Service",
      });
    }

    const user = profileRes.data.data;

    if (!user.adhaar_no) {
      return res.status(403).json({
        status: false,
        message: "Aadhaar verification required",
      });
    }

    if (!user.mpin) {
      return res.status(403).json({
        status: false,
        message: "MPIN not set",
      });
    }

    if (!mpin || user.mpin !== mpin) {
      return res.status(403).json({
        status: false,
        message: "Invalid MPIN",
      });
    }

    if (user.status !== "active") {
      return res.status(403).json({
        status: false,
        message: "User inactive",
      });
    }

    next();
  } catch (err) {
    return res.status(500).json({
      status: false,
      message: "Secure action verification failed: " + err.message,
    });
  }
};

module.exports = secureAction;
