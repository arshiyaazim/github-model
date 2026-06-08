# WhatsApp AI Assistant with GitHub Models

## Why This Bot Exists

This WhatsApp automation bot was built to **extend your existing Dograh AI system** (iamazim.com) to handle text messages intelligently. Instead of just voice calls, this bot enables:

- **24/7 text availability** - Respond to WhatsApp messages when you're busy
- **Context-aware responses** - Understand conversation history and relationships
- **Zero-cost tier** - Uses GitHub Models free tier (no OpenAI costs)
- **Seamless integration** - Works alongside your existing voice AI infrastructure

## Model Architecture

**LLM Provider:** GitHub Models (OpenAI-compatible endpoint)
- Model: `openai/gpt-5` (configurable)
- Endpoint: `https://models.github.ai/inference`
- Authentication: GitHub Personal Access Token (PAT)

**Why GitHub Models?**
- Free tier available with rate limits
- Compatible with OpenAI SDK (drop-in replacement)
- Multiple tokens can be rotated for higher throughput
- Can switch to Azure Foundry for production scaling

## Core Features

### 1. Multi-Token Rotation
- Automatic failover when rate limits hit
- Distributes load across multiple GitHub accounts
- No downtime - seamlessly switches tokens

### 2. Dograh Integration
- Reads chat history from Dograh PostgreSQL
- Uses Redis for relationship memory and context
- Shares personality profile with voice system
- No changes to existing Dograh infrastructure

### 3. Smart Reply Logic
- **Who to reply:** Direct messages, known contacts, business inquiries
- **Who NOT to reply:** Spam, blocked contacts, unknown numbers (configurable)
- **Business hours:** Optional restriction per contact

### 4. Context Understanding
- References last 7 days of conversation history
- Recognizes contact relationships (business_client, personal, unknown)
- Adjusts tone based on time of day and context

## Goals

1. **Handle unanswered messages** - Process messages older than 60 minutes
2. **Maintain personality** - Consistent with your Dograh voice assistant
3. **Respect boundaries** - Reply restrictions prevent spam/overreach
4. **Scale cheaply** - Multiple free tokens = unlimited capacity
5. **Easy deployment** - Plug into existing VPS infrastructure

## System Architecture

```
WhatsApp (Phone)
      │
      ▼
Baileys Connector (index.js)
      │
      ▼
WhatsAppService (service.js)
      │
   ┌──▼──┐
   │     │
   ▼     ▼
PostgreSQL  Redis (Dograh existing)
   │     │
   ▼     ▼
GitHub Models LLM (gpt-5)
```

## Setup

1. **Install Node.js** on your system
2. **Copy `.env.example` to `.env`** and configure:
   - Add your GitHub PATs (GITHUB_TOKEN, GITHUB_TOKEN_2, etc.)
   - Set DATABASE_URL to connect to Dograh PostgreSQL
   - Set REDIS_URL to connect to Dograh Redis
3. **Install dependencies:** `npm install`
4. **Run:** `node index.js` (scan QR code with WhatsApp on phone)

## Deployment to VPS

```bash
# On VPS (5.189.131.48)
ssh iamazim

# Create directory
cd /opt/ai-call-server/
sudo mkdir whatsapp-bot && sudo chown $USER:$USER whatsapp-bot
cd whatsapp-bot

# Copy files from local
scp -r C:\Users\aslsg\shebabandhu\github-models\* ./ (from Windows)
# Or git clone if repo created

# Edit .env with Dograh credentials
npm install
node index.js  # Or use PM2/systemd for production
```

## Integration with Dograh

The service connects to your existing Dograh infrastructure:
- PostgreSQL at `postgres:5432` (internal Docker network)
- Redis at `redis:6379` (for caching and relationship memory)
- No changes needed to existing Dograh setup

## Token Rotation Logic

When a token hits rate limits, the system automatically:
1. Detects rate limit error (429)
2. Switches to next available token
3. Retries the request
4. Logs token usage for monitoring

## Reply Restrictions

Configure per-contact in Redis:
```bash
SET relationship:never_reply "+123456789,+987654321"
SET relationship:business_hours_only "+contact1,+contact2"
SET relationship:no_promotion "+spammy_contact"
```

## Monitoring

- Check logs: `docker logs whatsapp-container`
- View pending replies: `LRANGE pending_replies 0 -1` in Redis
- Health check: Add `/health` endpoint for uptime monitoring

## Future Enhancements

- [ ] WhatsApp Business API integration (no QR scan)
- [ ] Automatic message categorization (spam/business/personal)
- [ ] Integration with Dograh UI for reply rules
- [ ] Rate limit dashboards

## License

MIT - Part of Dograh Ecosystem