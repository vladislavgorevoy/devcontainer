FROM php:8.4.13-fpm-alpine
# Обновление системы и установка зависимостей
RUN apk update && apk add --no-cache \
    git \
    curl \
    libpng-dev \
    libjpeg-turbo-dev \
    libwebp-dev \
    freetype-dev \
    libxml2-dev \
    libxslt-dev \
    zip \
    unzip \
    libzip-dev \
    icu-dev \
    oniguruma-dev \
    autoconf \
    g++ \
    make \
    linux-headers \
    imagemagick-dev \
    && rm -rf /var/cache/apk/*

# Конфигурация и установка PHP расширений
RUN docker-php-ext-configure gd \
    --with-freetype \
    --with-jpeg \
    --with-webp \
    && docker-php-ext-install -j$(nproc) \
    pdo \
    pdo_mysql \
    mysqli \
    zip \
    intl \
    gd \
    xml \
    xsl \
    mbstring \
    opcache \
    exif \
    pcntl \
    bcmath \
    sockets

# Установка дополнительных расширений через PECL
RUN pecl install \
    redis \
    imagick \
    xdebug \
    && docker-php-ext-enable \
    redis \
    imagick \
    xdebug

# Установка Composer
COPY --from=composer:2.8.12 /usr/bin/composer /usr/bin/composer

# Создание пользователя для безопасности
RUN addgroup -g 1000 -S www && \
    adduser -u 1000 -S www -G www

# Настройка директорий и прав
RUN mkdir -p /var/www/html /var/log/php && \
    chown -R www:www /var/www/html /var/log/php

# Рабочая директория
WORKDIR /var/www/html

# Переключение на пользователя www
USER www

# Проверка здоровья
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD pidof php-fpm || exit 1

EXPOSE 9000
CMD ["php-fpm"]
