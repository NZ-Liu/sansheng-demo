export default async function handler(req, res) {
  const targetUrl = req.query.url;
  if (!targetUrl) {
    res.status(400).send('Missing url parameter');
    return;
  }

  try {
    const imageRes = await fetch(targetUrl);
    if (!imageRes.ok) {
      res.status(imageRes.status).send();
      return;
    }

    const contentType = imageRes.headers.get('content-type') || 'image/png';
    const buffer = Buffer.from(await imageRes.arrayBuffer());

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(buffer);
  } catch (e) {
    res.status(502).send('Proxy error');
  }
}
