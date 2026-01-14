import { PROMPT_INICIAL } from "./config.js";
import { chatSessionRef } from "./firestore.js";

function cleanObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  
  const result = {};
  Object.keys(obj).forEach(key => {
    const value = obj[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const cleaned = cleanObject(value);
      if (Object.keys(cleaned).length > 0) {
        result[key] = cleaned;
      }
    } 
    else if (Array.isArray(value)) {
        if (value.length > 0) result[key] = value;
    }
    else if (value !== null && value !== undefined && value !== "") {
      result[key] = value;
    }
  });
  
  return result;
}

export async function executeDecision({ decision, userId }) {
        let currentUserId = userId;
        const sessionRef = chatSessionRef(currentUserId);
        const dados = decision.dados_extraidos || {};
        const leadContato = dados.dados_contato || {};

    try {
        const normalizado = cleanObject(dados);
        if (normalizado && Object.keys(normalizado).length > 0) {
            console.log(`💾 [DB] Atualizando Lead:`, JSON.stringify(normalizado));
            await sessionRef.set(
            { dados_extraidos: normalizado },
            { merge: true }
            );
        } else {
            console.log(`💾 [DB] Nenhum dado novo para salvar.`);
        }

    } catch (error) {
        console.error("Erro em executeDecision:", error);
    }


    return{
      decisionPrompt: PROMPT_INICIAL.INITIAL_CONVERSATION
    }
}