# Simple Dockerfile for the Express app
FROM node:20-slim

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install --production

# Copy the app
COPY app.js .

# Expose port
EXPOSE 5000

# Run the app
CMD ["node", "app.js"]
