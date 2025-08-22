const jwt = require("jsonwebtoken");
const BlackList = require("../models/blackList")
const config = process.env;
const verifytoken = async (req, res, next) => {

    const token = req.body?.token || req.query?.token || req.headers["authorization"];

    if (!token) {
        return res.status(403).json({
            success: false,
            msg: 'token is required for auth'
        });
    }

    try {
        const bearer = token.split(' ');
        const bearerToken = bearer[1];

        const blacklistToken = BlackList.findOne({ token: bearerToken });

        if (blacklistToken) {
            return res.status(403).json({
                success: false,
                msg: 'the session has expired'
            });
        }


        const decodedData = jwt.verify(bearerToken, config.ACCESS_TOKEN_SECRET);
        req.user = decodedData;


    } catch (error) {
        return res.status(403).json({
            success: false,
            msg: 'invalid token'
        });
    }

    return next();

}
module.exports = verifytoken