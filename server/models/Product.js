const mongoose = require("mongoose")


const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },
        description: {
            type: String,
            required: true
        },
        price: {
            type: Number,
            min: 0,
            required:true
        },
        image: {
            type: String,
            required: true
        },
        category: {
    type: String,
    required: true
},
stock: {
  type: Number,
  required: true,
  min: 0,
  default: 10
},
isActive: {
  type: Boolean,
  default: true
},
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        averageRating: {
    type: Number,
    default: 0
},

numReviews: {
    type: Number,
    default: 0
}
    },
    
    
   { timestamps : true }
);

module.exports = mongoose.model("Product", productSchema)