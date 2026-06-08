import OpenAI from "openai";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";

dotenv.config();

class WhatsAppAssistant {
  constructor() {
    this.tokens = this.loadTokens();
    this.currentTokenIndex = 0;
    this.personality = this.loadPersonality();
    this.chatHistory = [];
    this.replyRestrictions = [
      { id: "never_reply", contacts: [] },
      { id: "business_hours_only", contacts: [] },
      { id: "no_promotion", contacts: [] }
    ];
  }

  loadTokens() {
    const tokens = [];
    for (let i = 1; ; i++) {
      const token = process.env[`GITHUB_TOKEN_${i}`] || (i === 1 ? process.env.GITHUB_TOKEN : null);
      if (!token) break;
      tokens.push(token);
    }
    return tokens.length > 0 ? tokens : [process.env.GITHUB_TOKEN];
  }

  getNextToken() {
    if (this.tokens.length === 0) {
      throw new Error("No GitHub tokens configured");
    }
    const token = this.tokens[this.currentTokenIndex];
    this.currentTokenIndex = (this.currentTokenIndex + 1) % this.tokens.length;
    return token;
  }

  loadPersonality() {
    try {
      const personalityPath = path.join(process.cwd(), "personality.md");
      if (fs.existsSync(personalityPath)) {
        return fs.readFileSync(personalityPath, "utf8");
      }
    } catch (e) {
      console.error("Could not load personality file:", e.message);
    }
    return "You are a helpful assistant.";
  }

  getClient() {
    const token = this.getNextToken();
    const endpoint = "https://models.github.ai/inference";
    return new OpenAI({ baseURL: endpoint, apiKey: token });
  }

  async generateReply(message, context = {}) {
    const client = this.getClient();
    const config = JSON.parse(fs.readFileSync("model-config.json", "utf8"));
    
    const systemPrompt = `You are Fazle Azim (Azim), a business professional.
${this.personality}

Current context:
- Recent chat history: ${context.recentHistory || "None"}
- Caller relationship: ${context.relationship || "Unknown"}
- Time of day: ${context.timeOfDay || "Unknown"}

Rules:
- Never admit to being AI or automated
- If asked about personal info beyond this profile, redirect gracefully
- Keep responses under 30 seconds (short sentences)
- Apply reply restrictions strictly`;

    const response = await client.chat.completions.create({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message }
      ],
      model: config.model,
      max_tokens: config.max_tokens
    });

    return response.choices[0].message.content;
  }

  async generateReplyWithRetry(message, context = {}, maxRetries = 3) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await this.generateReply(message, context);
      } catch (err) {
        if (err.status === 429 || err.message?.includes("rate limit")) {
          console.log(`Rate limit hit, rotating token (attempt ${attempt + 1})`);
          if (attempt === maxRetries - 1) throw err;
          continue;
        }
        throw err;
      }
    }
  }

  shouldReply(contact, message, time) {
    if (this.replyRestrictions.never_reply.contacts.includes(contact)) {
      return false;
    }
    
    if (this.replyRestrictions.business_hours_only.contacts.includes(contact)) {
      const hour = new Date(time).getHours();
      if (hour < 9 || hour > 18) {
        return false;
      }
    }

    const spamKeywords = ["promotion", "offer", "deal", "unsubscribe"];
    if (this.replyRestrictions.no_promotion.contacts.includes(contact)) {
      if (spamKeywords.some(kw => message.toLowerCase().includes(kw))) {
        return false;
      }
    }

    return true;
  }

  addChatToHistory(contact, message, direction, timestamp = new Date()) {
    this.chatHistory.push({
      contact,
      message,
      direction,
      timestamp
    });
  }

  getRecentHistory(days = 7) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    
    return this.chatHistory
      .filter(h => h.timestamp >= cutoff)
      .slice(-10)
      .map(h => `${h.direction === "in" ? "Received" : "Sent"}: ${h.message}`)
      .join("\n");
  }

  updateRestrictions(type, contacts) {
    if (this.replyRestrictions[type]) {
      this.replyRestrictions[type].contacts = contacts;
    }
  }
}

async function main() {
  const assistant = new WhatsAppAssistant();
  
  const testMessage = "What services do you offer?";
  const context = {
    recentHistory: "Previous: 'Hi Azim, hope you're well' / 'Hello! How can I help?'",
    relationship: "business_client",
    timeOfDay: "afternoon"
  };

  const reply = await assistant.generateReply(testMessage, context);
  console.log("Generated reply:", reply);
}

main().catch((err) => {
  console.error("Error:", err.message);
});

export default WhatsAppAssistant;