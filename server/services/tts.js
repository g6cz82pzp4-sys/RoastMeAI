'use strict';
// KI-Sprachausgabe über ElevenLabs (serverseitig, Schlüssel verlässt nie den Server).
const config = require('../config');
const { run } = require('../db');
const { HttpError } = require('../util');

const VOICE_SETTINGS = {
  announcer: { stability: 0.35, similarity_boost: 0.8, style: 0.6 },
  diva: { stability: 0.25, similarity_boost: 0.75, style: 0.85 },
  villain: { stability: 0.5, similarity_boost: 0.8, style: 0.5 },
  grandpa: { stability: 0.4, similarity_boost: 0.75, style: 0.7 },
};

async function synthesize({ userId, text, voice }) {
  if (!config.features.tts) throw new HttpError(503, 'tts_not_configured');
  const voiceId = config.tts.voices[voice] || config.tts.voices.announcer;
  const body = {
    text: text.slice(0, 2500),
    model_id: config.tts.model,
    voice_settings: { ...(VOICE_SETTINGS[voice] || VOICE_SETTINGS.announcer), use_speaker_boost: true },
  };
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': config.tts.apiKey, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify(body),
  });
  const chars = body.text.length;
  if (!res.ok) {
    run(`INSERT INTO ai_usage (user_id, kind, model, chars, cost_usd, status) VALUES (?,?,?,?,?,?)`, userId, 'tts', config.tts.model, 0, 0, 'error');
    console.error('[tts] error', res.status, await res.text().catch(() => ''));
    throw new HttpError(503, 'tts_unavailable');
  }
  const audio = Buffer.from(await res.arrayBuffer());
  run(`INSERT INTO ai_usage (user_id, kind, model, chars, cost_usd, status) VALUES (?,?,?,?,?,?)`,
    userId, 'tts', config.tts.model, chars, (chars / 1000) * config.tts.usdPer1kChars, 'ok');
  return audio;
}

module.exports = { synthesize, VOICES: Object.keys(VOICE_SETTINGS) };
