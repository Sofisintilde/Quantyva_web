<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
  http_response_code(405);
  echo json_encode(['ok' => false]);
  exit;
}

$destino = 'info@quantyva.net';

function campo(string $key, int $max): string {
  $value = isset($_POST[$key]) ? trim((string) $_POST[$key]) : '';
  $value = str_replace(["\r", "\n", "\0"], ' ', $value);
  if (function_exists('mb_substr')) {
    return mb_substr($value, 0, $max, 'UTF-8');
  }
  return substr($value, 0, $max);
}

$nombre = campo('nombre', 120);
$correo = campo('correo', 160);
$intent = campo('intent', 160);
$mensaje = isset($_POST['mensaje']) ? trim((string) $_POST['mensaje']) : '';
$mensaje = str_replace(["\r\n", "\r"], "\n", $mensaje);
$mensaje = str_replace("\0", '', $mensaje);
if (function_exists('mb_substr')) {
  $mensaje = mb_substr($mensaje, 0, 4000, 'UTF-8');
} else {
  $mensaje = substr($mensaje, 0, 4000);
}

if ($nombre === '' || $intent === '' || $mensaje === '' || !filter_var($correo, FILTER_VALIDATE_EMAIL)) {
  http_response_code(400);
  echo json_encode(['ok' => false]);
  exit;
}

$asunto = 'Contacto desde el sitio de Quantyva SAS';
$cuerpo = $intent . "\n\nNombre: " . $nombre . "\nCorreo: " . $correo . "\n\n" . $mensaje . "\n";
$asuntoCod = '=?UTF-8?B?' . base64_encode($asunto) . '?=';
$headers = implode("\r\n", [
  'MIME-Version: 1.0',
  'Content-Type: text/plain; charset=UTF-8',
  'Content-Transfer-Encoding: 8bit',
  'From: Quantyva SAS <info@quantyva.net>',
  'Reply-To: ' . $correo,
]);

$enviado = mail($destino, $asuntoCod, $cuerpo, $headers, '-finfo@quantyva.net');
if (!$enviado) {
  http_response_code(502);
  echo json_encode(['ok' => false]);
  exit;
}

echo json_encode(['ok' => true]);
