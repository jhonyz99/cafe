import express from 'express';
import gtts from 'gtts';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';

const router = express.Router();

// Rate limit TTS to prevent abuse (e.g., 30 requests per minute per IP)
const ttsLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: 'Too many TTS requests from this IP, please try again shortly.'
});

const ttsSchema = z.object({
    text: z.string().min(1).max(200)
});

// Public TTS endpoint for numeric announcements (no auth required)
router.get('/tts', ttsLimiter, (req, res) => {
    const { text } = req.query;
    const result = ttsSchema.safeParse({ text });

    if (!result.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: result.error.errors.map(e => ({ path: e.path, message: e.message }))
        });
    }

    try {
        console.log(`Generating TTS for text: "${text}" in Amharic`);
        const speech = new gtts(text, 'am');
        res.setHeader('Content-Type', 'audio/mpeg');

        speech.stream().on('error', (err) => {
            console.error('Stream Error:', err);
            if (!res.headersSent) res.status(500).json({ error: 'Stream failed' });
        }).pipe(res);

        console.log(`TTS stream piped for: "${text}"`);
    } catch (error) {
        console.error('gTTS Catch Error:', error);
        if (!res.headersSent) res.status(500).json({ error: 'Failed to generate speech' });
    }
});

export default router;
