const User = require('../models/userModel');
const bcrypt = require('bcrypt');
const { validationResult } = require('express-validator');
const mailer = require('../helpers/mailer');

const userRegister = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                msg: "Validation errors",
                errors: errors.array()
            });
        }

        const { name, email, mobile, password } = req.body;

        const isExists = await User.findOne({ email });
        if (isExists) {
            return res.status(400).json({
                success: false,
                msg: "Email already exists"
            });
        }

        const hashPassword = await bcrypt.hash(password, 10);
        const user = new User({
            name,
            email,
            mobile,
            password: hashPassword,
            image: 'images/' + req.file.filename
        });

        const userData = await user.save();

        const msg = `
            <p>Thank you for registering ${name}</p>  
            <a style="background:blue;color:white;padding:10px 20px;text-decoration:none;border-radius:5px;" 
               href="http://127.0.0.1:3000/mail-verification?id=${userData.id}">
               Verify Email
            </a>
        `;

        await mailer.sendMail(email, 'Mail verification', msg);

        return res.status(200).json({
            success: true,
            msg: 'Register Success. Please check your email for verification link.',
            user: userData
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            msg: error.message
        });
    }
};

const mailVerification = async (req, res) => {
    try {
        if (!req.query.id) {
            return res.render('404');
        }

        const userData = await User.findOne({ _id: req.query.id });

        if (userData) {
            await User.updateOne({ _id: req.query.id }, { $set: { is_verified: 1 } });
            return res.render('mail-verification', { message: 'Email verified successfully' });
        } else {
            return res.render('mail-verification', { message: 'User not found' });
        }

    } catch (error) {
        console.log(error.message);
        return res.render('404');
    }
};

const sendMailVerification = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                msg: "Email is not valid",
                errors: errors.array()
            });
        }

        const { email } = req.body;
        const userData = await User.findOne({ email });

        if (!userData) {
            return res.status(400).json({
                success: false,
                msg: "Email doesn't exist",
            });
        }

        if (userData.is_verified == 1) {
            return res.status(200).json({
                success: true,
                msg: userData.email + " already verified",
            });
        }

        const CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
        const msg = `
            <p>Thank you for registering ${userData.name}</p>  
            <a style="background:blue;color:white;padding:10px 20px;text-decoration:none;border-radius:5px;" 
               href="${CLIENT_URL}/mail-verification?id=${userData.id}">
               Verify Email
            </a>
        `;

        await mailer.sendMail(userData.email, 'Mail verification', msg);

        return res.status(200).json({
            success: true,
            msg: 'Please check your email for verification link.',
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            msg: error.message,
        });
    }
};

module.exports = {
    userRegister,
    mailVerification,
    sendMailVerification
};
