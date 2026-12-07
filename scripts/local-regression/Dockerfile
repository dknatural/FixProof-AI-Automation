FROM mcr.microsoft.com/playwright:v1.65.1-noble
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 NEXT_TELEMETRY_DISABLED=1
WORKDIR /work/app
COPY app/package.json app/package-lock.json ./
RUN npm ci --no-audit --no-fund
WORKDIR /work/automation
COPY automation/package.json automation/package-lock.json ./
RUN npm ci --no-audit --no-fund
