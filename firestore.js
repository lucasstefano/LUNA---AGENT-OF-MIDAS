import admin from "firebase-admin";

if (!admin.apps.length) admin.initializeApp();

export const db = admin.firestore();

export function chatSessionRef(userId) {
    return db.collection("chat_sessions").doc(String(userId));
}

export async function migrateSession(oldId, newId) {
    if (oldId === newId) return;

    const oldRef = chatSessionRef(oldId);
    const newRef = chatSessionRef(newId);

    const oldSnap = await oldRef.get();
    const newSnap = await newRef.get();

    if (!oldSnap.exists) return;

    const oldData = oldSnap.data();
    const newData = newSnap.exists ? newSnap.data() : {};

    // --- CORREÇÃO DE MESCLAGEM INTELIGENTE ---
    
    // 1. Prepara a base dos dados combinados
    // Invertemos a ordem aqui para o nível raiz: newData base, oldData (atual) sobrepõe (pois é o mais recente)
    // Mas vamos tratar dados_extraidos separadamente.
    const baseData = {
        ...newData, 
        ...oldData, 
        migratedFrom: oldId,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    // 2. Mesclagem Profunda (Deep Merge) de dados_extraidos
    // Queremos manter o que já existia no telefone (ex: um histórico antigo), 
    // mas PRESERVANDO o que acabamos de descobrir na sessão atual (oldData).
    const oldDados = oldData.dados_extraidos || {};
    const newDados = newData.dados_extraidos || {};

    const mergedDadosExtraidos = {
        ...newDados, // Pega dados antigos do telefone (histórico)
        ...oldDados, // SOBRESCREVE com dados da conversa atual (ex: qtd_usuarios: 6)
        
        // Se houver sub-objetos importantes (como dados_contato), mescle-os também:
        dados_contato: {
            ...(newDados.dados_contato || {}),
            ...(oldDados.dados_contato || {})
        }
    };

    // Aplica o objeto mesclado
    baseData.dados_extraidos = mergedDadosExtraidos;

    // ------------------------------------------

    const batch = db.batch();

    // 1. Salva dados mesclados no novo ID
    batch.set(newRef, baseData, { merge: true });

    // 2. Move as mensagens
    const oldMessages = await oldRef.collection("messages").get();
    oldMessages.forEach((doc) => {
        const newMsgRef = newRef.collection("messages").doc(doc.id);
        batch.set(newMsgRef, doc.data());
        batch.delete(doc.ref); 
    });

    // 3. Deleta o doc pai antigo
    batch.delete(oldRef);

    await batch.commit();
    console.log(`✅ Migração Inteligente realizada: ${oldId} -> ${newId}`);
}