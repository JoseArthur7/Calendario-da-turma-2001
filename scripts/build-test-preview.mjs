// Standalone, offline test artifact. Never publish this file as the real site.
import { build } from "esbuild";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { CODE_HASHES } from "../.qa/security.mjs";
import path from "node:path";
import { Script } from "node:vm";

const designPreview = process.argv.includes("--design");
const output = path.resolve(designPreview ? "../outputs/calendario-ceam-PROPOSTA-VISUAL-v6.html" : "../outputs/calendario-ceam-TESTE-v2.html");
const result = await build({
  entryPoints: ["src/main.tsx"], bundle: true, write: false, format: "iife",
  platform: "browser", target: "es2020", jsx: "automatic", minify: true,
  loader: { ".css": "empty" },
  define: { "import.meta.env.MODE": '"sandbox"', "import.meta.env.VITE_CONVEX_URL": "undefined", "import.meta.env.VITE_DESIGN_PREVIEW": designPreview ? '"1"' : '"0"' },
});
const logo = await readFile("public/ceam-lock-logo.png");
const logoURL = "data:image/png;base64," + logo.toString("base64");
let javascript = result.outputFiles[0].text;
javascript = javascript.replaceAll("/ceam-lock-logo.png", logoURL);
javascript = javascript.replaceAll('"/lanche-coletivo.html"', '"#"');
const assets = await readdir("dist/assets");
const styles = await Promise.all(assets.filter(name => name.endsWith(".css")).map(name => readFile("dist/assets/" + name, "utf8")));
const hashes = Object.fromEntries(Object.entries(CODE_HASHES).map(([effect,config]) => [effect,config.fallback]));
const simulatedCSV = designPreview ? [
  "ano,mes,dia,titulo,descricao,cor,notificar,notificado,imagem",
  "2027,1,11,Volta às aulas,Exemplo visual: reencontro da turma e início do ano letivo. Este evento é fictício.,azul,,,",
  "2027,1,15,AV3 · Texto argumentativo,Exemplo visual: entrega de uma produção de texto. Este evento é fictício.,roxo,,,",
  "2027,1,20,Lista de Matemática,Exemplo visual: exercícios para revisar em casa. Este evento é fictício.,laranja,,,",
  "2027,1,22,Apresentação de Biologia,Exemplo visual: apresentação em grupo. Este evento é fictício.,verde,,,",
  "2027,1,22,Revisão de Física,Exemplo visual: uma segunda atividade no mesmo dia. Este evento é fictício.,verde,,,",
  "2027,2,10,Prova de Química,Exemplo visual: esta linha usa ano 2027 e mês 2. Este evento é fictício.,vermelho,,,",
  "2027,12,17,Encontro da turma,Exemplo visual: encerramento do ano. Este evento é fictício.,rosa,,,",
  "2026,11,9,Entrega de trabalho,Exemplo visual para comparar a paleta de 2026.,verde,,,",
  "2026,11,10,AV3 · Literatura,Exemplo visual para comparar a paleta de 2026.,roxo,,,",
].join("\n") : "ano,mes,dia,titulo,descricao,cor,notificar,notificado,imagem\n2026,11,9,Exemplo de teste,Atividade fictícia para demonstrar o recomeço,verde,,,\n2026,11,10,,,vermelho,,,";
const boardSVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 480"><rect width="600" height="480" fill="#eff1ff"/><rect x="30" y="30" width="540" height="420" rx="20" fill="#fff" stroke="#d9ddef" stroke-width="2"/><text x="65" y="85" fill="#7174a0" font-family="Arial" font-size="14" letter-spacing="2">MATERIAL DE EXEMPLO</text><text x="65" y="135" fill="#252c4a" font-family="Arial" font-weight="bold" font-size="31">Função afim</text><text x="65" y="182" fill="#7760b6" font-family="Arial" font-size="24">y = ax + b</text><path d="M95 360H490M140 390V220" stroke="#c6ccdf" stroke-width="3"/><path d="m115 357 320-115" stroke="#8972c9" stroke-width="5" fill="none"/><circle cx="295" cy="292" r="7" fill="#8972c9"/><text x="65" y="420" fill="#8a91a6" font-family="Arial" font-size="14">Imagem fictícia para avaliar a proposta visual.</text></svg>';
const boardURL = "data:image/svg+xml;base64,"+Buffer.from(boardSVG).toString("base64");
const simulatedBoardsCSV = designPreview ? 'ano,mes,link,descricao,notificar,notificado,tipo,professor\n2027,1,"'+boardURL+'",Função afim · exemplo,,,quadro,Matemática\n2026,11,"'+boardURL+'",Quadro de exemplo,,,quadro,Matemática' : "ano,mes,link,descricao\n";
const offlineTransport = `(() => {
  const hashes = ${JSON.stringify(hashes)};
  const tickets = new Map();
  const originalFetch = window.fetch.bind(window);
  const json = value => new Response(JSON.stringify(value), { status:200, headers:{"Content-Type":"application/json"} });
  window.fetch = async (input, options) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.startsWith("/__ceam_test__/")) {
      // On a phone over Wi-Fi, the local server validates test codes.
      // This also works over local HTTP, without browser crypto APIs.
      if (["http:", "https:"].includes(window.location?.protocol)) return originalFetch(input, options);
      const args = JSON.parse(options?.body || "{}");
      if (url.endsWith("/authorize")) {
        if (typeof args.code !== "string" || !["launch","unlock"].includes(args.scope)) return json({ok:false});
        const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(args.code.trim().toUpperCase()));
        const hash = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
        const accepted = args.scope==="launch" ? ["graduate","lock"] : ["unlock","owner"];
        const effect = accepted.find(effect=>hashes[effect]===hash);
        if(!effect) return json({ok:false});
        const ticket=crypto.randomUUID();tickets.set(ticket,{effect,expires:Date.now()+60000});
        return json({ok:true,effect,ticket});
      }
      if(url.endsWith("/execute")){
        const command=tickets.get(args.ticket);tickets.delete(args.ticket);
        return json(command && command.expires>Date.now()?{ok:true,effect:command.effect}:{ok:false});
      }
      if(url.endsWith("/reset")){tickets.clear();return json({ok:true});}
      return json({ok:false});
    }
    if(url.includes("docs.google.com/spreadsheets")){
      return new Response(url.includes("sheet=quadros")?${JSON.stringify(simulatedBoardsCSV)}:${JSON.stringify(simulatedCSV)},{headers:{"Content-Type":"text/csv"}});
    }
    return originalFetch(input,options);
  };
})();`;
const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>TESTE · Calendário CEAM</title><style>' +
  styles.join("\n").replaceAll("</style", "<\\/style") +
  '</style></head><body><div id="root"></div><script>' +
  (offlineTransport + "\n" + javascript).replaceAll("</script", "<\\/script") +
  '</script></body></html>';
await mkdir(path.dirname(output),{recursive:true});
new Script(offlineTransport + "\n" + javascript);
const isolated = { window: { fetch: () => { throw new Error("Unexpected network request"); } }, crypto, Response, TextEncoder };
new Script(offlineTransport).runInNewContext(isolated);
const auth = await (await isolated.window.fetch("/__ceam_test__/authorize", {body:JSON.stringify({code:"2027",scope:"launch"})})).json();
const command = await (await isolated.window.fetch("/__ceam_test__/execute", {body:JSON.stringify({ticket:auth.ticket})})).json();
if (!command.ok || command.effect !== "graduate") throw new Error("Offline authorization failed");
let delegated = false;
const phone = { window: { location:{protocol:"http:"}, fetch:async () => { delegated = true; return new Response('{"ok":true}'); } }, Response };
new Script(offlineTransport).runInNewContext(phone);
await phone.window.fetch("/__ceam_test__/authorize", {body:JSON.stringify({code:"2027",scope:"launch"})});
if (!delegated) throw new Error("Phone test must use local server validation without browser crypto");
await writeFile(output, html);
console.log(JSON.stringify({path:output,bytes:Buffer.byteLength(html),offline:true}));

