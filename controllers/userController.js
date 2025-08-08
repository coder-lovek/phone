const User = require('../models/userModel');
const bcrypt = require('bcrypt');
const { validationResult } = require('express-validator');

const userRegister = async (req, res) => {
    try {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                msg: "errors",
                errors:errors.array()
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

        return res.status(200).json({
            success: true,
            msg: 'Register Success',
            user: userData
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            msg: error.message
        });
    }
};

module.exports = {
    userRegister
};
