import { createHash } from "node:crypto";
import { createInterface } from "node:readline/promises";
// Input through stdin avoids putting the replacement code in shell history.
const prompt = createInterface({ input: process.stdin, output: process.stdout });
const value = await prompt.question("Novo código (a entrada ficará visível neste terminal): ");
prompt.close();
if (!value.trim()) throw new Error("O código não pode ficar vazio.");
console.log(createHash("sha256").update(value.trim().toUpperCase()).digest("hex"));

