const mongoose = require("mongoose")


const userSchema = new mongoose.Schema(
    {
        firstName: {
            type: String,
            required: true
        }, 
        middleName: {
            type: String,
            required: false
        },
        lastName: {
            type: String,
            required: function () { return !this.googleId; }
        },
        email:
        {
          type: String,
          required: true,
          unique: true

        },
        phoneNumber: {
            type: String,
            required: function () { return !this.googleId; }
        },
         password: 
        {
           type: String,
             default:null
        },
        googleId: String,
        resetTokenHash: { type: String, select: false },
        resetTokenExpires: { type: Date, select: false },
        profileImage: String,
        role: {
            type: String,
            enum: ["buyer", "seller", "admin", "deliverer"],
            default: "buyer"
        },
        payout: { account: String, name: String, paused: Boolean },
        zone: String,
        available: { type: Boolean, default: false },
        isApproved:{
            type: Boolean,
            default: false
        },
        approvalRevoked: { type: Boolean, default: false },
        isBlocked: {
    type: Boolean,
    default: false
}

    },
    {timestamps: true}
);

module.exports =
  mongoose.models.User ||
  mongoose.model("User", userSchema);