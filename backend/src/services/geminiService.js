import { GoogleGenAI } from '@google/genai';

const LANGUAGE_NAMES = {
  en: 'English',
  hi: 'Hindi (हिन्दी, simple farmer-friendly language)',
  mr: 'Marathi (मराठी, simple farmer-friendly language)'
};

export async function generateAiGuidance({
  question,
  language = 'en',
  marketContext = [],
  dataMode = 'fallback'
}) {
  const langLabel = LANGUAGE_NAMES[language] || LANGUAGE_NAMES.en;
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  const contextSummary =
    marketContext.length > 0
      ? marketContext
          .slice(0, 12)
          .map(
            (r) =>
              `- ${r.commodity} (${r.variety}, Grade ${r.grade}) at ${r.market} (${r.district}, ${r.state}): Modal ₹${r.modal_price}/${r.unit} (Min ₹${r.min_price}, Max ₹${r.max_price}) | Source: ${r.source} | Date: ${r.price_date} | Updated: ${r.last_updated}`
          )
          .join('\n')
      : 'No matching market price records were found in the current database.';

  if (!apiKey) {
    return buildGroundedFallback({
      language,
      marketContext,
      dataMode,
      reason: 'GEMINI_API_KEY is not configured on the backend'
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `
You are MANDISETU AI Selling Assistant, helping Indian farmers make transparent, informed selling decisions.
Respond strictly in ${langLabel}.

CRITICAL GROUNDING RULES:
1. Use ONLY the retrieved market data provided below for any prices, markets, dates, or sources.
2. NEVER invent prices, buyers, profits, or market availability. If specific data is missing, clearly state that it is missing.
3. Explicitly note whether the retrieved market records are from Live AGMARKNET or the Reference Fallback Dataset (current mode: ${dataMode}).
4. Structure your response into two clear sections:
   - **Retrieved Market Data** (citing exact market, price, source, and date/timestamp)
   - **AI Advisory & Considerations** (explaining price differences, transport/handling factors, collective FPO selling benefits, and questions the farmer should ask buyers before selling — never guaranteeing outcomes).

Retrieved Market Context:
${contextSummary}

Farmer's Question:
${question}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt
    });

    const text = response?.text?.trim();
    if (!text) {
      throw new Error('Empty response received from Gemini API');
    }

    return {
      mode: 'gemini-live',
      isLive: true,
      model: 'gemini-2.5-flash',
      language,
      answer: text,
      retrievedRecordsCount: marketContext.length,
      dataMode,
      lastUpdated: marketContext[0]?.last_updated || new Date().toISOString(),
      sources: [...new Set(marketContext.map((m) => `${m.source} (${m.price_date})`))],
      disclaimer:
        'AI suggestions are advisory only and are not guaranteed selling outcomes. Always verify mandi rates and buyer terms before dispatch.'
    };
  } catch (err) {
    return buildGroundedFallback({
      language,
      marketContext,
      dataMode,
      reason: `Gemini API unavailable (${err.message})`
    });
  }
}

function buildGroundedFallback({ language, marketContext, dataMode, reason }) {
  const top = marketContext[0];
  const second = marketContext[1];

  const headers = {
    en: {
      verified: `Retrieved Market Data (${dataMode === 'live' ? 'AGMARKNET Live' : 'Fallback Reference Dataset'})`,
      advisory: 'Grounded Offline Advisory (Fallback Mode — Not a Guaranteed Outcome)',
      missing: 'No matching market records were found for your query.',
      checklist: [
        'Compare Net Realization = Gross Value − Transport − Handling − Mandi/Weighing fees.',
        'Confirm moisture/grade deductions and payment settlement timeline with a Verified Buyer.',
        'Consider pooling produce via an FPO group to negotiate better bulk transport and buyer rates.'
      ]
    },
    hi: {
      verified: `प्राप्त मंडी डेटा (${dataMode === 'live' ? 'AGMARKNET लाइव' : 'फ़ॉलबैक संदर्भ डेटा'})`,
      advisory: 'ऑफ़लाइन सलाह (फ़ॉलबैक मोड — गारंटीड लाभ नहीं)',
      missing: 'आपके प्रश्न के लिए कोई मंडी डेटा नहीं मिला।',
      checklist: [
        'शुद्ध आय (Net Realization) = कुल बिक्री मूल्य − परिवहन खर्च − हमाली/तुलाई − अन्य खर्च की तुलना करें।',
        'सत्यापित खरीदार (Verified Buyer) से ग्रेड, नमी कटौती और भुगतान की तारीख पहले तय करें।',
        'बेहतर भाव और कम परिवहन खर्च के लिए FPO समूह के साथ सामूहिक बिक्री पर विचार करें।'
      ]
    },
    mr: {
      verified: `उपलब्ध बाजारभाव डेटा (${dataMode === 'live' ? 'AGMARKNET थेट' : 'फॉलबॅक संदर्भ डेटा'})`,
      advisory: 'ऑफलाइन सल्ला (फॉलबॅक मोड — हमी उत्पन्न नाही)',
      missing: 'तुमच्या प्रश्नासाठी कोणताही बाजारभाव डेटा उपलब्ध नाही.',
      checklist: [
        'निव्वळ नफा (Net Realization) = एकूण विक्री − वाहतूक खर्च − हमाली/तोलणी − इतर खर्च तपासा.',
        'सत्यापित खरेदीदाराकडून (Verified Buyer) प्रतवारी, ओलावा कपात आणि पेमेंटची तारीख निश्चित करा.',
        'चांगला दर आणि कमी वाहतूक खर्चासाठी FPO गटाद्वारे सामूहिक विक्रीचा विचार करा.'
      ]
    }
  };

  const t = headers[language] || headers.en;
  const lines = [`### ${t.verified}`];

  if (!top) {
    lines.push(t.missing);
  } else {
    lines.push(
      `• **${top.commodity}** (${top.market}, ${top.state}): ₹${top.modal_price}/${top.unit} (Min ₹${top.min_price} – Max ₹${top.max_price}) | Source: ${top.source} | Date: ${top.price_date}`
    );
    if (second) {
      const diff = top.modal_price - second.modal_price;
      lines.push(
        `• **${second.commodity}** (${second.market}, ${second.state}): ₹${second.modal_price}/${second.unit} (Difference: ₹${Math.abs(diff)}/${top.unit}) | Source: ${second.source} | Date: ${second.price_date}`
      );
    }
  }

  lines.push('', `### ${t.advisory}`);
  for (const item of t.checklist) {
    lines.push(`- ${item}`);
  }
  if (reason) {
    lines.push('', `> Fallback Notice: ${reason}.`);
  }

  return {
    mode: 'fallback',
    isLive: false,
    model: 'offline-grounded',
    language,
    fallbackReason: reason,
    answer: lines.join('\n'),
    retrievedRecordsCount: marketContext.length,
    dataMode,
    lastUpdated: top?.last_updated || new Date().toISOString(),
    sources: [...new Set(marketContext.map((m) => `${m.source} (${m.price_date})`))],
    disclaimer:
      'Showing grounded fallback advisory from retrieved market records. Figures are not guaranteed outcomes.'
  };
}
