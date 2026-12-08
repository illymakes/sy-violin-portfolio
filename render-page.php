<?php
/**
 * Refresh initial HTML metadata from Pages CMS on Hostinger.
 * The ordinary HTML body remains the fallback; js/site-cms.js updates its content.
 * No local PHP installation, package manager, or build step is required.
 */
declare(strict_types=1);

const STRINGS_ORIGIN = 'https://shannonstrings.com';

function stringsEscape(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function stringsText($value): ?string {
    return is_string($value) && trim($value) !== '' ? trim($value) : null;
}

/** Only fixed, local content files can be read. Malformed or missing files are optional. */
function stringsContent(string $name): ?array {
    if (!in_array($name, ['site', 'home', 'about', 'services', 'media', 'contact'], true)) return null;
    $raw = @file_get_contents(__DIR__ . '/content/' . $name . '.json', false, null, 0, 1048577);
    if ($raw === false || strlen($raw) > 1048576) return null;
    try {
        $data = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
        // Content files must contain JSON objects, not lists or scalar values.
        return is_array($data) && preg_match('/^\s*\{/', $raw) ? $data : null;
    } catch (Throwable $error) {
        return null;
    }
}

function stringsAttribute(string $tag, string $name): ?string {
    $pattern = '~(?:^|\s)' . preg_quote($name, '~') . '\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s"\'=<>`]+))~i';
    if (!preg_match($pattern, $tag, $match, PREG_UNMATCHED_AS_NULL)) return null;
    return html_entity_decode($match[1] ?? $match[2] ?? $match[3] ?? '', ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

/** Sharing images must be existing raster files inside this site's images directory. */
function stringsImage($value): ?string {
    if (!is_string($value) || strlen($value) > 2048 || strpos($value, '/images/') !== 0) return null;
    $path = rawurldecode($value);
    if (strpos($path, '/images/') !== 0 || preg_match('~[\\\\\x00-\x1f\x7f?#%]~', $path)) return null;
    if (!preg_match('~\.(?:jpe?g|png|gif|webp|avif)$~iD', $path)) return null;
    $parts = explode('/', substr($path, 1));
    foreach ($parts as $part) if ($part === '' || $part === '.' || $part === '..') return null;
    $base = realpath(__DIR__ . '/images');
    $file = @realpath(__DIR__ . $path);
    if ($base === false || $file === false || !is_file($file) || strpos($file, $base . DIRECTORY_SEPARATOR) !== 0) return null;
    return STRINGS_ORIGIN . '/' . implode('/', array_map('rawurlencode', $parts));
}

function stringsWebUrl($value): ?string {
    if (!is_string($value) || strlen($value) > 4096 || preg_match('/[\x00-\x20\x7f]/', $value)) return null;
    $parts = parse_url($value);
    if (!is_array($parts) || !in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true) || empty($parts['host']) || isset($parts['user']) || isset($parts['pass'])) return null;
    return filter_var($value, FILTER_VALIDATE_URL) !== false ? $value : null;
}

function stringsPlainText(string $html): string {
    $text = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    return trim(preg_replace('/\s+/u', ' ', $text) ?? $text);
}

function stringsServiceItems(?array $services): ?array {
    if (!isset($services['items']) || !is_array($services['items'])) return null;
    $items = [];
    foreach ($services['items'] as $service) {
        if (!is_array($service) || stringsText($service['name'] ?? null) === null) continue;
        $item = ['@type' => 'Service', 'name' => trim($service['name'])];
        if (is_string($service['description'] ?? null)) $item['description'] = stringsPlainText($service['description']);
        $items[] = $item;
    }
    return $items || !$services['items'] ? $items : null;
}

function stringsPerson(array $entity, ?array $site, ?array $about): array {
    $isBusiness = ($entity['@type'] ?? null) === 'LocalBusiness';
    foreach (['name', 'jobTitle'] as $key) {
        $value = stringsText($site[$key] ?? null);
        if ($value !== null && (!$isBusiness || $key === 'name')) $entity[$key] = $value . ($isBusiness ? ' — Violinist' : '');
    }
    $email = stringsText($site['email'] ?? null);
    if ($email !== null && filter_var($email, FILTER_VALIDATE_EMAIL)) $entity['email'] = $email;
    $image = stringsImage($about['photo'] ?? null);
    if ($image !== null) $entity['image'] = $image;
    $location = stringsText($site['location'] ?? null);
    if ($location !== null) {
        $parts = preg_split('/,\s*/u', $location, 2);
        $address = is_array($entity['address'] ?? null) ? $entity['address'] : [];
        $address['@type'] = 'PostalAddress';
        $address['addressLocality'] = $parts[0];
        if (isset($parts[1]) && $parts[1] !== '') $address['addressRegion'] = $parts[1];
        else unset($address['addressRegion']);
        $entity['address'] = $address;
    }
    if (isset($site['socialLinks']) && is_array($site['socialLinks'])) {
        $links = [];
        foreach ($site['socialLinks'] as $social) {
            $url = is_array($social) ? stringsWebUrl($social['url'] ?? null) : null;
            if ($url !== null) $links[] = $url;
        }
        $entity['sameAs'] = array_values(array_unique($links));
    }
    return $entity;
}

/** Update the known schema structures while retaining authored fields and fallbacks. */
function stringsSchema(array $schema, string $page, ?array $site, ?array $data, ?array $about, ?array $services): array {
    $description = stringsText($data['seo']['description'] ?? null);
    $serviceItems = stringsServiceItems($services);
    if ($page === 'home' && isset($schema['@graph']) && is_array($schema['@graph'])) {
        foreach ($schema['@graph'] as &$entity) {
            if (!is_array($entity) || !in_array($entity['@type'] ?? null, ['Person', 'LocalBusiness'], true)) continue;
            $entity = stringsPerson($entity, $site, $about);
            if ($description !== null) $entity['description'] = $description;
            if (($entity['@type'] ?? null) === 'Person' && $serviceItems !== null) {
                $offers = [];
                foreach ($serviceItems as $item) $offers[] = ['@type' => 'Offer', 'itemOffered' => $item];
                $entity['hasOfferCatalog'] = ['@type' => 'OfferCatalog', 'name' => 'Violin Services', 'itemListElement' => $offers];
            }
        }
        unset($entity);
    } elseif ($page === 'about' && ($schema['@type'] ?? null) === 'ProfilePage' && is_array($schema['mainEntity'] ?? null)) {
        $schema['mainEntity'] = stringsPerson($schema['mainEntity'], $site, $about);
    } elseif ($page === 'services' && ($schema['@type'] ?? null) === 'ItemList') {
        $name = stringsText($site['name'] ?? null);
        if ($name !== null) $schema['name'] = $name . ' Violin Services';
        if ($description !== null) $schema['description'] = $description;
        $schema['url'] = STRINGS_ORIGIN . '/services.html';
        if ($serviceItems !== null) {
            $schema['itemListElement'] = [];
            foreach ($serviceItems as $index => $item) {
                $item['provider'] = ['@id' => STRINGS_ORIGIN . '/#shannon'];
                $item['areaServed'] = 'Western New York';
                $schema['itemListElement'][] = ['@type' => 'ListItem', 'position' => $index + 1, 'item' => $item];
            }
        }
    }
    return $schema;
}

function stringsMetadata(string $html, string $page, bool $preview): string {
    $site = stringsContent('site');
    $data = stringsContent($page);
    $home = $page === 'home' ? $data : stringsContent('home');
    $about = $page === 'about' ? $data : stringsContent('about');
    $services = $page === 'services' ? $data : stringsContent('services');
    $seo = is_array($data['seo'] ?? null) ? $data['seo'] : [];
    $title = stringsText($seo['title'] ?? null);
    $description = stringsText($seo['description'] ?? null);
    $ogTitle = stringsText($seo['ogTitle'] ?? null) ?? $title;
    $ogDescription = stringsText($seo['ogDescription'] ?? null) ?? $description;
    // A broken page JSON file leaves that page's existing metadata untouched.
    $imagePath = stringsText($seo['image'] ?? null) ?? ($data !== null ? stringsText($home['hero']['image'] ?? null) : null);
    $image = stringsImage($imagePath);
    $imageAlt = stringsText($seo['imageAlt'] ?? null) ?? ($data !== null ? stringsText($home['hero']['imageAlt'] ?? null) : null);
    $siteName = stringsText($site['name'] ?? null);
    $canonical = STRINGS_ORIGIN . ($page === 'home' ? '/' : '/' . $page . '.html');
    $values = [
        'description' => $description,
        'og:type' => in_array($seo['ogType'] ?? null, ['website', 'profile'], true) ? $seo['ogType'] : null,
        'og:site_name' => $siteName !== null ? $siteName . ' — Violinist' : null,
        'og:title' => $ogTitle, 'og:description' => $ogDescription, 'og:url' => $canonical,
        'og:image' => $image, 'og:image:alt' => $imageAlt,
        'twitter:card' => 'summary_large_image',
        'twitter:title' => stringsText($seo['twitterTitle'] ?? null) ?? $ogTitle,
        'twitter:description' => stringsText($seo['twitterDescription'] ?? null) ?? $ogDescription,
        'twitter:image' => $image, 'twitter:image:alt' => $imageAlt,
    ];
    if ($preview) $values['robots'] = 'noindex, nofollow, noarchive';
    $html = preg_replace_callback('~<head\b[^>]*>.*?</head>~is', function ($match) use ($values, $title, $canonical, $page, $site, $data, $about, $services) {
        $head = $match[0];
        $added = [];
        if ($title !== null) {
            $head = preg_replace_callback('~<title\b[^>]*>.*?</title>~is', function () use ($title) { return '<title>' . stringsEscape($title) . '</title>'; }, $head, 1, $count) ?? $head;
            if (!$count) $added[] = '<title>' . stringsEscape($title) . '</title>';
        }
        $seen = [];
        $head = preg_replace_callback('~<meta\b[^>]*>~i', function ($tag) use ($values, &$seen) {
            $key = strtolower(stringsAttribute($tag[0], 'name') ?? stringsAttribute($tag[0], 'property') ?? '');
            if (!array_key_exists($key, $values) || $values[$key] === null) return $tag[0];
            $seen[$key] = true;
            return '<meta ' . (strpos($key, 'og:') === 0 ? 'property' : 'name') . '="' . $key . '" content="' . stringsEscape($values[$key]) . '">';
        }, $head) ?? $head;
        foreach ($values as $key => $value) {
            if ($value !== null && !isset($seen[$key])) $added[] = '<meta ' . (strpos($key, 'og:') === 0 ? 'property' : 'name') . '="' . $key . '" content="' . stringsEscape($value) . '">';
        }
        $hasCanonical = false;
        $head = preg_replace_callback('~<link\b[^>]*>~i', function ($tag) use ($canonical, &$hasCanonical) {
            if (strtolower(stringsAttribute($tag[0], 'rel') ?? '') !== 'canonical') return $tag[0];
            $hasCanonical = true;
            return '<link rel="canonical" href="' . stringsEscape($canonical) . '">';
        }, $head) ?? $head;
        if (!$hasCanonical) $added[] = '<link rel="canonical" href="' . stringsEscape($canonical) . '">';
        $head = preg_replace_callback('~<script\b([^>]*)>(.*?)</script>~is', function ($tag) use ($page, $site, $data, $about, $services) {
            if (strtolower(stringsAttribute($tag[1], 'type') ?? '') !== 'application/ld+json') return $tag[0];
            try {
                $schema = json_decode($tag[2], true, 64, JSON_THROW_ON_ERROR);
                if (!is_array($schema)) return $tag[0];
                $schema = stringsSchema($schema, $page, $site, $data, $about, $services);
                $json = json_encode($schema, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR);
                return '<script' . $tag[1] . ">\n" . $json . "\n</script>";
            } catch (Throwable $error) {
                return $tag[0];
            }
        }, $head) ?? $head;
        return preg_replace_callback('~</head>~i', function () use ($added) { return implode("\n", $added) . "\n</head>"; }, $head, 1) ?? $head;
    }, $html, 1) ?? $html;
    return preg_replace('~<html\b~i', '<html data-seo-rendered="true"', $html, 1) ?? $html;
}

/** Version only existing local CSS/JS; never fetch external URLs or traverse directories. */
function stringsVersionAssets(string $html): string {
    $root = realpath(__DIR__);
    if ($root === false) return $html;
    return preg_replace_callback('~<(script|link)\b[^>]*>~i', function ($tag) use ($root) {
        $attribute = strtolower($tag[1]) === 'script' ? 'src' : 'href';
        $url = stringsAttribute($tag[0], $attribute);
        if ($url === null || strlen($url) > 2048 || preg_match('~^[a-z][a-z0-9+.-]*:|^//|[\\\\\x00-\x20\x7f]~i', $url)) return $tag[0];
        $parts = parse_url($url);
        if (!is_array($parts) || empty($parts['path']) || isset($parts['host'])) return $tag[0];
        $relative = ltrim($parts['path'], '/');
        $extension = $attribute === 'src' ? 'js' : 'css';
        if (!preg_match('~^(?:css|js|vendor)/(?:[a-z0-9_-][a-z0-9_.-]*/)*[a-z0-9_-][a-z0-9_.-]*\.' . $extension . '$~iD', $relative)) return $tag[0];
        $file = @realpath($root . '/' . $relative);
        if ($file === false || strpos($file, $root . DIRECTORY_SEPARATOR) !== 0 || !is_file($file)) return $tag[0];
        $modified = @filemtime($file);
        if ($modified === false) return $tag[0];
        $query = [];
        foreach (explode('&', $parts['query'] ?? '') as $parameter) {
            if ($parameter !== '' && rawurldecode(explode('=', $parameter, 2)[0]) !== 'v') $query[] = $parameter;
        }
        $query[] = 'v=' . $modified;
        $versioned = $parts['path'] . '?' . implode('&', $query) . (isset($parts['fragment']) ? '#' . $parts['fragment'] : '');
        $pattern = '~(\s' . $attribute . '\s*=\s*)(?:"[^"]*"|\'[^\']*\'|[^\s"\'=<>`]+)~i';
        return preg_replace_callback($pattern, function ($attr) use ($versioned) { return $attr[1] . '"' . stringsEscape($versioned) . '"'; }, $tag[0], 1) ?? $tag[0];
    }, $html) ?? $html;
}

function stringsHost($raw): ?string {
    if (!is_string($raw) || !preg_match('~^([a-z0-9.-]+|\[::1\])(?::([0-9]{1,5}))?$~iD', $raw, $match)) return null;
    if (isset($match[2]) && ((int) $match[2] < 1 || (int) $match[2] > 65535)) return null;
    $host = strtolower($match[1]);
    return in_array($host, ['shannonstrings.com', 'www.shannonstrings.com', 'preview.shannonstrings.com', 'localhost', '127.0.0.1', '[::1]'], true) ? $host : null;
}

function stringsError(int $status, string $message): void {
    http_response_code($status);
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') echo $message . "\n";
}

function stringsMain(): void {
    $host = stringsHost($_SERVER['HTTP_HOST'] ?? '');
    if ($host === null) { stringsError(421, 'Unknown website hostname.'); return; }
    $preview = $host === 'preview.shannonstrings.com';
    if ($preview) header('X-Robots-Tag: noindex, nofollow, noarchive');
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method, ['GET', 'HEAD'], true)) { header('Allow: GET, HEAD'); stringsError(405, 'Method not allowed.'); return; }
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    $routes = ['/' => 'home', '/index.html' => 'home', '/about.html' => 'about', '/services.html' => 'services', '/media.html' => 'media', '/contact.html' => 'contact'];
    $page = is_string($path) && isset($routes[$path]) ? $routes[$path] : null;
    if ($path === '/render-page.php') {
        $requested = $_GET['page'] ?? null;
        $pages = ['home' => 'home', 'index' => 'home', 'about' => 'about', 'services' => 'services', 'media' => 'media', 'contact' => 'contact'];
        $page = is_string($requested) && isset($pages[$requested]) ? $pages[$requested] : null;
    }
    if ($page === null) { stringsError(404, 'Page not found.'); return; }
    $file = $page === 'home' ? 'index.html' : $page . '.html';
    $html = @file_get_contents(__DIR__ . '/' . $file);
    if ($html === false) { stringsError(503, 'Page temporarily unavailable.'); return; }
    header('Content-Type: text/html; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    if ($preview) {
        header('Cache-Control: private, no-store, max-age=0');
    } else {
        header('Cache-Control: no-cache, max-age=0, must-revalidate');
    }
    if ($method !== 'HEAD') echo stringsVersionAssets(stringsMetadata($html, $page, $preview));
}

if (!defined('SHANNON_STRINGS_SEO_LIBRARY')) stringsMain();
