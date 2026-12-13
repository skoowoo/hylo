mod templates;

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};

use self::templates::{build_cards_preamble, hero_height_pt};
use crate::share::markdown::{escape_string, extract_frontmatter, markdown_to_typst, ConvertContext};
use crate::share::{
    compile_gate, compile_or_reuse_doc, render_svg_preview_with_gate, resolve_assets, EmbedMeta,
    PreparedDoc, PreviewResponse, ResolvedAssets,
};

const HYLO_LOGO_PNG: &[u8] = include_bytes!("../../../../ui/logo.png");
const CARD_EXPORT_SCALE: f64 = 3.0;

pub type CardsPreviewResponse = PreviewResponse;
pub type PreparedCards = PreparedDoc;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CardsOptions {
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default = "default_ratio")]
    pub ratio: String,
    #[serde(default)]
    pub accent: Option<String>,
}

impl Default for CardsOptions {
    fn default() -> Self {
        Self {
            theme: default_theme(),
            ratio: default_ratio(),
            accent: None,
        }
    }
}

fn default_theme() -> String {
    "light".into()
}
fn default_ratio() -> String {
    "3:4".into()
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CardsRequest {
    pub markdown: String,
    #[serde(default)]
    pub options: CardsOptions,
    #[serde(default)]
    pub assets: HashMap<String, String>,
    #[serde(default)]
    pub asset_keys: HashMap<String, String>,
    #[serde(default)]
    pub embeds: HashMap<String, EmbedMeta>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CardsExportResponse {
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub paths: Vec<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub cache_misses: Vec<String>,
}

#[derive(Debug, Clone)]
struct MediaItem {
    asset_key: String,
    alt: String,
}

#[derive(Debug, Clone)]
enum SectionChunk {
    Media(Vec<MediaItem>),
    Markdown(String),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum MediaMode {
    Hero,
    Gallery,
    Inline,
    Grid,
    GalleryGrid,
}

pub async fn prepare_cards(req: CardsRequest) -> PreparedCards {
    let mut resolved = resolve_assets(&req.assets, &req.asset_keys).await;
    resolved
        .binary_files
        .insert("brand/logo.png".into(), HYLO_LOGO_PNG.to_vec());

    let (_, body_md) = extract_frontmatter(&req.markdown);
    let sections = split_card_sections(body_md);
    let preamble = build_cards_preamble(&req.options);

    let clamped_embeds = clamp_embeds_for_cards(&req.embeds);
    let mut mindmap_idx = 0usize;
    let mut body = String::new();
    if sections.is_empty() {
        body.push_str("#hylo-card-empty(\"写下要分享的内容…\")\n");
    } else {
        let template_key = if req.options.theme == "dark" {
            "technical"
        } else {
            "clean"
        };
        for (idx, sec) in sections.iter().enumerate() {
            if idx > 0 {
                body.push_str("\n#pagebreak(weak: true)\n\n");
            }
            let rendered = render_section(
                sec,
                &req.options.ratio,
                template_key,
                &mut resolved,
                &clamped_embeds,
                &mut mindmap_idx,
            );
            body.push_str(&rendered);
        }
    }

    PreparedDoc {
        source: format!("{preamble}\n{body}"),
        binary_files: resolved.binary_files,
        cache_misses: resolved.cache_misses,
    }
}

fn clamp_text(s: &str, max_units: usize) -> String {
    let compact: String = s.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut used = 0usize;
    let mut out = String::new();
    for ch in compact.chars() {
        let w = if ch.is_ascii() { 1 } else { 2 };
        if used + w > max_units {
            return format!("{}…", out.trim_end());
        }
        out.push(ch);
        used += w;
    }
    out
}

fn clamp_embeds_for_cards(embeds: &HashMap<String, EmbedMeta>) -> HashMap<String, EmbedMeta> {
    embeds
        .iter()
        .map(|(k, v)| {
            (
                k.clone(),
                EmbedMeta {
                    title: clamp_text(&v.title, 54),
                    description: clamp_text(&v.description, 76),
                    site_name: v.site_name.clone(),
                    final_url: v.final_url.clone(),
                },
            )
        })
        .collect()
}

fn render_section(
    sec: &str,
    ratio: &str,
    template_key: &str,
    resolved: &mut ResolvedAssets,
    embeds: &HashMap<String, EmbedMeta>,
    mindmap_idx: &mut usize,
) -> String {
    let layout = infer_section_layout(sec);
    if layout == SectionLayout::Cover || layout == SectionLayout::Quote {
        let input_md = if layout == SectionLayout::Quote {
            strip_blockquote_prefix(sec)
        } else {
            sec.to_string()
        };
        let converted = convert_md_chunk(&input_md, template_key, resolved, embeds, mindmap_idx);
        return match layout {
            SectionLayout::Cover => format!("#hylo-card-cover[\n{}\n]\n", converted.trim()),
            SectionLayout::Quote => format!("#hylo-card-quote[\n{}\n]\n", converted.trim()),
            SectionLayout::Auto => converted,
        };
    }

    let chunks = parse_section_chunks(sec);
    let has_media = chunks.iter().any(|c| matches!(c, SectionChunk::Media(_)));
    if !has_media {
        let md = wrap_bare_url_lines(sec);
        return convert_md_chunk(&md, template_key, resolved, embeds, mindmap_idx);
    }

    // Resolve each media chunk against actually loaded assets so missing images don't leave empty cells.
    let mut resolved_chunks: Vec<(Option<Vec<(String, String)>>, Option<String>)> = Vec::new();
    for chunk in chunks {
        match chunk {
            SectionChunk::Media(items) => {
                let loaded: Vec<(String, String)> = items
                    .into_iter()
                    .filter_map(|it| {
                        let key = resolved.url_to_key.get(&it.asset_key)?;
                        if resolved.loaded_assets.contains(key) {
                            Some((format!("/assets/{key}"), it.alt))
                        } else {
                            None
                        }
                    })
                    .take(4)
                    .collect();
                if !loaded.is_empty() {
                    resolved_chunks.push((Some(loaded), None));
                }
            }
            SectionChunk::Markdown(md) => {
                if !md.trim().is_empty() {
                    resolved_chunks.push((None, Some(md)));
                }
            }
        }
    }

    if resolved_chunks.is_empty() {
        return String::new();
    }

    let modes: Vec<Option<MediaMode>> = resolved_chunks
        .iter()
        .enumerate()
        .map(|(i, (media, _))| {
            media
                .as_ref()
                .map(|items| pick_media_mode(&resolved_chunks, i, items.len(), ratio))
        })
        .collect();

    let is_gallery_slide = modes
        .iter()
        .any(|m| matches!(m, Some(MediaMode::Gallery | MediaMode::GalleryGrid)));

    if is_gallery_slide {
        let mut row_specs = Vec::new();
        let mut cells = Vec::new();
        for (idx, (media, md)) in resolved_chunks.iter().enumerate() {
            if let Some(items) = media {
                row_specs.push("1fr");
                let mode = modes[idx].unwrap_or(MediaMode::Gallery);
                cells.push(format!("[{}]", emit_media_typst(items, mode, ratio)));
            } else if let Some(md_text) = md {
                row_specs.push("auto");
                let wrapped = wrap_bare_url_lines(md_text);
                let typst_md =
                    convert_md_chunk(&wrapped, template_key, resolved, embeds, mindmap_idx);
                cells.push(format!("[{}]", typst_md.trim()));
            }
        }
        return format!(
            "#block(width: 100%, height: 100%, grid(\n  columns: (1fr,),\n  rows: ({}),\n  row-gutter: 10pt,\n  {},\n))\n",
            row_specs.join(", "),
            cells.join(",\n  "),
        );
    }

    let mut out = String::new();
    for (idx, (media, md)) in resolved_chunks.iter().enumerate() {
        if let Some(items) = media {
            let mode = modes[idx].unwrap_or(MediaMode::Inline);
            out.push_str(&emit_media_typst(items, mode, ratio));
            out.push('\n');
        } else if let Some(md_text) = md {
            let wrapped = wrap_bare_url_lines(md_text);
            out.push_str(&convert_md_chunk(
                &wrapped,
                template_key,
                resolved,
                embeds,
                mindmap_idx,
            ));
        }
    }
    out
}

fn convert_md_chunk(
    md: &str,
    template_key: &str,
    resolved: &mut ResolvedAssets,
    embeds: &HashMap<String, EmbedMeta>,
    mindmap_idx: &mut usize,
) -> String {
    let ctx = ConvertContext {
        loaded_assets: &resolved.loaded_assets,
        asset_url_to_key: &resolved.url_to_key,
        embeds,
        fallback_title: "",
        cover_enabled: false,
        template: template_key,
        rule_as_pagebreak: true,
        mindmap_start_idx: *mindmap_idx,
    };
    let converted = markdown_to_typst(md, &ctx);
    *mindmap_idx += converted.generated_svgs.len();
    resolved.binary_files.extend(converted.generated_svgs);
    converted.body
}

fn pick_media_mode(
    chunks: &[(Option<Vec<(String, String)>>, Option<String>)],
    idx: usize,
    count: usize,
    ratio: &str,
) -> MediaMode {
    let other_mds: Vec<&str> = chunks
        .iter()
        .enumerate()
        .filter(|(i, _)| *i != idx)
        .filter_map(|(_, (_, md))| md.as_deref())
        .collect();
    let other_media_count = chunks
        .iter()
        .enumerate()
        .filter(|(i, (m, _))| *i != idx && m.is_some())
        .count();

    let has_embed = other_mds.iter().any(|md| {
        md.lines().any(|l| {
            let t = l.trim();
            t.starts_with("```embed") || is_bare_url_line(t)
        })
    });
    let has_list = other_mds.iter().any(|md| {
        md.lines().any(|l| {
            let t = l.trim_start();
            t.starts_with("- ") || t.starts_with("* ") || t.starts_with("+ ")
        })
    });
    let text_len: usize = other_mds.iter().map(|md| md.trim().chars().count()).sum();
    let is_gallery = ratio != "auto"
        && other_media_count == 0
        && !has_embed
        && !has_list
        && other_mds.len() <= 1
        && text_len <= 60;

    if count > 1 {
        if is_gallery {
            MediaMode::GalleryGrid
        } else {
            MediaMode::Grid
        }
    } else if is_gallery {
        MediaMode::Gallery
    } else if idx == 0 && (!other_mds.is_empty() || other_media_count > 0) {
        MediaMode::Hero
    } else {
        MediaMode::Inline
    }
}

fn emit_media_typst(items: &[(String, String)], mode: MediaMode, ratio: &str) -> String {
    match mode {
        MediaMode::Hero => {
            let (path, alt) = &items[0];
            let h = hero_height_pt(ratio);
            if let Some(cap) = non_empty_caption(alt) {
                format!(
                    "#hylo-media-hero(\"{}\", {h}, caption: \"{}\")",
                    escape_string(path),
                    escape_string(cap)
                )
            } else {
                format!("#hylo-media-hero(\"{}\", {h})", escape_string(path))
            }
        }
        MediaMode::Gallery => {
            let (path, alt) = &items[0];
            if let Some(cap) = non_empty_caption(alt) {
                format!(
                    "#hylo-media-gallery(\"{}\", caption: \"{}\")",
                    escape_string(path),
                    escape_string(cap)
                )
            } else {
                format!("#hylo-media-gallery(\"{}\")", escape_string(path))
            }
        }
        MediaMode::Inline => {
            let (path, alt) = &items[0];
            if let Some(cap) = non_empty_caption(alt) {
                format!(
                    "#hylo-media-inline(\"{}\", caption: \"{}\")",
                    escape_string(path),
                    escape_string(cap)
                )
            } else {
                format!("#hylo-media-inline(\"{}\")", escape_string(path))
            }
        }
        MediaMode::Grid | MediaMode::GalleryGrid => {
            let paths: Vec<String> = items
                .iter()
                .map(|(p, _)| format!("\"{}\"", escape_string(p)))
                .collect();
            let gallery = if mode == MediaMode::GalleryGrid {
                "true"
            } else {
                "false"
            };
            format!("#hylo-media-grid(({},), gallery: {gallery})", paths.join(", "))
        }
    }
}

fn non_empty_caption(alt: &str) -> Option<&str> {
    let t = alt.trim();
    if t.is_empty() {
        return None;
    }
    let lower = t.to_ascii_lowercase();
    if matches!(
        lower.as_str(),
        "image" | "img" | "pic" | "picture" | "photo" | "diagram" | "figure" | "cover"
            | "图片" | "插图" | "配图" | "封面"
    ) || lower.ends_with(".png")
        || lower.ends_with(".jpg")
        || lower.ends_with(".jpeg")
        || lower.ends_with(".gif")
        || lower.ends_with(".webp")
        || lower.ends_with(".svg")
    {
        return None;
    }
    Some(t)
}

fn parse_section_chunks(sec: &str) -> Vec<SectionChunk> {
    let mut chunks = Vec::new();
    let mut md_lines: Vec<&str> = Vec::new();
    let mut media_items: Vec<MediaItem> = Vec::new();
    let mut in_fence = false;
    let mut fence_ch = b'`';
    let mut fence_len = 0usize;

    let flush_md = |chunks: &mut Vec<SectionChunk>, lines: &mut Vec<&str>| {
        let joined = lines.join("\n");
        if !joined.trim().is_empty() {
            chunks.push(SectionChunk::Markdown(joined));
        }
        lines.clear();
    };
    let flush_media = |chunks: &mut Vec<SectionChunk>, items: &mut Vec<MediaItem>| {
        if !items.is_empty() {
            chunks.push(SectionChunk::Media(std::mem::take(items)));
        }
    };

    for line in sec.lines() {
        let trimmed = line.trim();
        if !in_fence {
            if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
                flush_media(&mut chunks, &mut media_items);
                fence_ch = trimmed.as_bytes()[0];
                fence_len = trimmed.bytes().take_while(|&b| b == fence_ch).count();
                in_fence = true;
                md_lines.push(line);
                continue;
            }
            if let Some(item) = parse_standalone_image_line(trimmed) {
                flush_md(&mut chunks, &mut md_lines);
                media_items.push(item);
                continue;
            }
            if trimmed.is_empty() && !media_items.is_empty() {
                flush_media(&mut chunks, &mut media_items);
                continue;
            }
            flush_media(&mut chunks, &mut media_items);
            md_lines.push(line);
        } else {
            let close_len = trimmed.bytes().take_while(|&b| b == fence_ch).count();
            if close_len >= fence_len && trimmed[close_len..].trim().is_empty() {
                in_fence = false;
            }
            md_lines.push(line);
        }
    }
    flush_media(&mut chunks, &mut media_items);
    flush_md(&mut chunks, &mut md_lines);
    chunks
}

fn parse_standalone_image_line(trimmed: &str) -> Option<MediaItem> {
    if let Some(inner) = trimmed.strip_prefix("![[").and_then(|s| s.strip_suffix("]]")) {
        if inner.contains("]]") {
            return None;
        }
        let (target, alias) = inner
            .split_once('|')
            .map(|(t, a)| (t.trim(), a.trim()))
            .unwrap_or((inner.trim(), ""));
        if !target.is_empty() {
            let alt = if alias.chars().all(|c| c.is_ascii_digit()) {
                ""
            } else {
                alias
            };
            return Some(MediaItem {
                asset_key: format!("wiki:{target}"),
                alt: alt.to_string(),
            });
        }
    }
    if let Some(rest) = trimmed.strip_prefix("![") {
        let close_alt = rest.find("](")?;
        let alt = rest[..close_alt].trim();
        let after = rest[close_alt + 2..].strip_suffix(')')?.trim();
        if after.contains("](") {
            return None;
        }
        let src = after
            .split_whitespace()
            .next()?
            .trim_start_matches('<')
            .trim_end_matches('>');
        if !src.is_empty() && !src.contains(')') {
            return Some(MediaItem {
                asset_key: src.to_string(),
                alt: alt.to_string(),
            });
        }
    }
    None
}

fn is_bare_url_line(trimmed: &str) -> bool {
    (trimmed.starts_with("http://") || trimmed.starts_with("https://"))
        && !trimmed.chars().any(char::is_whitespace)
}

fn wrap_bare_url_lines(md: &str) -> String {
    let mut out = Vec::new();
    let mut pending_urls: Vec<String> = Vec::new();
    let mut in_fence = false;
    let mut fence_ch = b'`';
    let mut fence_len = 0usize;

    let flush_urls = |out: &mut Vec<String>, urls: &mut Vec<String>| {
        if urls.is_empty() {
            return;
        }
        out.push("```embed".to_string());
        out.append(urls);
        out.push("```".to_string());
    };

    for line in md.lines() {
        let trimmed = line.trim();
        if !in_fence {
            if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
                flush_urls(&mut out, &mut pending_urls);
                fence_ch = trimmed.as_bytes()[0];
                fence_len = trimmed.bytes().take_while(|&b| b == fence_ch).count();
                in_fence = true;
                out.push(line.to_string());
                continue;
            }
            if is_bare_url_line(trimmed) {
                pending_urls.push(trimmed.to_string());
                continue;
            }
            flush_urls(&mut out, &mut pending_urls);
            out.push(line.to_string());
        } else {
            let close_len = trimmed.bytes().take_while(|&b| b == fence_ch).count();
            if close_len >= fence_len && trimmed[close_len..].trim().is_empty() {
                in_fence = false;
            }
            out.push(line.to_string());
        }
    }
    flush_urls(&mut out, &mut pending_urls);
    out.join("\n")
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum SectionLayout {
    Cover,
    Quote,
    Auto,
}

fn split_card_sections(body: &str) -> Vec<String> {
    let mut sections = Vec::new();
    let mut cur = Vec::new();
    let mut in_fence = false;
    let mut fence_ch = b'`';
    let mut fence_len = 0usize;

    for line in body.lines() {
        let trimmed = line.trim();
        if !in_fence {
            if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
                fence_ch = trimmed.as_bytes()[0];
                fence_len = trimmed.bytes().take_while(|&b| b == fence_ch).count();
                in_fence = true;
                cur.push(line);
                continue;
            }
            if is_hard_break(trimmed) {
                let sec = cur.join("\n").trim().to_string();
                if !sec.is_empty() {
                    sections.push(sec);
                }
                cur.clear();
                continue;
            }
            cur.push(line);
        } else {
            let close_len = trimmed.bytes().take_while(|&b| b == fence_ch).count();
            if close_len >= fence_len && trimmed[close_len..].trim().is_empty() {
                in_fence = false;
            }
            cur.push(line);
        }
    }
    let tail = cur.join("\n").trim().to_string();
    if !tail.is_empty() {
        sections.push(tail);
    }
    sections
}

fn is_hard_break(trimmed: &str) -> bool {
    trimmed.len() >= 3 && trimmed.bytes().all(|b| b == b'-')
}

fn infer_section_layout(section: &str) -> SectionLayout {
    let non_empty: Vec<&str> = section
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .collect();
    if non_empty.is_empty() {
        return SectionLayout::Auto;
    }
    if non_empty.iter().all(|l| l.starts_with('>')) {
        return SectionLayout::Quote;
    }
    if non_empty[0].starts_with("# ") && non_empty.len() <= 2 {
        let is_plain_second = non_empty.get(1).is_none_or(|l| {
            !l.starts_with('#')
                && !l.starts_with('-')
                && !l.starts_with('*')
                && !l.starts_with('>')
                && !l.starts_with("```")
                && !l.starts_with("![")
        });
        let total_chars: usize = non_empty.iter().map(|l| l.chars().count()).sum();
        if is_plain_second && total_chars <= 64 {
            return SectionLayout::Cover;
        }
    }
    SectionLayout::Auto
}

fn strip_blockquote_prefix(section: &str) -> String {
    section
        .lines()
        .map(|l| {
            let t = l.trim_start();
            if let Some(rest) = t.strip_prefix("> ") {
                rest
            } else if let Some(rest) = t.strip_prefix('>') {
                rest
            } else {
                l
            }
        })
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
pub async fn render_preview(req: CardsRequest) -> Result<CardsPreviewResponse, String> {
    let prep = prepare_cards(req).await;
    render_svg_preview_with_gate(prep, None, 0).await
}

pub async fn render_preview_coalesced(
    req: CardsRequest,
    latest: &AtomicU64,
) -> Result<CardsPreviewResponse, String> {
    let gen = latest.fetch_add(1, Ordering::SeqCst) + 1;
    let prep = prepare_cards(req).await;
    render_svg_preview_with_gate(prep, Some(latest), gen).await
}

pub async fn compile_prepared_pngs(prep: PreparedCards) -> Result<Vec<Vec<u8>>, String> {
    let _permit = compile_gate()
        .acquire()
        .await
        .map_err(|e| format!("cards compile gate closed: {e}"))?;
    tokio::task::spawn_blocking(move || {
        let (doc, _) = compile_or_reuse_doc(prep)?;
        let pages = doc.pages();
        let render_opts = typst_render::RenderOptions {
            pixel_per_pt: typst::utils::Scalar::new(CARD_EXPORT_SCALE),
            ..Default::default()
        };
        if pages.len() <= 1 {
            let mut out = Vec::with_capacity(pages.len());
            for page in pages {
                let pixmap = typst_render::render(page, &render_opts);
                let png = pixmap
                    .encode_png()
                    .map_err(|e| format!("failed to encode card png: {e}"))?;
                out.push(png);
            }
            return Ok(out);
        }

        // Rasterize and PNG-encode cards in parallel across bounded worker threads.
        let workers = std::thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(4)
            .min(pages.len())
            .min(8);
        let chunk_size = pages.len().div_ceil(workers);
        std::thread::scope(|s| {
            let handles: Vec<_> = pages
                .chunks(chunk_size)
                .map(|chunk| {
                    let opts = render_opts.clone();
                    s.spawn(move || -> Result<Vec<Vec<u8>>, String> {
                        let mut part = Vec::with_capacity(chunk.len());
                        for page in chunk {
                            let pixmap = typst_render::render(page, &opts);
                            let png = pixmap
                                .encode_png()
                                .map_err(|e| format!("failed to encode card png: {e}"))?;
                            part.push(png);
                        }
                        Ok(part)
                    })
                })
                .collect();
            let mut out = Vec::with_capacity(pages.len());
            for h in handles {
                let part = h
                    .join()
                    .map_err(|_| "card render worker panicked".to_string())??;
                out.extend(part);
            }
            Ok(out)
        })
    })
    .await
    .map_err(|e| format!("cards export task failed: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    const TINY_PNG_URI: &str = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

    #[tokio::test]
    async fn renders_cover_quote_and_body_cards_to_svg_and_3x_png() {
        let md = r#"---
tags: [writing]
---

# Hylo 卡片分享

原生 Typst 引擎驱动

---

> 好的工具应该安静地退后，把舞台留给内容本身。

---

## 核心特性

- 同一套排版引擎同时服务 PDF 与 Cards
- 彻底告别 WebKit foreignObject 截断问题
- 自动中英混排与 3x 高清 PNG 导出
"#;
        for (theme, ratio) in [("light", "3:4"), ("dark", "1:1"), ("light", "16:9"), ("dark", "auto")] {
            let req = CardsRequest {
                markdown: md.into(),
                options: CardsOptions {
                    theme: theme.into(),
                    ratio: ratio.into(),
                    accent: Some("#5E6AD2".into()),
                },
                assets: HashMap::new(),
                asset_keys: HashMap::new(),
                embeds: HashMap::new(),
            };
            let preview = render_preview(req.clone())
                .await
                .expect("cards preview should compile");
            assert_eq!(preview.page_count, 3, "expected 3 cards for {theme}/{ratio}");
            assert!(preview.pages[0].contains("<svg"));

            if theme == "light" && ratio == "3:4" {
                let prep = prepare_cards(req).await;
                let pngs = compile_prepared_pngs(prep)
                    .await
                    .expect("cards should export to 3x PNG");
                assert_eq!(pngs.len(), 3);
                for png in pngs {
                    assert!(png.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]));
                    assert!(png.len() > 2048);
                }
            }
        }
    }

    #[tokio::test]
    async fn renders_hero_gallery_and_multi_image_grid_cards() {
        let md = r#"![[a.png]]

# 顶部 Hero 封面图

这是一段跟在 Hero 图后面的较长说明文字，用来确保这张卡片进入 Hero 模式而不是 Gallery 模式，顶部图片应当贴边铺满。

---

![[a.png]]

这是一张单图画廊

---

![[a.png]]
![[b.png]]
![[c.png]]

三图拼贴画廊
"#;
        let mut assets = HashMap::new();
        assets.insert("wiki:a.png".into(), TINY_PNG_URI.into());
        assets.insert("wiki:b.png".into(), TINY_PNG_URI.into());
        assets.insert("wiki:c.png".into(), TINY_PNG_URI.into());

        let req = CardsRequest {
            markdown: md.into(),
            options: CardsOptions {
                theme: "light".into(),
                ratio: "3:4".into(),
                accent: None,
            },
            assets,
            asset_keys: HashMap::new(),
            embeds: HashMap::new(),
        };
        let prep = prepare_cards(req.clone()).await;
        assert!(prep.source.contains("#hylo-media-hero("), "expected hero layout on slide 1");
        assert!(prep.source.contains("#hylo-media-gallery("), "expected gallery layout on slide 2");
        assert!(prep.source.contains("#hylo-media-grid("), "expected 3-image grid layout on slide 3");

        let preview = render_preview(req).await.expect("media cards should compile");
        assert_eq!(preview.page_count, 3, "each media card should fit on 1 page");
    }

    #[tokio::test]
    async fn renders_two_embeds_side_by_side_in_horizontal_row() {
        let md = r#"## 今日头条

```embed
https://example.com/a
https://example.com/b
```

这是一段跟在双列 Embed 后面的正文。
"#;
        let mut assets = HashMap::new();
        assets.insert("embed:https://example.com/a".into(), TINY_PNG_URI.into());
        assets.insert("embed:https://example.com/b".into(), TINY_PNG_URI.into());
        let mut embeds = HashMap::new();
        embeds.insert(
            "https://example.com/a".into(),
            EmbedMeta {
                title: "Warren Buffett, the billionaire sage of investing, dies at age 96".into(),
                description: "An affable tycoon and philanthropist.".into(),
                site_name: "CNBC".into(),
                final_url: "https://example.com/a".into(),
            },
        );
        embeds.insert(
            "https://example.com/b".into(),
            EmbedMeta {
                title: "Michael Caine Dead: Oscar-Winning Actor Was 93.".into(),
                description: "Sir Michael Caine who made 160 films in a career spanning six decades.".into(),
                site_name: "Deadline".into(),
                final_url: "https://example.com/b".into(),
            },
        );
        let req = CardsRequest {
            markdown: md.into(),
            options: CardsOptions {
                theme: "dark".into(),
                ratio: "3:4".into(),
                accent: None,
            },
            assets,
            asset_keys: HashMap::new(),
            embeds,
        };
        let prep = prepare_cards(req.clone()).await;
        assert!(prep.source.contains("#hylo-embed-row("));
        let preview = render_preview(req.clone()).await.expect("embed row should compile");
        assert_eq!(preview.page_count, 1);

        if let Ok(dir) = std::env::var("HYLO_CARDS_DUMP_DIR") {
            let prep = prepare_cards(req).await;
            let pngs = compile_prepared_pngs(prep).await.expect("dump embed row png");
            let _ = std::fs::create_dir_all(&dir);
            let _ = std::fs::write(format!("{dir}/card-embed-row.png"), &pngs[0]);
        }
    }

    #[tokio::test]
    async fn keeps_fingerprints_deterministic_preserves_multi_mindmaps_and_splits_four_embeds() {
        let md = r#"```mindmap
# 卡片一
- 节点 A
```

---

```mindmap
# 卡片二
- 节点 B
```

---

```embed
https://example.com/1
https://example.com/2
https://example.com/3
https://example.com/4
```

![a](a.png) ![b](b.png)
"#;
        let mut assets = HashMap::new();
        assets.insert("a.png".into(), TINY_PNG_URI.into());
        assets.insert("b.png".into(), TINY_PNG_URI.into());
        let req = CardsRequest {
            markdown: md.into(),
            options: CardsOptions::default(),
            assets,
            asset_keys: HashMap::new(),
            embeds: HashMap::new(),
        };

        let prep1 = prepare_cards(req.clone()).await;
        let prep2 = prepare_cards(req.clone()).await;
        assert_eq!(prep1.fingerprint(), prep2.fingerprint(), "fingerprint must be deterministic");
        assert!(prep1.binary_files.contains_key("cards/mindmap-0.svg"));
        assert!(prep1.binary_files.contains_key("cards/mindmap-1.svg"));
        assert_eq!(prep1.source.matches("#hylo-embed-row(").count(), 2, "4 embeds should split into 2+2 rows");
        assert!(parse_standalone_image_line("![a](a.png) ![b](b.png)").is_none());
        assert!(parse_standalone_image_line("![[a.png]] ![[b.png]]").is_none());

        let preview = render_preview(req).await.expect("multi-mindmap + 4 embeds should compile");
        assert!(preview.page_count >= 3);
    }

    #[tokio::test]
    async fn auto_paginates_long_card_in_fixed_ratio_and_keeps_single_card_in_auto() {
        let para = "这是一段用来测试自动分片功能的中文正文内容，它包含多个完整的句子。每一张卡片都应该保持舒适的留白和可读性，不会出现溢出截断的问题。当内容超过单张画布容量时，Typst 会自动把后续内容流式排到下一张卡片。";
        let long_doc = vec![para; 7].join("\n\n");

        let fixed = render_preview(CardsRequest {
            markdown: long_doc.clone(),
            options: CardsOptions {
                theme: "light".into(),
                ratio: "3:4".into(),
                accent: None,
            },
            assets: HashMap::new(),
            asset_keys: HashMap::new(),
            embeds: HashMap::new(),
        })
        .await
        .expect("fixed ratio should compile");
        assert!(fixed.page_count >= 2, "expected multi-card pagination, got {}", fixed.page_count);

        let auto = render_preview(CardsRequest {
            markdown: long_doc,
            options: CardsOptions {
                theme: "light".into(),
                ratio: "auto".into(),
                accent: None,
            },
            assets: HashMap::new(),
            asset_keys: HashMap::new(),
            embeds: HashMap::new(),
        })
        .await
        .expect("auto ratio should compile");
        assert_eq!(auto.page_count, 1, "auto ratio should stay a single tall card");

        if let Ok(dir) = std::env::var("HYLO_CARDS_DUMP_DIR") {
            let sample_md = r#"路透援引知情人士称 DeepSeek 正考虑按约 2500 亿美元估值推进 IPO，最早可能在 2027 年 2 月前提交文件（消息仍属匿名人士说法）。

## 模型与产品

https://www.theverge.com/openai-gpt-6-3-astra

OpenAI 发布 GPT-6.3 Astra，称其可原生理解视频和音频，不再只靠拆成静态画面和文字转写来处理；OpenAI 还表示它在编程、长任务执行等场景更省算力，并在 Codex/Responses API 提供可长时间持续执行任务的模式。

---

第二张卡片用于展示页码 1 / 2。
"#;
            let mut assets = HashMap::new();
            assets.insert(
                "embed:https://www.theverge.com/openai-gpt-6-3-astra".into(),
                TINY_PNG_URI.into(),
            );
            let mut embeds = HashMap::new();
            embeds.insert(
                "https://www.theverge.com/openai-gpt-6-3-astra".into(),
                EmbedMeta {
                    title: "OpenAI says GPT-6.3 Astra now natively understands video and audio".into(),
                    description: "GPT-6.3 Astra's gains span coding, 3D modeling, and engineering as well.".into(),
                    site_name: "The Verge".into(),
                    final_url: "https://www.theverge.com/openai-gpt-6-3-astra".into(),
                },
            );
            let prep = prepare_cards(CardsRequest {
                markdown: sample_md.into(),
                options: CardsOptions::default(),
                assets,
                asset_keys: HashMap::new(),
                embeds,
            })
            .await;
            let pngs = compile_prepared_pngs(prep).await.expect("dump pngs");
            let _ = std::fs::create_dir_all(&dir);
            let _ = std::fs::write(format!("{dir}/card-ref.png"), &pngs[0]);
        }
    }
}
