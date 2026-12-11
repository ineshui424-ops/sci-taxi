const GAS_URL = process.env.GAS_WEB_APP_URL || "https://script.google.com/macros/s/AKfycbwJUQ5iXgDUY65AgPUnC_ns-WwmyO1tQNV3o1O6a3_Jtv9YEkt1QzH3uz_KBXZ64mF7FQ/exec";

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (!GAS_URL || GAS_URL === 'YOUR_GAS_URL_HERE' || !GAS_URL.startsWith('http')) {
    return res.status(500).json({
      status: 'error',
      message: 'GAS_URL not configured yet (please update api/gas.js or set GAS_WEB_APP_URL env var)'
    });
  }

  try {
    if (req.method === 'POST') {
      const bodyStr = typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body || {});

      const upstream = await fetch(GAS_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: bodyStr
      });
      const text = await upstream.text();
      return sendUpstreamJson(res, upstream.status, text);
    }

    const action = (req.query && req.query.action) ? String(req.query.action) : 'all';
    const extraParams = [];
    if (req.query) {
      Object.keys(req.query).forEach((k) => {
        if (k === 'action' || k === '_t') return;
        const val = req.query[k];
        if (val !== undefined && val !== null) {
          extraParams.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(val))}`);
        }
      });
    }
    const qsSuffix = extraParams.length ? `&${extraParams.join('&')}` : '';
    const upstreamUrl = `${GAS_URL}?action=${encodeURIComponent(action)}${qsSuffix}&_t=${Date.now()}`;
    const upstream = await fetch(upstreamUrl, {
      method: 'GET',
      redirect: 'follow'
    });
    const text = await upstream.text();
    return sendUpstreamJson(res, upstream.status, text);
  } catch (err) {
    return res.status(502).json({
      status: 'error',
      message: err && err.message ? err.message : 'Vercel proxy fetch failed'
    });
  }
};

function sendUpstreamJson(res, statusCode, text) {
  try {
    const parsed = JSON.parse(text);
    return res.status(200).json(parsed);
  } catch (_) {
    return res.status(502).json({
      status: 'error',
      upstreamStatus: statusCode,
      message: 'GAS returned non-JSON (check Anyone permission)'
    });
  }
}
