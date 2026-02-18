import express from 'express';
import gtts from 'gtts';
import { z } from 'zod';
import auth from '../middleware/auth.js';

const router = express.Router();

const ttsSchema = z.object({
    text: z.string().min(1).max(200)
});

router.get('/tts', auth, (req, res) => {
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
