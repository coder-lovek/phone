const User = require('../models/userModel');
const bcrypt = require('bcrypt');
const { validationResult } = require('express-validator');
const mailer = require('../helpers/mailer');
const randomstring = require('randomstring');
const PasswordReset = require('../models/passwordReset');
const jwt = require('jsonwebtoken')
const BlackList = require('../models/blackList')
const path = require('path')

const { deleteFile } = require('../helpers/deleteFile');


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

const forgotPassword = async (req, res) => {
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
        const randomString = randomstring.generate();

        const msg = '<p> Hi ' + userData.name + ',please click <a href="http://127.0.0.1:3000/reset-password?token=' + randomString + '"> here to reset</a></p>'

        await PasswordReset.deleteMany({ user_id: userData._id })
        const passwordReset = new PasswordReset({
            user_id: userData._id,
            token: randomString
        })
        await passwordReset.save()
        mailer.sendMail(userData.email, 'Reset password', msg)

        return res.status(200).json({
            success: true,
            msg: 'Link sent to reset'
        })
    } catch (error) {
        return res.status(400).json({
            success: false,
            msg: error.message,
        });
    }

}

const resetPassword = async (req, res) => {
    try {
        if (!req.query.token) {
            return res.status(404).render('404');
        }

        const resetData = await PasswordReset.findOne({ token: req.query.token });

        if (!resetData) {
            return res.status(404).render('404');
        }

        return res.render('reset-password', { resetData });

    } catch (error) {
        console.error("Reset password error:", error);
        return res.status(500).render('404');
    }
};

const updatePassword = async (req, res) => {
    try {
        const { user_id, password, c_password } = req.body;
        const resetData = await PasswordReset.findOne({ user_id });

        if (!resetData) {
            return res.render("reset-password", { resetData: { user_id }, error: "Invalid reset request" });
        }

        if (password !== c_password) {
            return res.render("reset-password", { resetData: { user_id }, error: "Passwords do not match" });
        }
        const hashedPassword = await bcrypt.hash(c_password, 10);
        await User.findByIdAndUpdate({ _id: user_id }, {
            $set: {
                password: hashedPassword
            }
        })
        PasswordReset.deleteMany({ user_id })
        return res.redirect('/reset-success')
    } catch (error) {
        return res.render("404");
    }
};

const resetSuccess = async (req, res) => {
    try {
        return res.render('reset-success')

    } catch (error) {
        return res.render('404')
    }
}

const generateAccessToken = async (user) => {
    const token = jwt.sign(user, process.env.ACCESS_TOKEN_SECRET, { expiresIn: "2h" })
    return token;
}
const generateRefreshToken = async (user) => {
    const token = jwt.sign(user, process.env.ACCESS_TOKEN_SECRET, { expiresIn: "4h" })
    return token;
}

const loginUser = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                msg: 'errors',
                errors: errors.array()
            })
        }
        const { email, password } = req.body;

        const userData = await User.findOne({ email });
        if (!userData) {
            return res.status(401).json({
                success: false,
                msg: "Email and password are incorrect!",
            });
        }
        const passwordMatch = await bcrypt.compare(password, userData.password);
        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                msg: "Email and password are incorrect!",
            });
        }
        if (userData.is_verified == 0) {
            return res.status(401).json({
                success: false,
                msg: "please verify your account!",
            });
        }

        const accessToken = await generateAccessToken({ user: userData })
        const refreshToken = await generateRefreshToken({ user: userData })
        return res.status(200).json({
            success: true,
            msg: "Login success",
            user: userData,
            accessToken: accessToken,
            refreshToken: refreshToken,
            tokenType: "Bearer"
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            msg: error.message,
        });
    }

}

const userProfile = async (req, res) => {
    try {
        const userData = req.user.user;
        return res.status(200).json({
            success: true,
            msg: 'user profile data',
            data: userData
        })

    } catch (error) {
        return res.status(400).json({
            success: false,
            msg: error.message,
        });

    }
}
const updateProfile = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                msg: 'errors',
                errors: errors.array()
            })
        }
        const { name, mobile } = req.body;
        const data = {
            name,
            mobile
        }
        const user_id = req.user.user._id;
        if (req.file !== undefined) {
            data.image = 'images/' + req.file.filename;
            const oldUser = await User.findOne({ _id: user_id })

            const oldFilePath = path.join(__dirname, '../public/' + oldUser.image);

            deleteFile(oldFilePath)
        }
        const userData = await User.findByIdAndUpdate({ _id: user_id }, {
            $set: data
        }, { new: true })
        return res.status(400).json({
            success: true,
            msg: 'User updated success',
            user: userData
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            msg: error.message,
        });

    }
}
const refreshToken = async (req, res) => {
    try {
        const userId = req.user.user._id;
        const userData = await User.findOne({ _id: userId })

        const accessToken = await generateAccessToken({ user: userData })
        const refreshToken = await generateRefreshToken({ user: userData })

        return res.status(200).json({
            success: true,
            msg: 'token refreshed',
            accessToken: accessToken,
            refreshToken: refreshToken
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            msg: error.message,
        });
    }
}
const logout = async (req, res) => {
    try {
        const token = req.body?.token || req.query?.token || req.headers["authorization"];
        const bearer = token.split(' ');
        const bearerToken = bearer[1];

        const newBlackList=new BlackList({
            token:bearerToken
        })
        await newBlackList.save()

        return res.status(200).json({
            success:true,
            msg:"you are logged out"
        })
        
        res.setHeader('Clear-Site-Data','cookies','storage')
    } catch (error) {
        return res.status(400).json({
            success: false,
            msg: error.message,
        });

    }
}
const getAllUsers = async (req, res) => {
  try {
    const userId = req.user.user._id;
    const users = await User.find({ _id: { $ne: userId } });
    return res.status(200).json({
      success: true,
      msg: "all users",
      data: users,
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
    sendMailVerification,
    forgotPassword,
    resetPassword,
    updatePassword,
    resetSuccess,
    loginUser,
    userProfile,
    updateProfile,
    refreshToken,
    logout,
    getAllUsers
};
