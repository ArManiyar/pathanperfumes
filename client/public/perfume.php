<?php
/**
 * A perfume's own page on static hosting: the built index.html with that perfume's title, price, photo and words put in, so search
 * engines and link previews can read it. The API writes them (server/src/services/perfumePage.js); this only fetches and places them.
 * .htaccess sends /perfume/<slug> and /sitemap.xml here.
 */
$shell = (string) file_get_contents(__DIR__ . '/index.html');

/** A fact the build wrote into index.html (client/vite.config.js). */
function fact(string $shell, string $name): string {
    return preg_match('/<meta name="' . $name . '" content="([^"]*)"/', $shell, $m) ? html_entity_decode($m[1]) : '';
}

/** What the API answers, or null when it cannot. */
function ask(string $url): ?string {
    if (!function_exists('curl_init')) return null;
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 6, CURLOPT_USERAGENT => 'perfume.php']);
    $body = curl_exec($c);
    return is_string($body) && curl_getinfo($c, CURLINFO_RESPONSE_CODE) === 200 ? $body : null;
}

$api = rtrim(fact($shell, 'pp-api'), '/');
$open = $api !== '' && fact($shell, 'pp-closed') !== 'true';

if (isset($_GET['sitemap'])) {
    header('Content-Type: application/xml; charset=utf-8');
    header('Cache-Control: no-cache');
    echo ($open ? ask("$api/api/pages/sitemap.xml") : null) ?? file_get_contents(__DIR__ . '/sitemap.xml');
    exit;
}

$slug = is_string($_GET['slug'] ?? null) ? $_GET['slug'] : '';
if ($slug === '') { header('Location: /'); exit; } // this file opened by itself
$size = (int) ($_GET['size'] ?? 0);
$page = $open ? json_decode(ask("$api/api/pages/perfume/" . rawurlencode($slug) . ($size > 0 ? "?size=$size" : '')) ?? '', true) : null;

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
if (!is_array($page) || !isset($page['status'], $page['head'], $page['body'])) {
    // The store still loads and explains itself; 503 tells search engines to come back rather than drop the page.
    http_response_code(503);
    header('Retry-After: 3600');
    echo $shell;
    exit;
}
http_response_code((int) $page['status']);
$html = preg_replace_callback('/<!--page:head-->.*?<!--\/page:head-->/s', fn() => $page['head'], $shell, 1);
echo str_replace('<!--page:body-->', $page['body'], $html);
