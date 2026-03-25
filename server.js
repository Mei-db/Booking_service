const express = require("express");
const { connectDB } = require("./db/db");
const cron = require("./cron"); 

const app = express();

app.use(express.json());

const bookingRoutes = require("./router/bookingrouter");

app.use("/booking", bookingRoutes);

app.get("/", (req, res) => {
  res.send("Booking Service running");
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  cron(); 
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});