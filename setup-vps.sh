#!/bin/bash
# VPS Setup Script for WhatsApp AI Assistant

set -e

echo "Setting up WhatsApp AI Assistant on VPS..."

# Create directory
sudo mkdir -p /opt/ai-call-server/whatsapp-bot
sudo chown $USER:$USER /opt/ai-call-server/whatsapp-bot

# Run from current directory (after copying files)
cd /opt/ai-call-server/whatsapp-bot

# Install dependencies
npm install --production

# Copy Dograh connection settings
if [ -f /opt/ai-call-server/dograh/.env ]; then
    echo "Copying Dograh connection settings..."
    grep -E "^(POSTGRES_|REDIS_)" /opt/ai-call-server/dograh/.env >> .env
fi

echo "Setup complete!"
echo "Run: node index.js"
echo "Then scan the QR code with your WhatsApp app"