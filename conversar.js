import readline from "readline";
import { chatWebSite } from "./index.js";


const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

let userId = null; 

function generateUserId() {
  const now = new Date();
  return `user_${now.getTime()}`; 
}

export function askMessage() {
  rl.question("Você: ", async (msg) => {
    if (msg.toLowerCase() === "sair") {
      console.log("👋 Encerrando sessão.");
      rl.close();
      return;
    }

    const currentId = await chatWebSite(msg, userId);
    
    if (currentId && currentId !== userId) {
        console.log(`[TESTE] ID da Sessão atualizado no cliente: ${userId} -> ${currentId}`);
        userId = currentId;
    }
    askMessage(); 
  });
}
console.log("\n--- 🚀 Luna Terminal Test ---\n");
userId = generateUserId();
console.log(`Sessão iniciada: ${userId}`);
console.log("(digite 'sair' para encerrar)\n");

askMessage();