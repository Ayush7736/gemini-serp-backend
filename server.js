// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const SerpApi = require('serpapi');
const { GoogleGenAI } = require('@google/genai');

const app = express();
app.use(express.json());
app.use(cors({ origin: '*' })); // update later with frontend domain

const SERPAPI_KEY = process.env.SERPAPI_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const PORT = process.env.PORT || 3000;

async function serpSearch(query, numResults = 5) {
  const client = new SerpApi.GoogleSearch({ api_key: SERPAPI_KEY });
  return new Promise((resolve, reject) => {
    client.json({ q: query, num: numResults, engine: 'google' }, (data) => {
      if (!data) return reject(new Error('No data'));
      const items = (data.organic_results || []).slice(0, numResults).map((r) => ({
        title: r.title,
        snippet: r.snippet,
        link: r.link,
      }));
      resolve(items);
    });
  });
}

async function geminiSummarize(query, items) {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const prompt = `
Query: ${query}
Results:
${items.map(i => `${i.title}\n${i.snippet}\n${i.link}`).join('\n\n')}
Summarize concisely and list useful links.
  `;
  const resp = await ai.models.generateContent({
    model: 'gemini-2.0-flash',
    contents: prompt
  });
  return resp.text || 'No summary';
}

app.post('/api/search', async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: 'Query missing' });
    const results = await serpSearch(query);
    const summary = await geminiSummarize(query, results);
    res.json({ query, summary, results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => console.log(`API running on ${PORT}`));
