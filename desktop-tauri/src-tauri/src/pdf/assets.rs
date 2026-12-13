use std::collections::{HashMap, VecDeque};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;

use tokio::sync::Semaphore;
use tokio::task::JoinSet;

const MAX_CACHE_ENTRIES: usize = 96;
const MAX_CACHE_BYTES: usize = 64 * 1024 * 1024;
const MAX_SINGLE_ASSET_BYTES: usize = 16 * 1024 * 1024;
const MAX_CONCURRENT_FETCHES: usize = 6;

struct BoundedCache {
    map: HashMap<String, Vec<u8>>,
    order: VecDeque<String>,
    total_bytes: usize,
}

impl BoundedCache {
    fn new() -> Self {
        Self {
            map: HashMap::new(),
            order: VecDeque::new(),
            total_bytes: 0,
        }
    }

    fn get(&mut self, key: &str) -> Option<Vec<u8>> {
        let data = self.map.get(key).cloned()?;
        self.order.retain(|k| k != key);
        self.order.push_back(key.to_string());
        Some(data)
    }

    fn insert(&mut self, key: String, data: Vec<u8>) {
        let len = data.len();
        if len == 0 || len > MAX_SINGLE_ASSET_BYTES {
            return;
        }
        if let Some(old) = self.map.remove(&key) {
            self.total_bytes = self.total_bytes.saturating_sub(old.len());
            self.order.retain(|k| k != &key);
        }
        while (self.map.len() >= MAX_CACHE_ENTRIES || self.total_bytes + len > MAX_CACHE_BYTES)
            && !self.order.is_empty()
        {
            if let Some(evict_key) = self.order.pop_front() {
                if let Some(removed) = self.map.remove(&evict_key) {
                    self.total_bytes = self.total_bytes.saturating_sub(removed.len());
                }
            }
        }
        if self.total_bytes + len <= MAX_CACHE_BYTES {
            self.total_bytes += len;
            self.order.push_back(key.clone());
            self.map.insert(key, data);
        }
    }
}

static ASSET_CACHE: OnceLock<Mutex<BoundedCache>> = OnceLock::new();
static HTTP_CLIENT: OnceLock<Option<reqwest::Client>> = OnceLock::new();

fn cache() -> &'static Mutex<BoundedCache> {
    ASSET_CACHE.get_or_init(|| Mutex::new(BoundedCache::new()))
}

fn http_client() -> Option<&'static reqwest::Client> {
    HTTP_CLIENT
        .get_or_init(|| {
            reqwest::Client::builder()
                .timeout(Duration::from_secs(8))
                .redirect(reqwest::redirect::Policy::limited(5))
                .pool_max_idle_per_host(4)
                .build()
                .ok()
        })
        .as_ref()
}

pub struct AssetFetchResult {
    pub loaded: HashMap<String, Vec<u8>>,
    /// URLs that were requested as cache references (`cached:<url>`) but had been evicted.
    pub cache_misses: Vec<String>,
}

