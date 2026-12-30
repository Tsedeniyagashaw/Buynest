const Product = require("../models/Product");
const User = require("../models/user");
const { hiddenSellerIds } = require("../utils/sellers");
const escapeRegex = require("../utils/escapeRegex");


const createProduct = async ( req, res) => {
    try{
        const seller = await User.findById(req.user.id);
        if (!seller) {
    return res.status(404).json({
        message: "User not found"
    });
}

if (seller.role !== "seller") {
    return res.status(403).json({
        message: "Only sellers can create products"
    });
}

        if(!seller.isApproved) {
            return res.status(403).json({
                message: "Seller not Approved!"
            })
        }      
        const { name, description, price, image, category, stock } = req.body;

        const product = await Product.create({
            name,
            description,
            price,
            image,
            category,
            stock: stock === "" ? undefined : stock,
            seller: req.user.id,

        });
        res.status(201).json(product);

    }

    catch(error){
        res.status(500).json({ message: error.message });

    }
};

const getProducts = async (req, res) => {
    try {
        const keyword = req.query.search
            ? {
                  name: {
                      $regex: escapeRegex(String(req.query.search)),
                      $options: "i",
                  },
              }
            : {};

   const products = await Product.find({
    ...keyword,
    isActive: { $ne: false },
    seller: { $nin: await hiddenSellerIds() }
})
            .populate("seller", "role");

        res.json(products);
    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

const getProductById = async( req, res) => {
    try {
        const product = await Product.findById(req.params.id).populate(
            "seller", "firstName lastName isBlocked approvalRevoked"
        );
        if(!product || product.seller?.isBlocked || product.seller?.approvalRevoked){
            return res.status(404).json({ message: "Product Not Found"});

        }
        const data = product.toObject();
        if (data.seller) { delete data.seller.isBlocked; delete data.seller.approvalRevoked; }
        res.json(data);

    }catch (error){
        res.status(500).json({ message: error.message });

    }
};

const getNewProducts = async (req, res) => {
    try {
        const products = await Product.find({ isActive: { $ne: false }, seller: { $nin: await hiddenSellerIds() } })
            .sort({ createdAt: -1 }) 
            .limit(8);

        res.json(products);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getMyProducts = async (req, res) => {
    try {
        const products = await Product.find({
            seller: req.user.id,
            isActive: { $ne: false },
        });
        res.json(products);
    }
    catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
}

const updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (product.seller.toString() !== req.user.id) {
      return res.status(403).json({
        message: "Not authorized to update this product!",
      });
    }

    const allowedFields = ["name", "description", "price", "image", "category", "stock"];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        product[field] = req.body[field];
      }
    });

    const updatedProduct = await product.save({ validateModifiedOnly: true });

    res.json(updatedProduct);
  } catch (error) {
    console.log("UPDATE ERROR:", error);

    res.status(500).json({
      message: error.message,
    });
  }
};

const deleteProduct = async(req,res)=>{
    try{

        const product = await Product.findById(req.params.id);

        if(!product){
            return res.status(404).json({
                message:"Product not found"
            });
        }


        // make sure seller owns the product
        if(product.seller.toString() !== req.user.id){
            return res.status(403).json({
                message:"You are not allowed to delete this product"
            });
        }


        product.isActive = false;

        await product.save();


        res.json({
            message:"Product removed from store"
        });


    }catch(error){

        res.status(500).json({
            message:error.message
        });

    }
}

module.exports = {
   getNewProducts, createProduct, getProducts, getProductById, getMyProducts,updateProduct, deleteProduct
}