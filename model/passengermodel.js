const { DataTypes } = require("sequelize");
const { sequelize } = require("../db/db");

const Passenger = sequelize.define(
  "Passenger",
  {
    passenger_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    booking_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    seat_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    pnr_number: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },

    train_number: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },

    coach_number: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },

    seat_number: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },

    seat_type: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },

    waiting_list_number: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    age: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    gender: {
      type: DataTypes.ENUM("male", "female", "other"),
      allowNull: false,
    },
  },
  {
    tableName: "passengers",
    timestamps: true,
  }
);

const Booking = require("./bookingmodel");
Booking.hasMany(Passenger, { as: "Passengers", foreignKey: "booking_id" });
Passenger.belongsTo(Booking, { as: "Booking", foreignKey: "booking_id" });

module.exports = Passenger;
