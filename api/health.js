export default function handler(_req, res) {
  res.status(200).json({
    ok: true,
    service: 'churchflow-ai-v2',
    mode: 'public-web-isolated',
    desktopZipAvailable: false,
  });
}
