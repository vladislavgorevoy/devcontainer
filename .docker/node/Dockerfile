FROM node:24

# Устанавливаем системные зависимости
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        git \
        python3 \
        build-essential \
        && rm -rf /var/lib/apt/lists/*

# Активируем Yarn и устанавливаем Gulp CLI глобально
RUN corepack enable && \
    corepack prepare yarn@4.10.3 --activate && \
    npm install -g gulp-cli

WORKDIR /app

# Копируем зависимости
COPY ./application/package*.json ./application/yarn.lock ./

# Устанавливаем зависимости и настраиваем Yarn для работы в Docker
RUN yarn config set nodeLinker node-modules && \
    yarn install --immutable

EXPOSE 8000 3001

# Запускаем напрямую через gulp (не через yarn)
CMD ["gulp"]
