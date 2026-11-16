const start = Date.now();
try {
  console.log("Testing Ollama gemma3:27b with 32k material + 30 questions...");
  const questions = Array.from({length: 30}, (_, i) => `- q${i+1} (yesno): Does the application process category ${i+1}?`).join("\n");
  const prompt = `Return valid JSON with title, team, purpose, description, data_subjects, legal_basis, data_categories, summary, answers, and risks.
Source: test site.
MATERIAL: ${"This is a privacy policy stating we process customer email, IP address, device fingerprints, telemetry, and analytics. ".repeat(250)}
Questions:
${questions}
`;
  const res = await fetch("http://192.168.0.49:11434/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gemma3:27b",
      messages: [
        { role: "system", content: "You are a GDPR DPO. Reply with a single valid JSON object only." },
        { role: "user", content: prompt }
      ]
    }),
    signal: AbortSignal.timeout(180000)
  });
  const data = await res.json();
  const elapsed = (Date.now() - start) / 1000;
  console.log(`Success in ${elapsed.toFixed(1)}s! Response length:`, data?.choices?.[0]?.message?.content?.length);
  console.log(`Snippet:`, data?.choices?.[0]?.message?.content?.slice(0, 150));
} catch (err) {
  console.error(`Failed in ${((Date.now() - start)/1000).toFixed(1)}s:`, err.message || err);
}
