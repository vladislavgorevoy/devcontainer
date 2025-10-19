<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>It Works!</title>
</head>
<body>
<p><?php
// Проверка: если PHP выполняется, выведем сообщение
if (function_exists('phpversion')) {
    echo "It Works!";
} else {
    // Этот блок никогда не выполнится, если интерпретатор PHP работает,
    // но добавлен для демонстрации логики проверки
    echo "PHP не работает.";
}
?></p>
</body>
</html>
