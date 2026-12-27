// A local text-to-speech server for the Voice demo: Kokoro (82M, runs on the CPU, no Python), answering the OpenAI-style
// POST /v1/audio/speech that Ollama's own speech models answer, so the document does not care which of them is behind the address:
// point `voice.url` in the document at Ollama (phonon, where Ollama has it), at this, at Kokoro-FastAPI, or at anything that speaks the same.
//   npm install           (once, in this folder)
//   node server.mjs [port]         (default 8880; the first run downloads the model, about 330 MB, to ./cache)
//
// POST /v1/audio/speech  { "model": "kokoro", "input": "Hello there.", "voice": "af_heart", "speed": 1, "response_format": "wav" }  ->  audio/wav
// GET  /v1/audio/voices  ->  { "voices": [ ... ] }
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { KokoroTTS } from "kokoro-js";
import { StyleTextToSpeech2Model, AutoTokenizer, env } from "@huggingface/transformers";

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2]) || 8880;
env.cacheDir = path.join(here, "cache");

// full precision, not the 8-bit model: on a CPU that has no fast 8-bit arithmetic (most) the 8-bit one is three times slower (a sentence in 1.2 s, not 3.7 s), and a person waits for it
const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
const model = await StyleTextToSpeech2Model.from_pretrained(MODEL, { dtype: "fp32", device: "cpu", session_options: { intraOpNumThreads: Math.max(2, Math.min(8, (await import("node:os")).cpus().length >> 1)), interOpNumThreads: 1 } });
const tts = new KokoroTTS(model, await AutoTokenizer.from_pretrained(MODEL));
await tts.generate("Ready.", { voice: "af_heart" });       // (the first is slow: it is not asked for by anyone)
const voices = Object.keys(tts.voices);
console.log("Kokoro ready:", voices.length, "voices");

const wav = (samples, rate) => {

	const out = Buffer.alloc(44 + samples.length * 2);

	out.write("RIFF", 0); out.writeUInt32LE(36 + samples.length * 2, 4); out.write("WAVE", 8); out.write("fmt ", 12);
	out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(rate, 24);
	out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(samples.length * 2, 40);

	for (let i = 0; i < samples.length; i++)
		out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), 44 + i * 2);

	return out;
};

// one sentence at a time (the model makes one at a time)
let queue = Promise.resolve();

http.createServer((request, reply) => {

	const cors = {
		"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
		"Access-Control-Allow-Headers": "*", "Access-Control-Max-Age": "600"
	};

	if(request.method === "OPTIONS") { reply.writeHead(204, cors); return reply.end(); }

	if(request.method === "GET" && request.url.startsWith("/v1/audio/voices")) {

		reply.writeHead(200, { ...cors, "Content-Type": "application/json" });
		return reply.end(JSON.stringify({ voices }));
	}

	if(request.method !== "POST" || !request.url.startsWith("/v1/audio/speech")) {

		reply.writeHead(404, cors);
		return reply.end();
	}

	let body = "";

	request.on("data", chunk => { body += chunk; });
	request.on("end", () => {

		let ask;

		try { ask = JSON.parse(body); } catch(error) { reply.writeHead(400, cors); return reply.end("not JSON"); }

		let text = String(ask.input || "").trim(), voice = voices.includes(ask.voice) ? ask.voice : "af_heart";

		if(text === "") { reply.writeHead(400, cors); return reply.end("no input"); }

		queue = queue.then(async () => {

			let began = Date.now();

			try {

				let audio = await tts.generate(text, { voice, speed: Number(ask.speed) > 0 ? Number(ask.speed) : 1 });
				let data = wav(audio.audio, audio.sampling_rate);

				reply.writeHead(200, { ...cors, "Content-Type": "audio/wav", "Content-Length": data.length });
				reply.end(data);
				console.log(((Date.now() - began) / 1000).toFixed(2) + "s", voice, JSON.stringify(text.slice(0, 60)), (data.length / 1024).toFixed(0) + " KB");

			} catch(error) {

				console.log("failed:", error.message);
				reply.writeHead(500, cors);
				reply.end(String(error.message));
			}
		});
	});

}).listen(port, () => console.log("text to speech on http://localhost:" + port + "/v1/audio/speech"));
