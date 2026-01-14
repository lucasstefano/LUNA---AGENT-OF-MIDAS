import { ai, CONFIG } from "./config.js";

export async function generateReply({
    userMessage,
    history,
    systemPrompt = "Você é Luna, uma assistente virtual amigável e prestativa. Responda de forma clara e concisa.",
}) {
      try {
        const chat = ai.chats.create({
            model: CONFIG.MODELS.RESPONSE,
            config: {
                systemInstruction: systemPrompt,
                generationConfig: {
                temperature: CONFIG.MODELS.TEMPERATURE,
                maxOutputTokens: CONFIG.MODELS.MAX_OUTPUT_TOKENS,
                },
            },
            history: history
                .filter(m => m.role !== "plan")
                .slice(-CONFIG.LIMITS.HISTORY)
                .map(m => ({
                role: m.role === "assistant" ? "model" : m.role,
                parts: [{ text: m.text }],
                })),
            });
        const res = await chat.sendMessage({ message: userMessage });
        
        const candidate = res.candidates?.[0];
        const parts = candidate?.content?.parts || [];
        const textPart = parts.find(p => p.text);

        let finalReply = textPart?.text;
        if (!finalReply) {
            console.warn("⚠️ [REPLY] Resposta vazia do Gemini. Usando fallback.");
            finalReply = "Houve um Problema. Poderia Repetir por favor?";
        }
        return finalReply.trim();

      } catch (error) {  
        console.error("Erro em generateReply:", error);
    }   


}

export async function generateDecision({ 
    userMessage,
    history,
    systemPrompt = "Você é Luna, uma assistente virtual amigável e prestativa. Responda de forma clara e concisa.",
    lead
 }) {
  try {
    const controllerChat = ai.chats.create({
      model: CONFIG.MODELS.DECISION,
      config: {
        responseMimeType: "application/json",
        systemInstruction: systemPrompt,
      },
      history: history
        .filter(m => m.role !== "plan")
        .slice(-20)
        .map(m => ({
          role: m.role === "assistant" ? "model" : m.role,
          parts: [{ text: m.text }],
        })),
    });

    const response = await Promise.race([
      controllerChat.sendMessage({
        message: JSON.stringify({ userMessage, lead }),
      }),
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("Decision timeout")),
          CONFIG.LIMITS.GEMINI_TIMEOUT_MS
        )
      ),
    ]);

    const rawText = response.text;
    const parsed = JSON.parse(rawText);

    return parsed;
  } catch (err) {
    console.error("❌ [DECISION ERROR]:", err.message);
    return sanitizeDecision({});
  }
}


export async function runAI({
  mode,
  userMessage,
  history,
  systemPrompt,
  lead,
}) {
  if (mode === "decision") {
    return generateDecision({
      userMessage,
      history,
      systemPrompt,
      lead,
    });
  }

  return generateReply({
    userMessage,
    history,
    systemPrompt,
  });
}
