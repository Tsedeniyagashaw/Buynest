const User = require("../models/user");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { insights } = require("../utils/dashboard");
const { documentStatus } = require("../utils/documents");
const { unverified } = require("../utils/emailVerification");
const mailer = require("../utils/mailer");

const getAllUsers = async (req, res) => {
    try {
        const users = await User.find().select("-password");
        res.json(users);
    }
    catch (error){
        res.status(500).json({
            message: error.message
        });
    }
};


const getAdminProfile = async (req,res) => {
    try {
        const admin  = await User.findById(req.user.id).select("firstName lastName");

        if(!admin) {
            return res.status(404).json({ message: "Admin not Found"});
        }
        res.json(admin);
    }
    catch (err) {
        res.status(500).json({ message: err.message });
    }
}

const getPendingSellers = async (req, res) => {
    try {
        const sellers = await User.find({
            role: { $in: ["seller", "deliverer"] },
            isApproved: false
        }).select("-password");
        res.json(sellers);
    }
    catch(error) {
        res.status(500).json({
            message: error.message
        });
    }
};


const approveSeller = async (req, res) => {
    try {
        const seller = await User.findById(req.params.id);

        if (!seller) {
            return res.status(404).json({
                message: "Seller not Found!"
            });
        }

        const approving = req.body.isApproved && !seller.isApproved;
        // New applicants need their papers. Restoring a revoked account does not.
        if (approving && !seller.approvalRevoked) {
            if (await unverified(seller._id)) {
                return res.status(400).json({ message: "This person has not confirmed their email yet" });
            }
            const documents = await documentStatus(seller);
            if (!documents.complete) {
                const missing = documents.required.filter((k) => !documents.uploaded.includes(k));
                return res.status(400).json({ message: `Missing documents: ${missing.join(", ").replaceAll("_", " ")}` });
            }
        }

        seller.approvalRevoked = !req.body.isApproved && (seller.isApproved || seller.approvalRevoked);
        seller.isApproved = req.body.isApproved;

        await seller.save();
        if (approving) {
            mailer.sendMail({ to: seller.email, subject: "Your BuyNest account is approved",
                text: `You can now start: ${mailer.appUrl()}` }).catch((error) => console.error("Email failed:", error.message));
        }

        res.json({
            message: seller.isApproved
                ? "Seller approved successfully"
                : "Seller approval revoked successfully",
            seller,
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};

const getAllOrders =async (req, res) => {
    try{
        const orders = await Order.find()
        .populate("user", "firstName lastName email")
        .populate("orderItems.product", "name");
        res.json(orders);
    }
    catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};

const getAllSellers = async (req, res) => {
    try {
        const sellers = await User.find({ role: { $in: ["seller", "deliverer"] } })
            .select("-password");

        res.json(sellers);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getAllProducts = async (req, res) => {
    try {
        const products = await Product.find()
        .populate("seller", "email role");
    
        res.json(products);
    }
    catch (error){
        res.status(500).json({
            message: error.message
        })
    }
}

const deleteProductAdmin = async (req, res) =>{
    try {
        const product = await Product.findById(req.params.id);

        if(!product) {
            return res.status(404).json({
                message: "product not found!"
            });
        }
        await product.deleteOne();

        res.json({
            message: "Product deleted successfully!"
        });
    }
    catch (error) {
        res.status(500).json({
            message: error.message
        })
    }
}

const toggleUserBlock = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        if (user.role === "admin") {
            return res.status(403).json({
                message: "Admins cannot be suspended"
            });
        }

        user.isBlocked = !user.isBlocked;

        await user.save();

        res.json({
            message: user.isBlocked
                ? "User suspended successfully"
                : "User activated successfully",
            user
        });

    } catch(error) {
        res.status(500).json({
            message: error.message
        });
    }
};

const toggleProductStatus = async(req,res)=>{

    try{

        const product = await Product.findById(req.params.id);


        if(!product){
            return res.status(404).json({
                message:"Product not found"
            });
        }


        product.isActive = !product.isActive;


        await product.save();


        res.json({
            message: product.isActive
                ? "Product activated successfully"
                : "Product deactivated successfully",

            product
        });


    }
    catch(error){

        res.status(500).json({
            message:error.message
        });

    }

};

const getAdminStats = async (req, res) => {
  try {
    const [
      users,
      products,
      orders,
      sellers,
      pendingSellers
    ] = await Promise.all([
      User.countDocuments(),
      Product.countDocuments(),
      Order.countDocuments(),
      User.countDocuments({ role: "seller" }),
      User.countDocuments({ role: "seller", isApproved: false })
    ]);

    const statuses = ["pending", "paid", "shipped", "delivered", "cancelled", "returned"];
    const [counts, recentOrders, refundsNeeded, shop] = await Promise.all([
      Promise.all(statuses.map((status) => Order.countDocuments({ status }))),
      Order.find().sort({ createdAt: -1 }).limit(5)
        .select("user totalPrice status createdAt").populate("user", "firstName lastName"),
      Order.countDocuments({ $expr: { $gt: [{ $size: { $setDifference: [
        { $ifNull: ["$extraPayments", []] }, { $ifNull: ["$refundedPayments", []] }] } }, 0] } }),
      insights()
    ]);

    res.json({
      ...shop,
      orderStatus: Object.fromEntries(statuses.map((status, i) => [status, counts[i]])),
      recentOrders,
      refundsNeeded,
      users,
      products,
      orders,
      sellers,
      pendingSellers
    });

  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
};



module.exports = { getAllUsers, getAdminProfile, getPendingSellers, approveSeller, 
    getAllOrders, getAllProducts, getAdminStats, deleteProductAdmin, getAllSellers, toggleUserBlock, toggleProductStatus };