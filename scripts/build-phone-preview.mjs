import { build } from "esbuild";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CODE_HASHES } from "../.qa/security.mjs";

const output = path.resolve("../outputs/teste-ceam-celular-v5");
await mkdir(output, { recursive:true });
await copyFile("../outputs/calendario-ceam-PROPOSTA-VISUAL-v6.html", path.join(output, "calendario.html"));
await build({
  entryPoints:["scripts/phone-preview-server.mjs"], outfile:path.join(output, "servidor.mjs"),
  bundle:true, platform:"node", format:"esm", target:"node18", logLevel:"warning",
  define:{ __TEST_HASHES__:JSON.stringify(Object.fromEntries(Object.entries(CODE_HASHES).map(([effect, config]) => [effect, config.fallback]))) },
});
await writeFile(path.join(output, "ABRIR-TESTE-NO-CELULAR.cmd"), [
  "@echo off", "cd /d \"%~dp0\"", "where node >nul 2>nul", "if errorlevel 1 (",
  "  echo Este teste precisa do Node.js instalado no computador.", "  pause", "  exit /b 1", ")",
  "node servidor.mjs", "pause", "",
].join("\r\n"), "ascii");
await writeFile(path.join(output, "COMO-TESTAR.txt"), [
  "CALENDÁRIO CEAM — TESTE EM CELULAR REAL", "",
  "1. Extraia todos os arquivos deste ZIP para uma pasta no computador.",
  "2. No computador, abra ABRIR-TESTE-NO-CELULAR.cmd com dois cliques.",
  "3. Conecte o celular ao Wi-Fi do mesmo roteador do computador.",
  "4. Digite no Chrome do celular o endereço http://...:4173/ mostrado na janela.",
  "5. Mantenha essa janela aberta enquanto testa. Ctrl+C encerra o servidor.", "",
  "Experimente os temas, os meses, um dia com atividade, Materiais, Horários e Emails.",
  "A página começa em 2026 com o layout antigo. Use Testar códigos e envie 2027: o calendário se reconstrói com o novo layout em janeiro de 2027.",
  "Ver 2027 pula a animação para conferir rapidamente. Recarregar ou Testar códigos reinicia a demonstração em 2026.",
  "Gire o aparelho para conferir as duas orientações. Testar códigos volta a 2026 e abre o painel.",
  "Os códigos de demonstração e os eventos são simulados; o site público e a planilha não mudam.",
  "O acesso a Lanche Coletivo é apenas demonstrativo neste arquivo.", "",
  "Se a página não abrir: confira o mesmo Wi-Fi, a janela do teste aberta e a rede privada no Firewall do Windows.",
  "Wi-Fi de convidados e isolamento entre dispositivos podem impedir a conexão. Não precisa configurar o roteador nem abrir portas para a internet.", "",
].join("\r\n"), "utf8");
console.log(JSON.stringify({ directory:output, launcher:"ABRIR-TESTE-NO-CELULAR.cmd" }));
