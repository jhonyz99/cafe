import { z } from 'zod';

const validate = (schema) => (req, res, next) => {
    try {
        const parsed = schema.parse(req.body);
        // Allow schemas to transform/normalize input.
        req.body = parsed;
        next();
    } catch (err) {
        return res.status(400).json({
            error: 'Validation failed',
            details: err.errors.map(e => ({ path: e.path, message: e.message }))
        });
    }
};

export default validate;
