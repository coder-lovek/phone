const { check } = require('express-validator');

exports.registerValidator = [
    check('name', 'Name is required').not().isEmpty(),
    check('email', 'Give a valid email').isEmail().normalizeEmail({
        gmail_remove_dots: true
    }),
    check('mobile', 'Give a valid phone number').isLength({
        min: 10,
        max: 10
    }),
    check('password', 'Give a strong password').isStrongPassword({
        minLength: 6,
        minUppercase: 1,
        minLowercase: 1,
        minNumbers: 1
    }),
    check('image').custom((value, { req }) => {
        if (req.file.mimetype == 'image/jpeg' || req.file.mimetype == 'image/png') {
            return true;
        }
        else {
            return false;
        }

    }).withMessage("Please give png/jpeg format")





]

exports.sendMailVerificationValidator = [
    check('email', 'Give a valid email').isEmail().normalizeEmail({
        gmail_remove_dots: true
    }),

]
exports.passwordResetValidator = [
    check('email', 'Give a valid email').isEmail().normalizeEmail({
        gmail_remove_dots: true
    }),

]
exports.loginValidator = [
    check('email', 'Give a valid email').isEmail().normalizeEmail({
        gmail_remove_dots: true
    }),
    check('password', 'password is required').not().isEmpty(),

]
exports.updateProfileValidator = [
    check('name', 'Name is required').not().isEmpty(),
    check('mobile', 'Give a valid phone number').isLength({
        min: 10,
        max: 10
    }),
]