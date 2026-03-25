const { DataTypes } = require("sequelize");
const { sequelize } = require("../db/db");

const Booking = sequelize.define(
  "Booking",
  {
    booking_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    schedule_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    source_station_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    destination_station_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    total_passengers: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },

    total_amount: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    booking_status: {
      type: DataTypes.ENUM("confirmed", "waiting", "cancelled"),
      defaultValue: "confirmed",
    },
  },
  {
    tableName: "bookings",
    timestamps: true,
  }
);

module.exports = Booking;