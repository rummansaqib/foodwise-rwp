# One container = the whole FoodWise system (web app + API gateway + FastAPI backend).
# Used by Render / Railway / Fly.io / Hugging Face Spaces (see DEPLOY_LIVE.md).
FROM node:20-slim AS web
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
COPY gateway/requirements.txt gateway/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt -r gateway/requirements.txt
COPY backend backend
COPY gateway gateway
COPY deploy deploy
COPY --from=web /app/dist dist
ENV FOODWISE_CORS_ORIGINS=*
EXPOSE 8080
CMD ["sh", "deploy/start_cloud.sh"]
