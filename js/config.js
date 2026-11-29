// Site settings. Edit these before deploying. See README.md.
export const CONFIG = {
  // Placeholder number. 971 50 000 0000 is not a real line. Replace with the agency's WhatsApp number, digits only.
  whatsappNumber: '971500000000',
  whatsappMessage: 'Hello Harbor & Key, I found you on your website and I would like to ask about a property.',

  // Optional n8n (or any) webhook. Each viewing request is POSTed here as JSON.
  // Leave empty to keep leads in this browser only. Can also be set at runtime from /admin.html.
  webhookUrl: '',

  // Optional AI backend for the chat assistant. Off by default. The scripted assistant works without it.
  // Any OpenAI-compatible /chat/completions endpoint. Do not put a secret key here on a public site,
  // point endpoint at your own proxy (an n8n workflow works) that adds the key server side.
  ai: {
    enabled: false,
    endpoint: '',
    model: '',
    apiKey: ''
  }
};
