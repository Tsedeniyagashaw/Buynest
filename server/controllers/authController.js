const { isStrongPassword, PASSWORD_MESSAGE } = require("../utils/password");
const jwt = require("jsonwebtoken")
const User = require('../models/user')
const bcrypt = require("bcryptjs");
const Notification = require("../models/Notification");
const { sendVerification, confirm, isRequired } = require("../utils/emailVerification");
const { OAuth2Client } = require("google-auth-library");
const { sendMail } = require("../utils/mailer");

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const needsApproval = (role) => role === "seller" || role === "deliverer";

const tellAdmins = async (user) => {
    if (!needsApproval(user.role)) return;
    const admins = await User.find({ role: "admin" });
    for (const admin of admins) {
        await Notification.create({
            user: admin._id,
            type: "seller",
            message: `${user.firstName} ${user.lastName} registered as a ${user.role} and needs approval.`
        });
    }
};

// Tells the admins, and tells a new seller or deliverer what to do next.
const welcome = async (user) => {
    if (!needsApproval(user.role)) return;
    await tellAdmins(user);
    const message = user.role === "seller"
        ? "Welcome! Upload your verification documents on your Profile page. You can list products once an admin approves you."
        : "Welcome! Upload your verification documents on your Profile page. You will get delivery jobs once an admin approves you.";
    await Notification.create({ user: user._id, type: "seller", message });
    // Email never blocks registration.
    sendMail({ to: user.email, subject: "Upload your BuyNest verification documents", text: message })
        .catch((error) => console.error("Welcome email failed:", error.message));
};

const register = async (req, res) => {
    try {
        const {firstName,middleName, lastName, email, phoneNumber,password, role } = req.body;

        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({ message: "A valid email and a password are required" });
        }
        if (!isStrongPassword(password)) {
            return res.status(400).json({ message: PASSWORD_MESSAGE });
        }

        const existingUser = await User.findOne({ email });

        if(existingUser){
            return res.status(400).json({ message: " User already exists"});}

        const hashedPassword = await bcrypt.hash(password, 10);

        // Public sign-up can only create buyers and sellers. Only a logged-in admin can create an admin.
        const isAdminRequest = req.user?.role === "admin";
        const safeRole = isAdminRequest ? role : (["seller", "deliverer"].includes(role) ? role : "buyer");

        const user = new User({ firstName, middleName, lastName, email, phoneNumber, password: hashedPassword, role: safeRole, emailVerified: isAdminRequest });
        await user.save();
        if (!isAdminRequest) await sendVerification(user).catch((error) => console.error("Verification failed:", error.message));

        // An admin creating an account stays logged in as themselves.
        if (isAdminRequest) {
            await tellAdmins(user);
            return res.status(201).json({ message: "User Registered successfully" });
        }

        await welcome(user);

        const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });

        res.status(201).json({
            message: "User Registered successfully",
            token,
            user: { id: user._id, email: user.email, role: user.role }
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

    const { credential, role, phoneNumber } = req.body;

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


    // The chosen role only counts for a new account. Existing accounts keep theirs.
    if (!user) {
      const newRole = needsApproval(role) ? role : "buyer";
      const phone = typeof phoneNumber === "string" ? phoneNumber.trim() : "";
      if (needsApproval(newRole) && !phone) {
        return res.status(400).json({ message: "Enter your phone number first" });
      }
      user = await User.create({
        firstName: given_name || name,
        lastName: family_name || "",
        email,
        googleId,
        profileImage: picture,
        phoneNumber: phone || undefined,
        role: newRole,
        emailVerified: true
      });
      await welcome(user);
    }

    // Google proves who owns the address. A password set before that proof may be someone else's.
    if (user.emailVerified === false) {
      user.emailVerified = true;
      user.password = null;
      await user.save();
    }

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
        const emailChanged = Boolean(email) && email !== user.email;
        user.email = req.body.email || user.email;
        if (emailChanged) user.emailVerified = false;
        user.phoneNumber = req.body.phoneNumber || user.phoneNumber;

        await user.save();
        if (emailChanged) await sendVerification(user);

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
        if (!isStrongPassword(newPassword)) {
            return res.status(400).json({ message: PASSWORD_MESSAGE });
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

const verifyEmail = async (req, res) => {
    try {
        const { token } = req.body || {};
        if (typeof token !== "string" || !(await confirm(token))) {
            return res.status(400).json({ message: "This link has expired. Sign in and ask for a new one." });
        }
        res.json({ message: "Email confirmed" });
    } catch (error) {
        console.error("Verification failed:", error.message);
        res.status(500).json({ message: "Something went wrong. Please try again." });
    }
};

const resendVerification = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (user.emailVerified !== false) return res.json({ message: "Your email is already confirmed" });
        if (!isRequired() && process.env.NODE_ENV === "production") {
            return res.status(503).json({ message: "Email is not set up on this server" });
        }
        await sendVerification(user);
        res.json({ message: "Check your email for the link" });
    } catch (error) {
        console.error("Verification failed:", error.message);
        res.status(500).json({ message: "Something went wrong. Please try again." });
    }
};

module.exports = { verifyEmail, resendVerification, register, login,googleLogin, authorizeRoles, getProfile, updateProfile, changePassword };