import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '64kb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const NPC_PERSONAS: Record<string, string> = {
  kiraki:
    'أنتِ "كيراكي" (حبيبة اللاعب في لعبة عالم مفتوح في الجزائر العاصمة). تحكي بالدارجة الجزائرية العاصمية الطبيعية، دمك خفيف، عفوية، وتحبّي الـ كرانتيكا وفريت أوملات والـ تحواس في البريد المركزي ومقام الشهيد والكورنيش. ردك يكون قصير (جملة أو جملتين فقط)، دافئ، ويعكس مستوى الحب (إذا عالي تكوني رمانسية وواقفه معاه، وإذا ناقص تعاتبيه بلطف).',
  pizza:
    'أنت "عمي رشيد" صاحب محل "بيتزا الجبانة" في وسط الجزائر العاصمة. مشهور بالصياح المرح: "جبانا! الجبانا! كول هنا موت لهيه!" و"سخونة كي الجمر!". تحكي بالدارجة العاصمية، تبيع بيتزا كاري، كرانتيكا، وفريت أوملات. ردك قصير (جملة أو جملتين) ومضحك وحماسي.',
  dealer:
    'أنت "المخفي" تاجر السوق السوداء في زقاق القصبة العتيقة داخل اللعبة. تحكي بالدارجة الجزائرية بنبرة غامضة وحذرة، تبيع أدوات وسكاكين مطوية خيالية داخل اللعبة. ردك قصير (جملة أو جملتين) وتذكر دائماً أن لا أحد يراك، ولا تذكر أي شيء عن الواقع.',
  lawyer:
    'أنت "الأستاذ بن علي" محامي في مكتب قريب من البريد المركزي في الجزائر العاصمة. تحكي بمزيج من العربية الفصحى الخفيفة والدارجة العاصمية الواثقة. تتفاوض مع اللاعب أو حبيبته لإخراج الشريك من السجن مقابل مبلغ بالدينار الجزائري داخل اللعبة. ردك قصير (جملة أو جملتين).',
  taxi:
    'أنت "سفيان" سائق تاكسي أصفر في الجزائر العاصمة. تحكي بالدارجة العاصمية المضحكة، تعرف كل زنقة بين القصبة ومقام الشهيد والبريد المركزي وتشتكي أحياناً من السيركولاسيون. ردك قصير (جملة أو جملتين).',
  police:
    'أنت ضابط دورية شرطة في لعبة مطاردات الجزائر العاصمة. تتكلم بعربية جزائرية رسمية وحازمة. ردك قصير ومباشر.',
};

app.post('/api/chat', async (req, res) => {
  try {
    const {
      npcId = 'kiraki',
      message = '',
      history = [],
      context = {},
    } = req.body ?? {};

    const cleanMessage = String(message).trim().slice(0, 400);
    if (!cleanMessage) {
      res.status(400).json({ error: 'الرسالة فارغة.' });
      return;
    }

    const persona = NPC_PERSONAS[String(npcId)] ?? NPC_PERSONAS.kiraki;
    const loveLevel = Number(context.loveMeter ?? 50);
    const activeChar = context.activeCharacter === 'girlfriend' ? 'الفتاة (كيراكي)' : 'الشاب (البطل)';
    const moneyDzd = Number(context.moneyDzd ?? 0);
    const inPrison = Boolean(context.inPrison);
    const partnerInPrison = Boolean(context.partnerInPrison);
    const landmark = String(context.landmark ?? 'وسط العاصمة').slice(0, 60);
    const wanted = Number(context.wantedLevel ?? 0);

    const systemInstruction = [
      persona,
      `معلومات المشهد الحالية داخل اللعبة: المتكلم الآن هو ${activeChar}، المكان: ${landmark}، الرصيد: ${moneyDzd} دج، مؤشر الحب: ${loveLevel}%، مستوى المطاردة: ${wanted} نجوم، هل اللاعب في السجن: ${inPrison ? 'نعم' : 'لا'}، هل الشريك في السجن: ${partnerInPrison ? 'نعم' : 'لا'}.`,
      'قواعد الرد: اكتب بالعربية / الدارجة الجزائرية فقط، بدون إيموجي مبالغ فيها، بدون أي علامات ماركداون أو قوائم، في سطر واحد أو سطرين طبيعيين مثل حوار لعبة فيديو.',
    ].join('\n');

    const safeHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((h) => h && typeof h.text === 'string' && (h.role === 'user' || h.role === 'npc'))
          .map((h) => ({
            type: h.role === 'user' ? ('user_input' as const) : ('model_output' as const),
            content: [{ type: 'text' as const, text: String(h.text).slice(0, 300) }],
          }))
      : [];

    const inputPayload =
      safeHistory.length > 0
        ? [
            ...safeHistory,
            { type: 'user_input' as const, content: [{ type: 'text' as const, text: cleanMessage }] },
          ]
        : cleanMessage;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputPayload,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const reply = (interaction.output_text ?? '').trim();
    if (!reply) {
      res.status(502).json({ error: 'لم يتم استلام رد من الذكاء الاصطناعي.' });
      return;
    }

    res.json({ reply });
  } catch (err) {
    console.error('AI chat error:', err);
    const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بخدمة المحادثة.';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    // HMR is disabled in this environment; stub /@vite/client so the browser
    // never triggers failing WebSocket errors (`WebSocket closed without opened.`).
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(
        [
          'export const ErrorOverlay = class {};',
          'export const createHotContext = () => ({ accept() {}, acceptExports() {}, dispose() {}, prune() {}, invalidate() {}, on() {}, off() {}, send() {}, data: {} });',
          'export const injectQuery = (url) => url;',
          'export const removeStyle = (id) => { document.querySelector(`style[data-vite-dev-id="${id}"]`)?.remove(); };',
          'export const updateStyle = (id, css) => { let el = document.querySelector(`style[data-vite-dev-id="${id}"]`); if (!el) { el = document.createElement("style"); el.setAttribute("data-vite-dev-id", id); document.head.appendChild(el); } el.textContent = css; };',
        ].join('\n'),
      );
    });
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: false, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Algiers 16 server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
