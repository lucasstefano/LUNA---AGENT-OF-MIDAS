import { CONFIG, PROMPT_INICIAL, PROMPT } from "./config.js";
import { executeDecision } from "./executeDecision.js";
import { chatSessionRef } from "./firestore.js";
import { runAI } from "./generateResponse.js";

export async function chatWebSite(userMessage, userId) {
    const startTime = Date.now();
    console.log(`\n🔵 [START] Sessão: ...${userId.slice(-4)} | ..."`);
    try {
        let currentUserId = userId; 
        let sessionRef = chatSessionRef(currentUserId);
        let systemPrompt = '';

        // ---- Histórico de Mensagens
        const historySnap = await sessionRef.collection("messages")
            .orderBy("createdAt", "desc")
            .limit(CONFIG.LIMITS.HISTORY)
            .get();
        const history = historySnap.docs.map((d) => d.data()).reverse();

        // ---- Dados do Lead     
        const leadSnap = await sessionRef.get();
        let lead = (leadSnap.exists ? leadSnap.data().dados_extraidos : {}) || {};
        console.log("[LEAD ATUAL]:", lead);

        // ---- Gerar Decisão da IA
        const decision = await runAI({
            mode: "decision",
            userMessage,
            history,
            systemPrompt: PROMPT_INICIAL.INITIAL_DECISION,
            lead,
        })
        console.log("[DECISÃO]:", decision);

        const { decisionPrompt } = await executeDecision({ decision, userId: currentUserId });

        // ---- Gerar Resposta da IA
        const reply = await runAI({
            mode: "reply",
            userMessage,
            history,
            systemPrompt: PROMPT.PERSONA + "TOM:" + decision.instrucao_para_luna.tom_de_voz + decisionPrompt + "OBJETIVO IMEDIATO:" + decision.instrucao_para_luna.objetivo_imediato + "\nALERTA DE RISCO:" + decision.instrucao_para_luna.alerta_risco,
            lead,
        })
         
        // ---- Salvar Resposta
        const modelMsgRef = sessionRef.collection("messages").doc();
        await modelMsgRef.set({
            role: "model",
            text: reply,
            createdAt: new Date(),
        });

        /* --------- KEEP ALIVE --------- */
        await sessionRef.set({ updatedAt: new Date() }, { merge: true });

        console.log("🤖 [LUNA]:", reply);
        return currentUserId;
    } catch (error) {  
        console.error("Erro em chatWebSite:", error);
    }

}