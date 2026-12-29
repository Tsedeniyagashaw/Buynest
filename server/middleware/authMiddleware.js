const jwt = require("jsonwebtoken");

const User = require("../models/user");

const protect = async (req, res, next) => {
    try {
        let token;

        if (
            req.headers.authorization &&
            req.headers.authorization.startsWith("Bearer")
        ){
            token = req.headers.authorization.split(" ")[1];

        }

        if (!token){
            return res.status(401).json({
                message: "Not Authorized, No Token",
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );
        // Check the database so blocked or deleted accounts lose access immediately.
        const user = await User.findById(decoded.id).select("role isBlocked");
        if (!user || user.isBlocked) {
            return res.status(403).json({ message: "Your account is not active" });
        }
        req.user = { id: decoded.id, role: user.role };

        next();
    }
    catch (error) {
        res.status(401).json({
            message: "Not Authorized, Token Failed"
        });
    }
};



module.exports = { protect };