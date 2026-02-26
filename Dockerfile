# Stage 1: Build the frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# We need to set the API URL for the build
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Stage 2: Serve the backend
FROM node:20-alpine
WORKDIR /app

# Copy package.json from root and install dependencies
COPY package*.json ./
RUN npm install --production

# Copy backend source code to its folder
COPY server/ ./server/

# Copy built frontend from Stage 1 to /app/dist
COPY --from=frontend-builder /app/dist ./dist

# Ensure uploads directory exists inside server folder
RUN mkdir -p /app/server/uploads

# Set environment variables
ENV NODE_ENV=production
ENV PORT=5000

# Expose the API port
EXPOSE 5000

# Start the server (index.js is inside server folder)
CMD ["node", "server/index.js"]
