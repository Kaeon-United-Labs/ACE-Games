// The whole backend, from one command:   node start.mjs      (or `npm start`, in this folder)
//   - checks that Ollama is running and has the model of the document (it is what answers for the people when the document asks it, or when .env says CHAT_PROVIDER=ollama)
//   - the speech service (server.mjs: Kokoro; `npm install` here, once)
//   - the chat service (chat.mjs: Claude or Ollama, as .env says), if the document's `services.chat` is the address of it (`/chat`); a document that asks Ollama directly needs none
// What each of them is, and where, is read from ../game.json (`services`). Anything that is already running at its address is left alone. Ctrl+C stops what this started.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const doc = JSON.parse(fs.readFileSync(path.join(here, "..", "game.json"), "utf8"));
const S = doc.packages.services.properties.meta.data;
// (Node tries the IPv6 address of `localhost` first and does not go on to the IPv4 one, which is the one that Ollama is on: the browser does)
const v4 = (p, base) => { const u = new URL(p, base); if (u.hostname === "localhost") u.hostname = "127.0.0.1"; return u; };
const started = [];
const start = (file, port) => started.push(spawn(process.execPath, [path.join(here, file), String(port)], { stdio: "inherit" }));
const stop = () => { for (const c of started) { try { c.kill(); } catch (error) { /* gone */ } } };
process.on("exit", stop); process.on("SIGINT", () => process.exit(0)); process.on("SIGTERM", () => process.exit(0));

try {
	const tags = await (await fetch(v4("/api/tags", "http://localhost:11434"))).json();
	if (!tags.models.some(m => m.name === S.model || m.name.startsWith(S.model + ":"))) console.log(`Ollama is running, but has not got ${S.model}:  ollama pull ${S.model}`);
	else console.log(`Ollama: ${S.model} is there`);
} catch (error) { console.log(`Ollama is not running at http://localhost:11434: start it (ollama serve) if it is to answer, and ${S.model} will be loaded for you`); }

if (!fs.existsSync(path.join(here, "node_modules"))) { console.log("Run `npm install` in this folder first (the speech service needs it)."); process.exit(1); }

const speech = new URL(S.speech);
if (["localhost", "127.0.0.1"].includes(speech.hostname)) {
	let up = false;
	try { up = (await fetch(v4("/v1/audio/voices", speech))).ok; } catch (error) { /* not yet */ }
	if (up) console.log("speech service: already running at " + speech.origin);
	else { console.log("speech service: starting (the first time it downloads the model, 330 MB)"); start("server.mjs", speech.port || 8880); }
}

const chat = new URL(S.chat);
if (chat.pathname === "/chat" && ["localhost", "127.0.0.1"].includes(chat.hostname)) {
	let up = false;
	try { up = (await fetch(v4("/chat", chat), { method: "OPTIONS" })).ok; } catch (error) { /* not yet */ }
	if (up) console.log("chat service: already running at " + chat.origin);
	else { console.log("chat service: starting"); start("chat.mjs", chat.port || 8881); }
}

if (started.length === 0) console.log("nothing to start: it is all running already");
