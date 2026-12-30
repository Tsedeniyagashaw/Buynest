const jwt = require("jsonwebtoken")
const User = require('../models/user')
const bcrypt = require("bcryptjs");
const Notification = require("../models/Notification");
const { OAuth2Client } = require("google-auth-library");

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const register = async (req, res) => {
    try {
        const {firstName,middleName, lastName, email, phoneNumber,password, role } = req.body;

        if (typeof email !== "string" || typeof password !== "string" || password.length < 6) {
            return res.status(400).json({ message: "A valid email and a password of at least 6 characters are required" });
        }

        const existingUser = await User.findOne({ email });

        if(existingUser){
            return res.status(400).json({ message: " User already exists"});}

        const hashedPassword = await bcrypt.hash(password, 10);

        // Public sign-up can only create buyers and sellers. Only a logged-in admin can create an admin.
        const isAdminRequest = req.user?.role === "admin";
        const safeRole = isAdminRequest ? role : (["seller", "deliverer"].includes(role) ? role : "buyer");

        const user = new User({ firstName, middleName, lastName, email, phoneNumber, password: hashedPassword, role: safeRole });
        await user.save();

        if (safeRole === "seller" || safeRole === "deliverer") {
            const admins = await User.find({ role: "admin"  });

            for (const admin of admins) {

                await Notification.create({ 
                        user: admin._id,
                        type: "seller",
                        message: `${firstName} ${lastName} registered as a ${safeRole} and needs approval.`
                    });   }  }

        res.status(201).json({
            message: "User Registered successfully"
                 })
             }
    catch(error){
        res.status(500).json({ message: error.message})
            }
        };

const login = async (req, res) => {
    try{
        const { email, password } = req.body;
        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({ message: "Invalid Credentials" });
        }
        const user = await User.findOne({ email });
    if(!user || !user.password){
        return res.status(400).json({
            message: "Invalid Credentials"
        })
    }  

if (user.isBlocked) {
return res.status(403).json({
    message: "Your account has been suspended. Please contact support."
}); }

const isMatch = await bcrypt.compare(password, user.password)

if(!isMatch){
    return res.status(400).json({
        message:"Invalid Credentials"
    }) }

const token = jwt.sign(
    {   id:user._id,
        role: user.role }, 
    
    process.env.JWT_SECRET,{
        expiresIn: "7d",
    }
        );

res.status(200).json({
    token,
    user: {
        id: user._id,
        email: user.email,
        role: user.role
        }
    });
    }


catch(error){
    res.status(500).json({
        message: error.message
    })
    }
};

const googleLogin = async (req, res) => {

  try {

    const { credential } = req.body;

    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    const { email, email_verified, given_name, family_name, name, picture, sub: googleId } = payload;
    if (!email_verified) {
      return res.status(401).json({ message: "Google email is not verified" });
    }

    let user = await User.findOne({ email });


    if (!user) {
      user = await User.create({
        firstName: given_name || name,
        lastName: family_name || "",
        email,
        googleId,
        profileImage: picture,
        role: "buyer"
      });  }


    if(user.isBlocked){
      return res.status(403).json({
        message:"Your account has been suspended."
      });
    }

    const token = jwt.sign(
      {
        id:user._id,
        role:user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn:"7d"
      }
    );

    res.status(200).json({

      token,
      user:{
        id:user._id,
        email:user.email,
        role:user.role
      }

    });

  } catch(error){

    res.status(500).json({
      message:error.message
    });

  }

};

const authorizeRoles = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)){
            return res.status(403).json({
                message: "Access Denied!"
            });
        }
        next();
    }
}

const getProfile = async (req, res) => {
    try {

        const user = await User.findById(req.user.id).select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json(user);

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }
};

const updateProfile = async (req, res) => {
    try {

        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const { email } = req.body;
        if (email && email !== user.email) {
            if (typeof email !== "string" || await User.exists({ email })) {
                return res.status(400).json({ message: "That email is already in use" });
            }
        }

        user.firstName = req.body.firstName || user.firstName;
        user.middleName = req.body.middleName || user.middleName;
        user.lastName = req.body.lastName || user.lastName;
        user.email = req.body.email || user.email;
        user.phoneNumber = req.body.phoneNumber || user.phoneNumber;

        await user.save();

        const { password, ...safeUser } = user.toObject();
        res.json({
            message: "Profile updated successfully",
            user: safeUser
        });

    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }
};

const changePassword = async (req, res) => {
    try {

        const { currentPassword, newPassword } = req.body;
        const user = await User.findById(req.user.id);

        if(!user){
            return res.status(404).json({
                message:"User not found"
            });
        }
        if (!user.password) {
            return res.status(400).json({ message: "This account signs in with Google and has no password" });
        }
        if (typeof newPassword !== "string" || newPassword.length < 6) {
            return res.status(400).json({ message: "New password must be at least 6 characters" });
        }

        const isMatch = await bcrypt.compare(
            currentPassword || "",
            user.password
        );

        if(!isMatch){
            return res.status(400).json({
                message:"Current password is incorrect"
            });
        }

        const hashedPassword = await bcrypt.hash(
            newPassword, 10
        );

        user.password = hashedPassword;

        await user.save();


        res.json({
            message:"Password changed successfully"
        });


    } catch(error){

        res.status(500).json({
            message:error.message
        });

    }
};

module.exports = { register, login,googleLogin, authorizeRoles, getProfile, updateProfile, changePassword };