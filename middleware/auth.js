const jwt = require("jsonwebtoken");
const BlackList = require("../models/blackList");
const config = process.env;

const verifytoken = async (req, res, next) => {
  let token = req.body?.token || req.query?.token || req.headers["authorization"];

  if (!token) {
    return res.status(403).json({
      success: false,
      msg: "token is required for auth",
    });
  }

  try {
    if (token.startsWith("Bearer ")) {
      token = token.split(" ")[1];
    }

    const blacklistToken = await BlackList.findOne({ token });

    if (blacklistToken) {
      return res.status(403).json({
        success: false,
        msg: "the session has expired",
      });
    }

    const decodedData = jwt.verify(token, config.ACCESS_TOKEN_SECRET);
    req.user = decodedData;

    next();
  } catch (error) {
    return res.status(403).json({
      success: false,
      msg: "invalid token",
    });
  }
};

module.exports = verifytoken;
