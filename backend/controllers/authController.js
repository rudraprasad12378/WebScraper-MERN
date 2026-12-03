const jwt = require("jsonwebtoken");
const User = require("../models/User");

const generateToken = (userId) => {
    if (!process.env.JWT_SECRET) {
        const error = new Error("JWT_SECRET is not configured on the server");
        error.statusCode = 500;
        throw error;
    }

    return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
        expiresIn: "7d"
    });
};

const formatUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt
});

const register = async (req, res, next) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide name, email, and password"
            });
        }

        const normalizedEmail = String(email).toLowerCase().trim();
        const existingUser = await User.findOne({ email: normalizedEmail });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists"
            });
        }

        const user = await User.create({
            name: String(name).trim(),
            email: normalizedEmail,
            password: String(password)
        });

        const token = generateToken(user._id);

        res.status(201).json({
            success: true,
            token,
            user: formatUser(user)
        });
    } catch (error) {
        next(error);
    }
};

const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide email and password"
            });
        }

        const normalizedEmail = String(email).toLowerCase().trim();
        const user = await User.findOne({ email: normalizedEmail }).select("+password");

        if (!user || !(await user.matchPassword(String(password)))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const token = generateToken(user._id);

        res.status(200).json({
            success: true,
            token,
            user: formatUser(user)
        });
    } catch (error) {
        next(error);
    }
};

const getMe = async (req, res) => {
    res.status(200).json({
        success: true,
        user: formatUser(req.user)
    });
};

module.exports = {
    register,
    login,
    getMe
};
