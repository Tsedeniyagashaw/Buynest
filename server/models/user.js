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
        lastStatement: String, // month of the last statement emailed, such as 2026-12
        emailVerified: Boolean, // missing on accounts made before verification existed
        verifyTokenHash: { type: String, select: false },
        verifyTokenExpires: { type: Date, select: false },
        verificationNote: String, // why the admin sent the documents back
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
        addresses: [{
            fullName: String, phone: String, city: String, subcity: String, address: String,
            isDefault: Boolean,
        }],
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