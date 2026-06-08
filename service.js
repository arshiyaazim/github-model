import WhatsAppAssistant from "./whatsapp-assistant.js";
import pg from "pg";
import Redis from "redis";
import dotenv from "dotenv";

dotenv.config();

class WhatsAppService {
  constructor() {
    this.assistant = new WhatsAppAssistant();
    this.pgClient = null;
    this.redisClient = null;
    this.init();
  }

  async init() {
    if (process.env.POSTGRES_CONNECTION) {
      this.pgClient = new pg.Client({
        connectionString: process.env.POSTGRES_CONNECTION
      });
      await this.pgClient.connect();
    }

    if (process.env.REDIS_URL) {
      this.redisClient = Redis.createClient({
        url: process.env.REDIS_URL
      });
      await this.redisClient.connect();
    }
  }

  async getChatHistory(contact, days = 7) {
    if (this.pgClient) {
      const result = await this.pgClient.query(
        `SELECT message, direction, created_at FROM messages 
         WHERE contact = $1 AND created_at > NOW() - INTERVAL '${days} days'
         ORDER BY created_at DESC LIMIT 20`,
        [contact]
      );
      return result.rows;
    }
    return this.assistant.getRecentHistory(days);
  }

  async getUnansweredMessages(thresholdMinutes = 60) {
    if (this.pgClient) {
      const result = await this.pgClient.query(
        `SELECT * FROM messages 
         WHERE direction = 'in' AND replied = false 
         AND created_at < NOW() - INTERVAL '${thresholdMinutes} minutes'`
      );
      return result.rows;
    }
    return [];
  }

  async processIncomingMessage(contact, message, timestamp) {
    this.assistant.addChatToHistory(contact, message, "in", timestamp);

    if (!this.assistant.shouldReply(contact, message, timestamp)) {
      await this.markReplied(contact, message);
      return null;
    }

    const history = await this.getChatHistory(contact, 7);
    const context = {
      recentHistory: history.slice(0, 5).map(h => h.message).join("\n"),
      relationship: await this.getRelationship(contact),
      timeOfDay: this.getTimeOfDay(timestamp)
    };

    const reply = await this.assistant.generateReply(message, context);
    await this.sendReply(contact, reply);
    await this.markReplied(contact, message);

    return { contact, original: message, reply };
  }

  async sendReply(contact, message) {
    console.log(`[Reply to ${contact}]: ${message}`);
    
    if (this.redisClient) {
      await this.redisClient.lPush("pending_replies", JSON.stringify({ contact, message }));
    }
  }

  async markReplied(contact, message) {
    if (this.pgClient) {
      await this.pgClient.query(
        `UPDATE messages SET replied = true WHERE contact = $1 AND message = $2`,
        [contact, message]
      );
    }
  }

  async getRelationship(contact) {
    if (this.redisClient) {
      return await this.redisClient.get(`relationship:${contact}`);
    }
    return "unknown";
  }

  getTimeOfDay(date) {
    const hour = new Date(date).getHours();
    if (hour < 12) return "morning";
    if (hour < 17) return "afternoon";
    return "evening";
  }
}

export default WhatsAppService;