import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const auth = async (req, res, next) => {
    const token = req.header('x-auth-token');
    if (!token) return res.status(401).json({ error: 'No token, authorization denied' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Verify user still exists in database
        const user = await User.findOne({ id: decoded.id }).select('-password');
        if (!user) {
            return res.status(401).json({ error: 'User no longer exists, authorization denied' });
        }
        if (user.is_active === false) {
            return res.status(401).json({ error: 'Your account has been disabled.' });
        }

        req.user = user; // Attach full user object
        next();
    } catch (e) {
        res.status(401).json({ error: 'Token is not valid' });
    }
};

export default auth;
