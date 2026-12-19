FROM node:24-slim AS ui
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY public ./public
COPY simulation.ts forest.json Intel.tsx cyber.css index.html World.tsx main.tsx style.css vite.config.mjs ./
RUN npx vite build
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY insights.py main.py sources.py ./
COPY --from=ui /app/dist ./dist
USER 10001
CMD ["python","-m","uvicorn","main:app","--host","0.0.0.0","--port","8000"]

