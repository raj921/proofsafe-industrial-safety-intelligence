FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PROOFSAFE_HOST=0.0.0.0
ENV PROOFSAFE_PORT=8787
ENV PROOFSAFE_DATA_DIR=/app/data
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/server-dist ./server-dist
RUN mkdir -p /app/data
VOLUME ["/app/data"]
EXPOSE 8787
USER node
CMD ["node", "server-dist/server/index.js"]
