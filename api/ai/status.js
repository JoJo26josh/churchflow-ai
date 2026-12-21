export default function handler(_req, res) {
  res.status(200).json({
    hasDeepgramKey: Boolean(process.env.DEEPGRAM_API_KEY),
    hasOpenAiKey: Boolean(process.env.OPENAI_API_KEY),
    openAiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    mode: process.env.DEEPGRAM_API_KEY || process.env.OPENAI_API_KEY ? 'local-server' : 'offline-only',
  });
}
