FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY index.mjs ./
ENV PASTA_DADOS=/dados PORTA=3000
VOLUME ["/dados"]
EXPOSE 3000
CMD ["node", "index.mjs"]
