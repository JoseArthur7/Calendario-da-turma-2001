import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { createPhonePreviewServer } from "../scripts/phone-preview-server.mjs";

test("phone preview routes expose only the page and validate local test commands", async () => {
  const codes = {graduate:"2027", lock:"DELETE", unlock:"2DOPE", owner:"DONO"};
  const hashes = Object.fromEntries(Object.entries(codes).map(([effect,code]) => [effect,createHash("sha256").update(code).digest("hex")]));
  const html = "<!doctype html><title>Calendário de teste</title>";
  const server = createPhonePreviewServer({html,hashes});
  const handler = server.listeners("request")[0];
  const origin = "http://192.168.0.2:4173";
  // Exercise the actual HTTP handler with Node streams. No network permission is required.
  const route = async (url, {method="GET",body="",headers={}}={}) => {
    const request = Readable.from(body ? [Buffer.from(body)] : []);
    Object.assign(request,{url,method,headers:{
      host:"192.168.0.2:4173",
      ...Object.fromEntries(Object.entries(headers).map(([key,value])=>[key.toLowerCase(),value])),
    }});
    let status, capturedHeaders, bytes;
    const response = {
      headersSent:false,
      writeHead(value, values={}) { status=value;capturedHeaders=new Headers(values);this.headersSent=true; },
      end(value) { bytes=value ? Buffer.from(value) : Buffer.alloc(0); },
    };
    await handler(request,response);
    return {status,headers:capturedHeaders,text:()=>bytes.toString("utf8"),json:()=>JSON.parse(bytes.toString("utf8"))};
  };
  const post = (operation,body,headers={}) => route("/__ceam_test__/"+operation, {
    method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(body),
  });
  const page = await route("/");
  assert.equal(page.status,200);
  assert.equal(page.text(),html);
  assert.equal(page.headers.get("cache-control"),"no-store");
  assert.match(page.headers.get("content-type"),/text\/html/);
  const head = await route("/",{method:"HEAD"});
  assert.equal(head.status,200);
  assert.equal(head.text(),"");
  for (const file of ["/.env", "/README.md", "/servidor.mjs", "/scripts/sandbox-commands.mjs", "/%2e%2e/.env"]) {
    assert.equal((await route(file)).status,404,file+" must not be exposed");
  }
  assert.equal((await route("/__ceam_test__/authorize")).status,405);
  assert.equal((await post("authorize",{code:"2027",scope:"launch"},{Origin:"http://another-site.invalid"})).status,403);
  assert.equal((await post("authorize",{code:"wrong",scope:"launch"})).status,200);
  assert.equal((await post("authorize",{code:"wrong",scope:"launch"})).json().ok,false);
  assert.equal((await route("/__ceam_test__/authorize",{method:"POST",body:"{"})).status,400);
  assert.equal((await post("authorize",{code:"x".repeat(5000),scope:"launch"})).status,413);
  for (const [effect,code] of Object.entries(codes)) {
    const scope = ["graduate","lock"].includes(effect) ? "launch" : "unlock";
    const auth = (await post("authorize",{code,scope},{Origin:origin})).json();
    assert.equal(auth.ok,true);
    assert.deepEqual((await post("execute",{ticket:auth.ticket})).json(),{ok:true,effect});
    assert.equal((await post("execute",{ticket:auth.ticket})).json().ok,false);
  }
  const pending = (await post("authorize",{code:"2027",scope:"launch"})).json();
  assert.equal((await post("reset",{})).json().ok,true);
  assert.equal((await post("execute",{ticket:pending.ticket})).json().ok,false);
});
