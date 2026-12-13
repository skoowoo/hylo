pub mod assets;
pub mod cards;
pub mod fonts;
pub mod markdown;
pub mod mindmap;
pub mod pdf;
pub mod world;

use std::collections::{HashMap, HashSet};
use std::hash::{DefaultHasher, Hash, Hasher};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};

use serde::{Deserialize, Serialize};
use tokio::sync::Semaphore;
use typst_layout::PagedDocument;

use self::assets::{detect_image_ext, prefetch_assets};
use self::world::HyloWorld;

static COMPILE_GATE: OnceLock<Semaphore> = OnceLock::new();
static LAST_COMPILED: OnceLock<Mutex<Option<(u64, Arc<PagedDocument>)>>> = OnceLock::new();

pub(crate) fn compile_gate() -> &'static Semaphore {
    COMPILE_GATE.get_or_init(|| Semaphore::new(1))
}

fn last_compiled() -> &'static Mutex<Option<(u64, Arc<PagedDocument>)>> {
    LAST_COMPILED.get_or_init(|| Mutex::new(None))
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmbedMeta {
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub site_name: String,
    #[serde(default)]
    pub final_url: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewResponse {
    pub pages: Vec<String>,
    pub page_count: usize,
    pub warnings: Vec<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub cache_misses: Vec<String>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub superseded: bool,
}

pub struct PreparedDoc {
    pub(crate) source: String,
    pub(crate) binary_files: HashMap<String, Vec<u8>>,
    pub(crate) cache_misses: Vec<String>,
}

impl PreparedDoc {
    pub fn cache_misses(&self) -> &[String] {
        &self.cache_misses
    }

    pub(crate) fn fingerprint(&self) -> u64 {
        let mut h = DefaultHasher::new();
        self.source.hash(&mut h);
        let mut keys: Vec<&String> = self.binary_files.keys().collect();
        keys.sort_unstable();
        for k in keys {
            k.hash(&mut h);
            if let Some(bytes) = self.binary_files.get(k) {
                bytes.len().hash(&mut h);
                bytes.hash(&mut h);
            }
        }
        h.finish()
    }
}

pub(crate) struct ResolvedAssets {
    pub url_to_key: HashMap<String, String>,
    pub loaded_assets: HashSet<String>,
    pub binary_files: HashMap<String, Vec<u8>>,
    pub cache_misses: Vec<String>,
}

pub(crate) async fn resolve_assets(
    assets: &HashMap<String, String>,
    asset_keys: &HashMap<String, String>,
) -> ResolvedAssets {
    let fetched = prefetch_assets(assets, asset_keys).await;
    let mut url_to_key = HashMap::new();
    let mut loaded_assets = HashSet::new();
    let mut binary_files = HashMap::new();

    // Sort by original ref so virtual asset paths and document fingerprints are deterministic.
    let mut entries: Vec<(String, Vec<u8>)> = fetched.loaded.into_iter().collect();
    entries.sort_by(|a, b| a.0.cmp(&b.0));

    for (idx, (orig_ref, data)) in entries.into_iter().enumerate() {
        let Some(ext) = detect_image_ext(&data) else {
            continue;
        };
        // Keep virtual paths small and reusable so Typst's u16 FileId interner never saturates.
        let key = format!("img-{idx}.{ext}");
        url_to_key.insert(orig_ref, key.clone());
        loaded_assets.insert(key.clone());
        binary_files.insert(format!("assets/{key}"), data);
    }

    ResolvedAssets {
        url_to_key,
        loaded_assets,
        binary_files,
        cache_misses: fetched.cache_misses,
    }
}

pub(crate) fn compile_doc(prep: PreparedDoc) -> Result<(PagedDocument, Vec<String>), String> {
    let world = HyloWorld::new(prep.source, prep.binary_files);
    let warned = typst::compile::<PagedDocument>(&world);
    // Evict stale global comemo entries so long-running desktop sessions keep bounded memory.
    typst::comemo::evict(10);
    let warnings = warned
        .warnings
        .into_iter()
        .map(|w| w.message.to_string())
        .collect();
    let doc = warned.output.map_err(|errs| {
        errs.into_iter()
            .map(|e| e.message.to_string())
            .collect::<Vec<_>>()
            .join("; ")
    })?;
    Ok((doc, warnings))
}

pub(crate) fn compile_or_reuse_doc(
    prep: PreparedDoc,
) -> Result<(Arc<PagedDocument>, Vec<String>), String> {
    let fp = prep.fingerprint();
    if let Ok(guard) = last_compiled().lock() {
        if let Some((cached_fp, doc)) = guard.as_ref() {
            if *cached_fp == fp {
                return Ok((Arc::clone(doc), Vec::new()));
            }
        }
    }
    let (doc, warnings) = compile_doc(prep)?;
    let arc = Arc::new(doc);
    if let Ok(mut guard) = last_compiled().lock() {
        *guard = Some((fp, Arc::clone(&arc)));
    }
    Ok((arc, warnings))
}

pub(crate) async fn render_svg_preview_with_gate(
    prep: PreparedDoc,
    latest: Option<&AtomicU64>,
    gen: u64,
) -> Result<PreviewResponse, String> {
    let superseded = || {
        Ok(PreviewResponse {
            pages: Vec::new(),
            page_count: 0,
            warnings: Vec::new(),
            cache_misses: Vec::new(),
            superseded: true,
        })
    };
    if latest.is_some_and(|l| l.load(Ordering::SeqCst) != gen) {
        return superseded();
    }
    let _permit = compile_gate()
        .acquire()
        .await
        .map_err(|e| format!("compile gate closed: {e}"))?;
    if latest.is_some_and(|l| l.load(Ordering::SeqCst) != gen) {
        return superseded();
    }
    let cache_misses = prep.cache_misses.clone();
    tokio::task::spawn_blocking(move || {
        let (doc, warnings) = compile_or_reuse_doc(prep)?;
        let svg_opts = typst_svg::SvgOptions::default();
        let pages: Vec<String> = doc
            .pages()
            .iter()
            .map(|p| typst_svg::svg(p, &svg_opts))
            .collect();
        let page_count = pages.len();
        Ok(PreviewResponse {
            pages,
            page_count,
            warnings,
            cache_misses,
            superseded: false,
        })
    })
    .await
    .map_err(|e| format!("preview task failed: {e}"))?
}
