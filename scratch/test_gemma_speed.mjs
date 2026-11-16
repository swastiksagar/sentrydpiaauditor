const start = Date.now();
const sampleText = "Company provides HRM portal. Employees submit leave, payroll, and personal data. Third party trackers include Google Analytics.".repeat(40);

console.log(`Prompt length: ${sampleText.length} chars. Testing gemma3:27b...`);
try {
  const res = await fetch("http://192.168.0.49:11434/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gemma3:27b",
      messages: [
        { role: "system", content: "You are a DPIA auditor. Return JSON: {\"title\": string, \"purpose\": string}" },
        { role: "user", content: `Context:\n${sampleText}\n\nDraft short title and purpose in JSON.` }
      ]
    }),
    signal: AbortSignal.timeout(60000)
  });
  const data = await res.json();
  console.log(`Done in ${(Date.now() - start)/1000}s:`, data?.choices?.[0]?.message?.content);
} catch (e) {
  console.error(`Error in ${(Date.now() - start)/1000}s:`, e.message || e);
}
