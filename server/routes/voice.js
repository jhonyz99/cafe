import express from 'express';
import gtts from 'gtts';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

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
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

router.get('/tts', ttsLimiter, async (req, res) => {
    const { text } = req.query;
    const result = ttsSchema.safeParse({ text });

    if (!result.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: result.error.errors.map(e => ({ path: e.path, message: e.message }))
        });
    }

    try {
        const t = String(text);
        const hash = crypto.createHash('md5').update(t).digest('hex');
        const filename = `tts-${hash}.mp3`;
        const filePath = path.join(uploadsDir, filename);

        // If we already generated this TTS before, serve the cached file
        if (fs.existsSync(filePath)) {
            console.log(`Serving cached TTS for: "${t}" -> ${filename}`);
            res.setHeader('Content-Type', 'audio/mpeg');
            res.setHeader('Cache-Control', 'public, max-age=86400');
            return res.sendFile(filePath);
        }

        // Try preferred languages in order, falling back if unsupported
        const languagesToTry = ['am', 'en'];
        let lastErr = null;
        for (const lang of languagesToTry) {
            try {
                console.log(`Attempting TTS for text: "${t}" using lang="${lang}"`);
                const speech = new gtts(t, lang);

                if (typeof speech.save === 'function') {
                    await new Promise((resolve, reject) => {
                        speech.save(filePath, (err) => {
                            if (err) return reject(err);
                            resolve(true);
                        });
                    });
                } else {
                    await new Promise((resolve, reject) => {
                        const writeStream = fs.createWriteStream(filePath);
                        speech.stream().on('error', (err) => {
                            writeStream.close();
                            reject(err);
                        }).pipe(writeStream);
                        writeStream.on('finish', resolve);
                        writeStream.on('error', (err) => reject(err));
                    });
                }

                console.log(`TTS saved: ${filename} (lang=${lang})`);
                res.setHeader('Content-Type', 'audio/mpeg');
                res.setHeader('Cache-Control', 'public, max-age=86400');
                return res.sendFile(filePath);
            } catch (err) {
                lastErr = err;
                console.warn(`TTS generation failed for lang=${lang}:`, err && err.message ? err.message : err);
                // If the error indicates language not supported, try next language
                if (String(err && err.message).toLowerCase().includes('language not supported')) {
                    continue;
                }
                // For other errors, break and report
                break;
            }
        }

        // If we reach here, all attempts failed
        console.error('All TTS attempts failed:', lastErr);
        if (!res.headersSent) res.status(500).json({ error: 'Failed to generate speech' });
    } catch (error) {
        console.error('gTTS Catch Error:', error);
        if (!res.headersSent) res.status(500).json({ error: 'Failed to generate speech' });
    }
});

export default router;
