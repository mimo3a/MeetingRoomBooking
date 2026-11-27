# ---------- Build ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
# Schnell-Login mit den Demo-Konten (INT-102): nur mit true; der Hash schaltet die Tagesabfrage ein
ARG VITE_DEMO_LOGINS=false
ARG VITE_DEMO_PASSPHRASE_SHA256=
ENV VITE_DEMO_LOGINS=$VITE_DEMO_LOGINS
ENV VITE_DEMO_PASSPHRASE_SHA256=$VITE_DEMO_PASSPHRASE_SHA256
RUN npm run build

# ---------- Auslieferung ----------
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
