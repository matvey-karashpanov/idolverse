FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --include=dev && npm cache clean --force

COPY . .
RUN npm run build

ENV NODE_ENV=production
CMD ["npm", "run", "start:cloud"]
