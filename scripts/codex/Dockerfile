# Obraz do sprawdzeń Codexa (decyzja Waldemara W6, 2026-12-06): Codex w osobnym kontenerze, repozytorium tylko
# do odczytu. Budowany i uruchamiany przez scripts/codex/uruchom-codex.sh. Bez sekretów w obrazie.
FROM node:22-bookworm-slim
ARG CODEX_VERSION=0.172.0
RUN apt-get update && apt-get install -y --no-install-recommends git ripgrep ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g @openai/codex@${CODEX_VERSION} && npm cache clean --force
# Repozytorium jest podpięte z innym właścicielem - git ma je czytać bez ostrzeżenia
RUN git config --system --add safe.directory '*'
USER node
ENV CODEX_HOME=/home/node/.codex
RUN mkdir -p /home/node/.codex
WORKDIR /repo