/// Resolves image assets from:
/// - `data:` URIs (decoded and optionally cached under `cache_keys`),
/// - `cached:<url>` references (read directly from the bounded in-memory cache without IPC payload),
/// - external `http(s)://` URLs (fetched concurrently via a shared connection pool).
pub async fn prefetch_assets(
    urls: &HashMap<String, String>,
    cache_keys: &HashMap<String, String>,
) -> AssetFetchResult {
    let mut loaded = HashMap::new();
    let mut cache_misses = Vec::new();
    if urls.is_empty() {
        return AssetFetchResult {
            loaded,
            cache_misses,
        };
    }

    let mut to_fetch: HashMap<String, Vec<String>> = HashMap::new();
    for (orig_ref, value) in urls {
        if let Some(cache_url) = value.strip_prefix("cached:") {
            let hit = cache().lock().ok().and_then(|mut g| g.get(cache_url));
            if let Some(bytes) = hit {
                loaded.insert(orig_ref.clone(), bytes);
            } else {
                cache_misses.push(cache_url.to_string());
            }
            continue;
        }
        if let Some(bytes) = decode_data_uri(value) {
            if !bytes.is_empty() && bytes.len() <= MAX_SINGLE_ASSET_BYTES {
                if let Some(cache_url) = cache_keys.get(orig_ref) {
                    if let Ok(mut guard) = cache().lock() {
                        guard.insert(cache_url.clone(), bytes.clone());
                    }
                }
                loaded.insert(orig_ref.clone(), bytes);
            }
            continue;
        }
        if let Ok(mut guard) = cache().lock() {
            if let Some(bytes) = guard.get(value) {
                loaded.insert(orig_ref.clone(), bytes);
                continue;
            }
        }
        if value.starts_with("http://") || value.starts_with("https://") {
            to_fetch
                .entry(value.clone())
                .or_default()
                .push(orig_ref.clone());
        }
    }

    if to_fetch.is_empty() {
        return AssetFetchResult {
            loaded,
            cache_misses,
        };
    }

    let Some(client) = http_client() else {
        return AssetFetchResult {
            loaded,
            cache_misses,
        };
    };

    let sem = Arc::new(Semaphore::new(MAX_CONCURRENT_FETCHES));
    let mut set = JoinSet::new();
    for (url, refs) in to_fetch {
        let client = client.clone();
        let sem = Arc::clone(&sem);
        set.spawn(async move {
            let _permit = sem.acquire_owned().await.ok()?;
            let mut resp = client.get(&url).send().await.ok()?;
            if !resp.status().is_success() {
                return None;
            }
            if let Some(len) = resp.content_length() {
                if len as usize > MAX_SINGLE_ASSET_BYTES {
                    return None;
                }
            }
            let cap = resp
                .content_length()
                .map(|n| (n as usize).min(MAX_SINGLE_ASSET_BYTES))
                .unwrap_or(0);
            let mut data = Vec::with_capacity(cap);
            while let Some(chunk) = resp.chunk().await.ok()? {
                if data.len().saturating_add(chunk.len()) > MAX_SINGLE_ASSET_BYTES {
                    return None;
                }
                data.extend_from_slice(&chunk);
            }
            if data.is_empty() {
                return None;
            }
            Some((refs, url, data))
        });
    }

    while let Some(res) = set.join_next().await {
        if let Ok(Some((refs, url, data))) = res {
            if let Ok(mut guard) = cache().lock() {
                guard.insert(url, data.clone());
            }
            for orig_ref in refs {
                loaded.insert(orig_ref, data.clone());
            }
        }
    }

    AssetFetchResult {
        loaded,
        cache_misses,
    }
}

pub fn detect_image_ext(bytes: &[u8]) -> Option<&'static str> {
    if bytes.len() >= 8 && bytes.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]) {
        return Some("png");
    }
    if bytes.len() >= 3 && bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        return Some("jpg");
    }
    if bytes.len() >= 6 && (bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a")) {
        return Some("gif");
    }
    if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        return Some("webp");
    }
    let head_len = bytes.len().min(512);
    if let Ok(head) = std::str::from_utf8(&bytes[..head_len]) {
        let trimmed = head.trim_start_matches('\u{feff}').trim_start();
        if trimmed.starts_with("<svg") || (trimmed.starts_with("<?xml") && head.contains("<svg")) {
            return Some("svg");
        }
    }
    None
}

fn decode_data_uri(uri: &str) -> Option<Vec<u8>> {
    let rest = uri.strip_prefix("data:")?;
    let (meta, payload) = rest.split_once(',')?;
    if !meta.split(';').any(|p| p.eq_ignore_ascii_case("base64")) {
        return None;
    }
    decode_base64(payload)
}

fn decode_base64(input: &str) -> Option<Vec<u8>> {
    let mut out = Vec::with_capacity(input.len() * 3 / 4);
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;
    for b in input.bytes() {
        let val = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            b'=' | b'\r' | b'\n' | b' ' | b'\t' => continue,
            _ => return None,
        };
        buf = (buf << 6) | (val as u32);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((buf >> bits) as u8);
            buf &= (1 << bits) - 1;
        }
    }
    Some(out)
}
