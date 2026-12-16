<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
  $paths = [
    'above_quantyva' => dirname(__DIR__) . '/quantyva-mail.php',
    'here_quantyva' => __DIR__ . '/quantyva-mail.php',
    'here_local' => __DIR__ . '/mail.local.php',
    'above_local' => dirname(__DIR__) . '/mail.local.php',
  ];
  $files = [];
  foreach ($paths as $name => $path) {
    $files[$name] = is_file($path);
  }
  $context = stream_context_create([
    'ssl' => [
      'peer_name' => 'smtp.hostinger.com',
      'verify_peer' => true,
      'verify_peer_name' => true,
    ],
  ]);
  $probe = function (string $target) use ($context): bool {
    $socket = @stream_socket_client($target, $errno, $errstr, 8, STREAM_CLIENT_CONNECT, $context);
    if (!$socket) {
      return false;
    }
    fclose($socket);
    return true;
  };
  echo json_encode([
    'ok' => false,
    'ready' => mailPassword() !== '',
    'files' => $files,
    'smtp465' => $probe('ssl://smtp.hostinger.com:465'),
    'smtp587' => $probe('tcp://smtp.hostinger.com:587'),
  ]);
  exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
  http_response_code(405);
  echo json_encode(['ok' => false]);
  exit;
}

const DESTINO = 'info@quantyva.net';

function campo(string $key, int $max): string {
  $value = isset($_POST[$key]) ? trim((string) $_POST[$key]) : '';
  $value = str_replace(["\r", "\n", "\0"], ' ', $value);
  if (function_exists('mb_substr')) {
    return mb_substr($value, 0, $max, 'UTF-8');
  }
  return substr($value, 0, $max);
}

function mailPassword(): string {
  $paths = [
    dirname(__DIR__) . '/quantyva-mail.php',
    __DIR__ . '/quantyva-mail.php',
    __DIR__ . '/mail.local.php',
    dirname(__DIR__) . '/mail.local.php',
  ];
  foreach ($paths as $path) {
    if (!is_file($path)) {
      continue;
    }
    $config = include $path;
    if (is_array($config) && isset($config['password'])) {
      return trim((string) $config['password']);
    }
    if (is_string($config)) {
      return trim($config);
    }
  }
  return '';
}

function smtpRead($socket): string {
  $response = '';
  while (($line = fgets($socket, 515)) !== false) {
    $response .= $line;
    if (isset($line[3]) && $line[3] === ' ') {
      break;
    }
  }
  return $response;
}

function smtpExpect($socket, ?string $command, int $code): void {
  if ($command !== null) {
    fwrite($socket, $command . "\r\n");
  }
  $response = smtpRead($socket);
  $got = (int) substr($response, 0, 3);
  if ($got !== $code) {
    throw new RuntimeException($got === 535 || $got === 534 ? 'auth' : 'smtp');
  }
}

function enviarSmtp(string $password, string $asunto, string $cuerpo, string $replyTo): void {
  $context = stream_context_create([
    'ssl' => [
      'peer_name' => 'smtp.hostinger.com',
      'verify_peer' => true,
      'verify_peer_name' => true,
    ],
  ]);
  $socket = stream_socket_client(
    'ssl://smtp.hostinger.com:465',
    $errno,
    $errstr,
    20,
    STREAM_CLIENT_CONNECT,
    $context
  );
  if (!$socket) {
    throw new RuntimeException('smtp');
  }
  stream_set_timeout($socket, 20);
  try {
    smtpExpect($socket, null, 220);
    smtpExpect($socket, 'EHLO quantyva.net', 250);
    smtpExpect($socket, 'AUTH LOGIN', 334);
    smtpExpect($socket, base64_encode(DESTINO), 334);
    smtpExpect($socket, base64_encode($password), 235);
    smtpExpect($socket, 'MAIL FROM:<' . DESTINO . '>', 250);
    smtpExpect($socket, 'RCPT TO:<' . DESTINO . '>', 250);
    smtpExpect($socket, 'DATA', 354);
    $cuerpo = preg_replace('/^\./m', '..', $cuerpo);
    $mensaje = implode("\r\n", [
      'From: Quantyva SAS <' . DESTINO . '>',
      'To: ' . DESTINO,
      'Reply-To: ' . $replyTo,
      'Subject: =?UTF-8?B?' . base64_encode($asunto) . '?=',
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      $cuerpo,
    ]);
    fwrite($socket, $mensaje . "\r\n.\r\n");
    smtpExpect($socket, null, 250);
    fwrite($socket, "QUIT\r\n");
  } finally {
    fclose($socket);
  }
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

$password = mailPassword();
if ($password === '') {
  http_response_code(503);
  echo json_encode(['ok' => false, 'reason' => 'config']);
  exit;
}

$asunto = 'Contacto desde el sitio de Quantyva SAS';
$cuerpo = $intent . "\n\nNombre: " . $nombre . "\nCorreo: " . $correo . "\n\n" . $mensaje . "\n";

try {
  enviarSmtp($password, $asunto, $cuerpo, $correo);
} catch (Throwable $error) {
  $reason = $error->getMessage() === 'auth' ? 'auth' : 'smtp';
  http_response_code(502);
  echo json_encode(['ok' => false, 'reason' => $reason]);
  exit;
}

echo json_encode(['ok' => true]);
