<?php
// Receives inquiry forms and emails them directly via authenticated SMTP (Hostinger).
// Recipients live here, not in the browser. SMTP credentials live in
// a .env file kept outside the web root on the server (never in git/dist).
const RECIPIENTS = ['renier.trenuela@gmail.com', 'ferdzsabado@gmail.com'];

header('Content-Type: application/json');

function fail(int $code, string $error): void {
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $error]);
    exit;
}

function load_smtp_config(): ?array {
    // Prefer a .env above public_html so deploys can never overwrite or expose it.
    foreach ([__DIR__ . '/../.env', __DIR__ . '/.env'] as $file) {
        if (!is_file($file)) continue;
        $env = [];
        foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || strpos($line, '=') === false) continue;
            [$k, $v] = explode('=', $line, 2);
            $v = trim($v);
            if (strlen($v) >= 2 && $v[0] === $v[-1] && ($v[0] === '"' || $v[0] === "'")) $v = substr($v, 1, -1);
            $env[trim($k)] = $v;
        }
        if (!empty($env['SMTP_USER']) && !empty($env['SMTP_PASS'])) {
            return [
                'host' => $env['SMTP_HOST'] ?? 'smtp.hostinger.com',
                'port' => (int)($env['SMTP_PORT'] ?? 465),
                'user' => $env['SMTP_USER'],
                'pass' => $env['SMTP_PASS'],
            ];
        }
    }
    return null;
}

function smtp_read($fp): string {
    $data = '';
    while (($line = fgets($fp, 1024)) !== false) {
        $data .= $line;
        if (isset($line[3]) && $line[3] === ' ') break;
    }
    return $data;
}

function smtp_cmd($fp, string $cmd, string $expect): void {
    if ($cmd !== '') fwrite($fp, $cmd . "\r\n");
    $res = smtp_read($fp);
    if (strpos($res, $expect) !== 0) {
        error_log('SMTP unexpected reply: ' . trim($res));
        throw new RuntimeException('SMTP failure');
    }
}

function smtp_send(array $cfg, array $to, string $replyTo, string $subject, string $body): void {
    $fp = stream_socket_client('ssl://' . $cfg['host'] . ':' . $cfg['port'], $errno, $errstr, 15);
    if (!$fp) throw new RuntimeException("SMTP connect: $errstr");
    stream_set_timeout($fp, 20);
    try {
        smtp_cmd($fp, '', '220');
        smtp_cmd($fp, 'EHLO yaramay.online', '250');
        smtp_cmd($fp, 'AUTH LOGIN', '334');
        smtp_cmd($fp, base64_encode($cfg['user']), '334');
        smtp_cmd($fp, base64_encode($cfg['pass']), '235');
        smtp_cmd($fp, 'MAIL FROM:<' . $cfg['user'] . '>', '250');
        foreach ($to as $rcpt) smtp_cmd($fp, 'RCPT TO:<' . $rcpt . '>', '25');

        $headers = [
            'Date: ' . date('r'),
            'From: Yaramay Website <' . $cfg['user'] . '>',
            'To: ' . implode(', ', $to),
            'Reply-To: ' . $replyTo,
            'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
            'Message-ID: <' . bin2hex(random_bytes(8)) . '@yaramay.online>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
        ];
        $data = implode("\r\n", $headers) . "\r\n\r\n" . chunk_split(base64_encode($body));
        smtp_cmd($fp, 'DATA', '354');
        fwrite($fp, $data . "\r\n.\r\n");
        smtp_cmd($fp, '', '250');
        fwrite($fp, "QUIT\r\n");
    } finally {
        fclose($fp);
    }
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'Method not allowed');

// Honeypot: bots fill this hidden field.
if (!empty($_POST['website'])) {
    echo json_encode(['ok' => true]);
    exit;
}

function clean(string $key, int $max = 5000): string {
    $v = trim((string)($_POST[$key] ?? ''));
    return mb_substr(str_replace(["\r", "\0"], '', $v), 0, $max);
}

$name = clean('from_name', 200);
$email = clean('reply_to', 200);
$plan = clean('plan', 200);
$message = clean('message');

if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) fail(422, 'Invalid name or email');

$cfg = load_smtp_config();
if (!$cfg) fail(500, 'Mail not configured');

$subject = 'New Inquiry from ' . str_replace("\n", ' ', $name);
$body = "Name: $name\nEmail: $email\nPlan/Type: " . ($plan ?: 'N/A') . "\n\nMessage:\n" . ($message ?: '(none)') . "\n";

try {
    smtp_send($cfg, RECIPIENTS, $email, $subject, $body);
} catch (Throwable $e) {
    error_log('send-inquiry: ' . $e->getMessage());
    fail(500, 'Mail failed');
}
echo json_encode(['ok' => true]);
