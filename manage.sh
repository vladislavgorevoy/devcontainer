#!/bin/bash
# Скрипт управления Docker контейнером разработки
set -e
# Цвета
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'
log() { echo -e "${GREEN}[INFO]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
error() { echo -e "${RED}[ERROR]${NC} $1"; }
# Проверка наличия docker-compose.yml
if [[ ! -f "docker-compose.yml" ]]; then
    error "Файл docker-compose.yml не найден. Запустите скрипт из корневой директории проекта."
    exit 1
fi

# Проверка: есть ли записи в /etc/hosts
hosts_needed() {
    if ! grep -q "# Docker Dev Containers" /etc/hosts 2>/dev/null; then
        return 0  # нужно добавить
    fi
    return 1  # уже есть
}

# Проверка: есть ли сертификаты
certs_needed() {
    if [[ ! -f ".docker/nginx/certs/server.crt" ]] || [[ ! -f ".docker/nginx/certs/server.key" ]]; then
        return 0  # нужны сертификаты
    fi
    return 1  # уже есть
}

# Генерация SSL сертификатов для разработки
generate_certs() {
    local CERTS_DIR=".docker/nginx/certs"
    local DOMAINS="app.dev front.app.dev db.app.dev localhost 127.0.0.1 ::1"

    # Проверка наличия mkcert
    if ! command -v mkcert &> /dev/null; then
        error "mkcert не установлен. Установите его: https://github.com/FiloSottile/mkcert"
        exit 1
    fi

    log "Создание директории для сертификатов..."
    mkdir -p "$CERTS_DIR"

    log "Установка локального CA (если ещё не установлен)..."
    mkcert -install

    log "Генерация сертификатов для: $DOMAINS"
    cd "$CERTS_DIR"

    # Удаляем старые файлы, чтобы избежать конфликтов имён
    rm -f server.crt server.key

    # Генерируем новые сертификаты
    mkcert $DOMAINS

    # Находим сгенерированные .pem файлы
    local CERT_FILE=$(ls *.pem | grep -v key | head -n1)
    local KEY_FILE=$(ls *-key.pem | head -n1)

    if [[ -z "$CERT_FILE" || -z "$KEY_FILE" ]]; then
        error "Не удалось найти сгенерированные сертификаты."
        exit 1
    fi

    log "Переименование сертификатов в server.crt и server.key..."
    mv "$CERT_FILE" server.crt
    mv "$KEY_FILE" server.key

    log "Сертификаты успешно созданы в: $CERTS_DIR"
    cd - > /dev/null
}

# Добавление записей в /etc/hosts
setup_hosts() {
    local MARKER_START="# Docker Dev Containers"
    local MARKER_END="# End of section"
    local HOSTS_FILE="/etc/hosts"
    local TEMP_FILE="$(mktemp)"

    # Проверяем, есть ли уже секция
    if grep -qF "$MARKER_START" "$HOSTS_FILE"; then
        log "Записи для Docker-контейнеров уже есть в /etc/hosts — обновление не требуется."
        return 0
    fi

    warn "Будут добавлены записи в /etc/hosts для локальных доменов:"
    echo "  127.0.0.1 app.dev"
    echo "  127.0.0.1 db.app.dev"
    echo "  127.0.0.1 front.app.dev"
    echo ""

    # Создаём содержимое новой секции
    cat > "$TEMP_FILE" <<EOF
$MARKER_START
127.0.0.1  app.dev
127.0.0.1  db.app.dev
127.0.0.1  front.app.dev
$MARKER_END
EOF

    # Запрашиваем sudo и добавляем в /etc/hosts
    log "Запрашиваем права sudo для изменения /etc/hosts..."
    if sudo sh -c "cat '$TEMP_FILE' >> '$HOSTS_FILE'"; then
        log "Записи успешно добавлены в /etc/hosts."
    else
        error "Не удалось обновить /etc/hosts. Убедитесь, что у вас есть права sudo."
        rm -f "$TEMP_FILE"
        exit 1
    fi

    rm -f "$TEMP_FILE"
}

case "${1:-help}" in
    "start")
        # Автопроверка: hosts
        if hosts_needed; then
            warn "Не найдены записи для app.dev, front.app.dev, db.app.dev в /etc/hosts."
            read -p "Хотите автоматически добавить их? (y/N): " -n 1 -r
            echo
            if [[ $REPLY =~ ^[Yy]$ ]]; then
                "$0" hosts
            else
                log "Пропускаем настройку /etc/hosts. HTTPS может не работать корректно."
            fi
        fi

        # Автопроверка: сертификаты
        if certs_needed; then
            warn "Не найдены TLS-сертификаты (server.crt / server.key)."
            read -p "Хотите сгенерировать их с помощью mkcert? (y/N): " -n 1 -r
            echo
            if [[ $REPLY =~ ^[Yy]$ ]]; then
                "$0" certs
            else
                log "Пропускаем генерацию сертификатов. HTTPS будет недоступен или с ошибками."
            fi
        fi

        log "Запуск среды разработки..."
        docker compose up -d
        sleep 5
        docker compose ps
        echo ""
        log "Доступные URL:"
        echo "  - Backend (PHP): https://app.dev"
        echo "  - Frontend: https://front.app.dev"
        echo "  - PHPMyAdmin: https://db.app.dev"
        ;;
    "stop")
        log "Остановка среды разработки..."
        docker compose stop
        ;;
    "restart")
        log "Перезапуск среды разработки..."
        docker compose restart
        sleep 5
        docker compose ps
        ;;
    "logs")
        docker compose logs -f "${2:-}"
        ;;
    "exec")
        if [[ -z "$2" ]]; then
            error "Укажите сервис: nginx, php, mariadb, frontend, phpmyadmin"
            exit 1
        fi
        docker compose exec "$2" "${3:-sh}"
        ;;
    "status")
        docker compose ps
        ;;
    "rebuild")
        log "Пересборка контейнеров..."
        docker compose build --no-cache
        docker compose up -d
        ;;
    "destroy")
        warn "Полное удаление контейнеров и данных!"
        read -p "Вы уверены? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            docker compose down -v
            log "Контейнеры и данные удалены."
        fi
        ;;
    "kill")
        warn "Полное удаление контейнеров, данных и загруженных образов!"
        read -p "Вы уверены? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            docker compose down -v
            docker compose down --rmi all
            log "Контейнеры и данные удалены."
        fi
        ;;
    "backup-db")
        log "Создание бэкапа базы данных..."
        mkdir -p backups
        filename="backup_$(date +%Y%m%d_%H%M%S).sql"
        docker compose exec -T mariadb mysqldump -u root -pdevpass123 devdb > "backups/$filename"
        log "Бэкап создан: backups/$filename"
        ;;
    "certs")
        generate_certs
        ;;
    "hosts")
        setup_hosts
        ;;
    "help"|*)
        echo -e "${YELLOW}Управление Docker контейнером разработки${NC}"
        echo ""
        echo "Использование: $0 <команда> [параметры]"
        echo ""
        echo "Команды:"
        echo "  start              - Запустить все контейнеры"
        echo "  stop               - Остановить все контейнеры"
        echo "  restart            - Перезапустить все контейнеры"
        echo "  status             - Показать статус контейнеров"
        echo "  logs [service]     - Показать логи"
        echo "  exec <service>     - Войти в контейнер"
        echo "  rebuild            - Пересобрать контейнеры"
        echo "  backup-db          - Создать бэкап БД"
        echo "  certs              - Сгенерировать TLS-сертификаты (mkcert → server.crt/key)"
        echo "  hosts              - Сделать записи для виртуальных хостов в /etc/hosts"
        echo "  destroy            - Удалить все контейнеры и данные"
        echo "  kill               - Удалить все контейнеры, данные и образы"
        echo "  help               - Показать эту справку"
        ;;
esac
