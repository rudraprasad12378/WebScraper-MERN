const dns = require("dns").promises;
const net = require("net");
const axios = require("axios");
const cheerio = require("cheerio");

const REQUEST_TIMEOUT_MS = 10000;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const MAX_ITEMS_PER_LIST = 200;

const createScraperError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const isPrivateIPv4 = (ip) => {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
        return true;
    }

    const [a, b, c] = parts;

    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
    if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24
    if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24
    if (a >= 224) return true; // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved

    return false;
};

const isPrivateIPv6 = (ip) => {
    const normalized = ip.split("%")[0].toLowerCase();

    if (normalized === "::" || normalized === "::1") {
        return true;
    }

    if (normalized.startsWith("::ffff:")) {
        const mapped = normalized.slice(7);
        if (net.isIPv4(mapped)) {
            return isPrivateIPv4(mapped);
        }
        const hexParts = mapped.split(":");
        if (hexParts.length === 2) {
            const hi = parseInt(hexParts[0], 16);
            const lo = parseInt(hexParts[1], 16);
            if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
                const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
                return isPrivateIPv4(ipv4);
            }
        }
        return true;
    }

    const firstHextet = normalized.split(":")[0];
    const firstVal = parseInt(firstHextet || "0", 16);

    if ((firstVal & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((firstVal & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((firstVal & 0xff00) === 0xff00) return true; // ff00::/8 multicast

    return false;
};

const isPrivateIP = (ip) => {
    const version = net.isIP(ip);
    if (version === 4) return isPrivateIPv4(ip);
    if (version === 6) return isPrivateIPv6(ip);
    return true;
};

const validateSafeUrl = async (rawUrl) => {
    if (!rawUrl || typeof rawUrl !== "string" || !rawUrl.trim()) {
        throw createScraperError("URL is required", 400);
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(rawUrl.trim());
    } catch {
        throw createScraperError("Invalid URL format", 400);
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        throw createScraperError("Only HTTP and HTTPS URLs are allowed", 400);
    }

    const hostname = parsedUrl.hostname.replace(/^\[|\]$/g, "").toLowerCase();

    if (
        !hostname ||
        hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname.endsWith(".local") ||
        hostname.endsWith(".internal") ||
        hostname.endsWith(".localdomain")
    ) {
        throw createScraperError("Access to localhost or internal network destinations is not allowed", 400);
    }

    if (net.isIP(hostname)) {
        if (isPrivateIP(hostname)) {
            throw createScraperError("Access to private or internal IP addresses is not allowed", 400);
        }
        return parsedUrl.href;
    }

    if (!hostname.includes(".")) {
        throw createScraperError("Access to internal hostnames is not allowed", 400);
    }

    let resolvedAddresses;
    try {
        resolvedAddresses = await dns.lookup(hostname, { all: true });
    } catch {
        throw createScraperError("Unable to resolve website hostname", 502);
    }

    if (!resolvedAddresses || resolvedAddresses.length === 0) {
        throw createScraperError("Unable to resolve website hostname", 502);
    }

    for (const entry of resolvedAddresses) {
        if (isPrivateIP(entry.address)) {
            throw createScraperError("Access to private or internal IP addresses is not allowed", 400);
        }
    }

    return parsedUrl.href;
};

const fetchHtmlSafely = async (initialUrl) => {
    let currentUrl = await validateSafeUrl(initialUrl);

    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
        let response;
        try {
            response = await axios.get(currentUrl, {
                timeout: REQUEST_TIMEOUT_MS,
                maxContentLength: MAX_RESPONSE_BYTES,
                maxBodyLength: MAX_RESPONSE_BYTES,
                maxRedirects: 0,
                responseType: "text",
                validateStatus: (status) => status >= 200 && status < 400,
                headers: {
                    "User-Agent": "Mozilla/5.0 (compatible; WebScraperBot/1.0)",
                    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
                }
            });
        } catch (error) {
            if (error.statusCode) {
                throw error;
            }
            if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
                throw createScraperError("Request timed out while accessing the website", 504);
            }
            if (error.code === "ERR_FR_MAX_BODY_LENGTH_EXCEEDED" || error.message?.includes("maxContentLength")) {
                throw createScraperError("Website response exceeds the 5MB size limit", 413);
            }
            if (error.response) {
                throw createScraperError(`Target website returned HTTP ${error.response.status}`, 502);
            }
            throw createScraperError("Failed to access the target website", 502);
        }

        if (response.status >= 300 && response.status < 400) {
            const location = response.headers.location;
            if (!location) {
                throw createScraperError("Target website returned an invalid redirect", 502);
            }
            if (redirectCount === MAX_REDIRECTS) {
                throw createScraperError("Too many redirects while accessing the website", 502);
            }
            const nextUrl = new URL(location, currentUrl).href;
            currentUrl = await validateSafeUrl(nextUrl);
            continue;
        }

        const contentType = String(response.headers["content-type"] || "").toLowerCase();
        if (
            contentType &&
            !contentType.includes("text/html") &&
            !contentType.includes("application/xhtml+xml") &&
            !contentType.includes("text/plain")
        ) {
            throw createScraperError("Target URL did not return an HTML page", 400);
        }

        if (typeof response.data !== "string") {
            throw createScraperError("Target URL did not return readable HTML content", 400);
        }

        return { html: response.data, finalUrl: currentUrl };
    }

    throw createScraperError("Too many redirects while accessing the website", 502);
};

const extractHeadings = ($, tagName) => {
    const items = [];
    $(tagName).each((_, el) => {
        const text = $(el).text().replace(/\s+/g, " ").trim();
        if (text) {
            items.push(text);
        }
    });
    return items.slice(0, MAX_ITEMS_PER_LIST);
};

const resolveHttpUrl = (rawValue, baseUrl) => {
    if (!rawValue || typeof rawValue !== "string") return null;
    try {
        const resolved = new URL(rawValue.trim(), baseUrl);
        if (resolved.protocol === "http:" || resolved.protocol === "https:") {
            return resolved.href;
        }
        return null;
    } catch {
        return null;
    }
};

const scrapeWebsite = async (url) => {
    const { html, finalUrl } = await fetchHtmlSafely(url);
    const $ = cheerio.load(html);

    const title =
        $("title").first().text().replace(/\s+/g, " ").trim() ||
        $('meta[property="og:title"]').attr("content")?.trim() ||
        "";

    const description =
        $('meta[name="description"]').attr("content")?.trim() ||
        $('meta[property="og:description"]').attr("content")?.trim() ||
        "";

    const headings = {
        h1: extractHeadings($, "h1"),
        h2: extractHeadings($, "h2"),
        h3: extractHeadings($, "h3")
    };

    const seenLinks = new Set();
    const links = [];
    $("a[href]").each((_, el) => {
        if (links.length >= MAX_ITEMS_PER_LIST) return false;
        const href = resolveHttpUrl($(el).attr("href"), finalUrl);
        if (href && !seenLinks.has(href)) {
            seenLinks.add(href);
            const text = $(el).text().replace(/\s+/g, " ").trim();
            links.push({ text, href });
        }
    });

    const seenImages = new Set();
    const images = [];
    $("img[src]").each((_, el) => {
        if (images.length >= MAX_ITEMS_PER_LIST) return false;
        const src = resolveHttpUrl($(el).attr("src"), finalUrl);
        if (src && !seenImages.has(src)) {
            seenImages.add(src);
            const alt = ($(el).attr("alt") || "").replace(/\s+/g, " ").trim();
            images.push({ src, alt });
        }
    });

    return {
        url: finalUrl,
        title,
        description,
        headings,
        links,
        images
    };
};

module.exports = {
    scrapeWebsite,
    validateSafeUrl
};
