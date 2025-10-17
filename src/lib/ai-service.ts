// src/lib/ai-service.ts
export interface AIResponse {
  success: boolean;
  data?: any;
  error?: string;
}

class AIService {
  private apiKey: string;
  private endpoint: string;

  constructor() {
    // 🔥 Directly hardcode your key and endpoint here
    this.apiKey = "L13CpoCV1HQUMPrww5lBM8ufbwUQ4zEF"; 
    this.endpoint = "https://api.mistral.ai/v1/chat/completions";
  }

  private createDataSummary(data: any[], filename: string): string {
    if (!data || data.length === 0) {
      return `No data found in file: ${filename}`;
    }
    const sample = data.slice(0, 5);
    const columns = Object.keys(sample[0] || {});
    return `Filename: ${filename}\nNumber of rows: ${data.length}\nColumns: ${columns.join(", ")}\n\nSample data:\n${JSON.stringify(sample, null, 2)}`;
  }

  async streamChatResponse(
    userMessage: string,
    dataContext: any[],
    filename: string,
    onChunk: (text: string) => void
  ): Promise<AIResponse> {
    try {
      const dataSummary = this.createDataSummary(dataContext, filename);

      const messages = [
        { role: "system", content: "You are DataMind AI, a professional data analyst. Use the dataset context when answering." },
        { role: "system", content: `Dataset summary:\n${dataSummary}` },
        { role: "user", content: userMessage },
      ];

      const resp = await fetch(this.endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "mistral-large-latest", // change this to your exact model name if needed
          messages,
          stream: true,
        }),
      });

      if (!resp.body) throw new Error("No response body received.");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let partial = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        partial += chunk;

        const lines = chunk.split("\n").filter((line) => line.trim().startsWith("data:"));
        for (const line of lines) {
          if (line.includes("[DONE]")) return { success: true, data: partial };
          try {
            const json = JSON.parse(line.replace(/^data:\s*/, ""));
            const content = json?.choices?.[0]?.delta?.content;
            if (content) onChunk(content);
          } catch {
            // ignore broken chunks while streaming
          }
        }
      }

      return { success: true, data: partial };
    } catch (err: any) {
      console.error("Mistral stream error:", err);
      return { success: false, error: err.message };
    }
  }
}

export const aiService = new AIService();
