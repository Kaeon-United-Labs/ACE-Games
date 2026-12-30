// The chat service: one address for the people's minds, answered by Claude or by Ollama as the settings of the server say. (start.mjs starts it, when the document asks for it)
//   node chat.mjs [port]      (default 8881)
//
//   POST /chat   the body is Ollama's /api/chat request (what the game document sends), and the answer is Ollama's form ({ message: { content } }), whichever answers:
//     CHAT_PROVIDER=ollama   the body is passed to the Ollama on this machine and its answer passed back, as it is
//     CHAT_PROVIDER=claude   the body is made into a Messages request for Anthropic's API (CLAUDE_MODEL), and the answer made into Ollama's form
//
// The settings are variables of the environment, or of server/.env (see server/.env.example; .env is not committed): CHAT_PROVIDER, ANTHROPIC_API_KEY, CLAUDE_MODEL, OLLAMA_URL.
// The key is read by this program when it starts; it is never sent to the page, never put in the document and never printed.
// It listens on this machine only, and answers only pages that are served from this machine (it holds a key that costs money).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2]) || 8881;

// server/.env: NAME=value lines (# for a comment, quotes allowed); a variable that is already in the environment wins
const ENV = {};
try {
	for (const line of fs.readFileSync(path.join(here, ".env"), "utf8").split(/\r?\n/)) {
		const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/); if (!m || line.trim().startsWith("#")) continue;
		ENV[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
	}
} catch (error) { /* no .env: the environment, and the defaults */ }
const setting = name => (process.env[name] || ENV[name] || "").trim();

let key = setting("ANTHROPIC_API_KEY") || null;
// (an older place for the key, until it is moved to .env)
if (!key) { try { key = (fs.readFileSync(path.resolve(here, "..", "..", "..", "Docs", "creds", "claude.txt"), "utf8").match(/sk-ant-[A-Za-z0-9_\-]+/) || [null])[0]; if (key) console.log("Claude: the key came from Docs/creds/claude.txt: put it in server/.env as ANTHROPIC_API_KEY"); } catch (error) { /* none */ } }
const MODEL = setting("CLAUDE_MODEL") || "claude-haiku-4-5-20251001";
const OLLAMA = setting("OLLAMA_URL") || "http://127.0.0.1:11434/api/chat";       // (the numeric address: Node does not go on from `localhost`'s IPv6 to its IPv4, which is the one that Ollama is on)
const PROVIDER = (setting("CHAT_PROVIDER") || (key ? "claude" : "ollama")).toLowerCase();
if (PROVIDER !== "claude" && PROVIDER !== "ollama") { console.log("CHAT_PROVIDER must be claude or ollama, not " + PROVIDER); process.exit(1); }
console.log("chat provider:", PROVIDER, PROVIDER === "claude" ? (key ? "(a key is set, not shown; model " + MODEL + ")" : "(NO KEY: set ANTHROPIC_API_KEY in server/.env; every answer will be 500)") : "(" + OLLAMA + ")");

// Ollama's messages, in Anthropic's form: the system line is a field of its own, and the turns alternate (two of a kind in a row are one)
const forClaude = ask => {
	const system = (ask.messages || []).filter(m => m.role === "system").map(m => m.content).join("\n\n");
	const turns = [];
	for (const m of (ask.messages || [])) {
		if (m.role !== "user" && m.role !== "assistant") continue;
		if (turns.length && turns[turns.length - 1].role === m.role) turns[turns.length - 1].content += "\n" + m.content;
		else turns.push({ role: m.role, content: String(m.content) });
	}
	while (turns.length && turns[0].role !== "user") turns.shift();
	const o = ask.options || {};
	const body = { model: MODEL, max_tokens: Math.max(16, Math.min(400, o.num_predict || 120)), messages: turns };
	if (system) body.system = system;
	if (typeof o.temperature === "number") body.temperature = Math.max(0, Math.min(1, o.temperature));
	return body;
};

const allowed = origin => !origin || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);

http.createServer(async (request, reply) => {

	const origin = request.headers.origin;
	const cors = { "Access-Control-Allow-Origin": origin || "http://localhost", "Vary": "Origin", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "*", "Access-Control-Max-Age": "600" };
	const send = (status, data) => { reply.writeHead(status, { ...cors, "Content-Type": "application/json" }); reply.end(typeof data === "string" ? data : JSON.stringify(data)); };

	if (!allowed(origin)) { reply.writeHead(403); return reply.end(); }
	if (request.method === "OPTIONS") { reply.writeHead(204, cors); return reply.end(); }

	const url = new URL(request.url, "http://localhost");
	if (request.method !== "POST" || url.pathname !== "/chat") return send(404, { error: "POST /chat" });
	const provider = PROVIDER;

	let text = "";
	for await (const chunk of request) text += chunk;
	let ask;
	try { ask = JSON.parse(text); } catch (error) { return send(400, { error: "the body is not JSON" }); }

	const began = Date.now();
	const done = (status, said) => console.log(provider.padEnd(6), status, ((Date.now() - began) / 1000).toFixed(2) + "s", said ? JSON.stringify(said.slice(0, 70)) : "");

	try {
		if (provider === "ollama") {
			const answer = await fetch(OLLAMA, { method: "POST", headers: { "Content-Type": "application/json" }, body: text });
			const data = await answer.text();
			let said = ""; try { said = JSON.parse(data).message.content; } catch (error) { /* not an answer */ }
			done(answer.status, said);
			return send(answer.status, data);
		}
		if (provider === "claude") {
			if (!key) { done(500, "no key"); return send(500, { error: "no Claude key: ANTHROPIC_API_KEY in server/.env" }); }
			const answer = await fetch("https://api.anthropic.com/v1/messages", {
				method: "POST", headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" }, body: JSON.stringify(forClaude(ask))
			});
			const data = await answer.json();
			if (!answer.ok) { done(answer.status, (data.error && data.error.message) || ""); return send(answer.status, { error: (data.error && data.error.message) || "Anthropic refused" }); }
			const said = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("").trim();
			done(200, said);
			return send(200, { model: data.model, done: true, message: { role: "assistant", content: said } });
		}
		return send(400, { error: "provider must be claude or ollama" });
	} catch (error) {
		done(502, String(error.message));
		return send(502, { error: "cannot reach " + provider + ": " + error.message });
	}

}).listen(port, "127.0.0.1", () => console.log("chat on http://localhost:" + port + "/chat   (" + PROVIDER + "; this machine only)"));
