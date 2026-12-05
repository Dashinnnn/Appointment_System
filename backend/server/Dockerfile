FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server ./server
COPY database ./database
ENV NODE_ENV=production
EXPOSE 4000
CMD ["sh", "-c", "node server/scripts/migrate.js && node server/index.js"]
