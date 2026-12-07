# Backend API image
FROM node:20-alpine

WORKDIR /app

# Install dependencies first so Docker can cache this layer
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

# Copy application source
COPY src ./src

# Run as the unprivileged "node" user that ships with the image
USER node

ENV NODE_ENV=production \
    PORT=5000

EXPOSE 5000

CMD ["node", "src/server.js"]
