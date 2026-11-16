const start = Date.now();
try {
  console.log("Sending test request to Ollama gemma3:27b on 192.168.0.49:11434...");
  const res = await fetch("http://192.168.0.49:11434/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gemma3:27b",
      messages: [
        { role: "system", content: "You are an assistant. Return JSON only: {\"status\": \"ok\"}" },
        { role: "user", content: "ping" }
      ]
    }),
    signal: AbortSignal.timeout(90000)
  });
  const data = await res.json();
  console.log(`Success in ${(Date.now() - start) / 1000}s:`, data?.choices?.[0]?.message?.content);
} catch (err) {
  console.error(`Failed in ${(Date.now() - start) / 1000}s:`, err.message || err);
}
