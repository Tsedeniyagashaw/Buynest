const Cart = require("../models/Cart");
const Product = require("../models/Product");

const { hiddenSellerIds } = require("../utils/sellers");

const isValidQuantity = (q) => Number.isInteger(q) && q >= 1;

// The cart with product details, dropping items whose product has been deleted.
const loadCart = async (userId) => {
    const cart = await Cart.findOne({ user: userId }).populate("items.product");
    if (cart?.items.some((item) => !item.product)) {
        cart.items = cart.items.filter((item) => item.product);
        await cart.save();
    }
    return cart;
};

const addToCart = async (req, res) => {
    try {
        const userId = req.user.id;
        const { productId, quantity = 1 } = req.body;

        if (!isValidQuantity(quantity)) {
            return res.status(400).json({ message: "Quantity must be a whole number of at least 1" });
        }
        const product = await Product.findById(productId);
        if (!product || product.isActive === false ||
            (await hiddenSellerIds()).some((id) => String(id) === String(product.seller))) {
            return res.status(404).json({ message: "Product is not available" });
        }

        let cart = await Cart.findOne({ user: userId});

        if (!cart) {
            cart = await Cart.create({
                user:userId,
                items: [],
            });
        }

        const existingItem = cart.items.find(
            (item) => item.product.toString() === productId
        );

        if ((existingItem?.quantity || 0) + quantity > product.stock) {
            return res.status(400).json({ message: `Only ${product.stock} in stock` });
        }

        if (existingItem) {
            existingItem.quantity += quantity;
        }
        else {
            cart.items.push({
                product: productId,
                quantity,
            })
        }
        await cart.save();

        const updatedCart = await loadCart(req.user.id);

        res.json(updatedCart);
    }
    catch (error){
        res.status(500).json({ message: error.message});
    }
};

const getCart = async (req, res) => {
    try {
        const cart = await loadCart(req.user.id);

        if(!cart){
            return res.json({ items: []});
        }

        res.json(cart);
    }
    catch(error){
        res.status(500).json({ message: error.message });
    }
};

const updateCartItem = async (req, res) => {
    try {
        const { productId, quantity } = req.body;

        if (!isValidQuantity(quantity)) {
            return res.status(400).json({ message: "Quantity must be a whole number of at least 1" });
        }
        const product = await Product.findById(productId);
        if (product && quantity > product.stock) {
            return res.status(400).json({ message: `Only ${product.stock} in stock` });
        }

        const cart = await Cart.findOne({ user: req.user.id });

           if (!cart) {
            return res.status(404).json({
                message: "Cart not found"
            });
        }
      

        const item = cart.items.find(
            i => i.product.toString() === productId 
        );

        if (!item) {
            return res.status(404).json({
                message: "Item not found in the cart"

            });
        }
        item.quantity = quantity;
await cart.save();

const updatedCart = await loadCart(req.user.id);

res.json(updatedCart);
    }

    catch(error){
        res.status(500).json({
            message: error.message
        })
    }
}

const removeFromCart = async (req, res) => {
    try {
        const { productId } = req.params;

        const cart = await Cart.findOne({ user: req.user.id });

           if (!cart) {
            return res.status(404).json({
                message: "Cart not found"
            });
        }
        cart.items = cart.items.filter(
            item => item.product.toString() !== productId
        );
        await cart.save();

       const updatedCart = await loadCart(req.user.id);

res.json(updatedCart);
    }
    catch (error){
        res.status(500).json({
            message: error.message
        });
    }
}

module.exports = { addToCart,  getCart, updateCartItem, removeFromCart}
