mod templates;

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};
use typst_pdf::PdfOptions as TypstPdfOptions;

use self::templates::build_preamble;
use crate::share::markdown::{markdown_to_typst, ConvertContext};
use crate::share::{
    compile_gate, compile_or_reuse_doc, render_svg_preview_with_gate, resolve_assets, EmbedMeta,
    PreparedDoc, PreviewResponse,
};

pub type PdfPreviewResponse = PreviewResponse;
pub type PreparedPdf = PreparedDoc;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfOptions {
    #[serde(default = "default_template")]
    pub template: String,
    #[serde(default = "default_true")]
    pub header_footer: bool,
    #[serde(default = "default_true")]
    pub cover: bool,
    #[serde(default)]
    pub toc: bool,
}

impl Default for PdfOptions {
    fn default() -> Self {
        Self {
            template: default_template(),
            header_footer: true,
            cover: true,
            toc: false,
        }
    }
}

fn default_template() -> String {
    "clean".into()
}
fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfRequest {
    pub markdown: String,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub options: PdfOptions,
    #[serde(default)]
    pub assets: HashMap<String, String>,
    #[serde(default)]
    pub asset_keys: HashMap<String, String>,
    #[serde(default)]
    pub embeds: HashMap<String, EmbedMeta>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfExportResponse {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub path: Option<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub cache_misses: Vec<String>,
}

pub async fn prepare_pdf(req: PdfRequest) -> PreparedPdf {
    let mut resolved = resolve_assets(&req.assets, &req.asset_keys).await;
    let fallback_title = req.title.as_deref().unwrap_or("");
    let ctx = ConvertContext {
        loaded_assets: &resolved.loaded_assets,
        asset_url_to_key: &resolved.url_to_key,
        embeds: &req.embeds,
        fallback_title,
        cover_enabled: req.options.cover,
        template: &req.options.template,
        rule_as_pagebreak: false,
        mindmap_start_idx: 0,
    };
    let converted = markdown_to_typst(&req.markdown, &ctx);
    resolved.binary_files.extend(converted.generated_svgs);
    let preamble = build_preamble(&req.options, &converted.meta);

    PreparedDoc {
        source: format!("{preamble}\n{}", converted.body),
        binary_files: resolved.binary_files,
        cache_misses: resolved.cache_misses,
    }
}

#[cfg(test)]
pub async fn render_preview(req: PdfRequest) -> Result<PdfPreviewResponse, String> {
    let prep = prepare_pdf(req).await;
    render_svg_preview_with_gate(prep, None, 0).await
}

pub async fn render_preview_coalesced(
    req: PdfRequest,
    latest: &AtomicU64,
) -> Result<PdfPreviewResponse, String> {
    let gen = latest.fetch_add(1, Ordering::SeqCst) + 1;
    let prep = prepare_pdf(req).await;
    render_svg_preview_with_gate(prep, Some(latest), gen).await
}

pub async fn compile_prepared_pdf(prep: PreparedPdf) -> Result<Vec<u8>, String> {
    let _permit = compile_gate()
        .acquire()
        .await
        .map_err(|e| format!("pdf compile gate closed: {e}"))?;
    tokio::task::spawn_blocking(move || {
        let (doc, _) = compile_or_reuse_doc(prep)?;
        typst_pdf::pdf(&doc, &TypstPdfOptions::default()).map_err(|errs| {
            errs.into_iter()
                .map(|e| e.message.to_string())
                .collect::<Vec<_>>()
                .join("; ")
        })
    })
    .await
    .map_err(|e| format!("pdf export task failed: {e}"))?
}

#[cfg(test)]
pub async fn render_pdf_bytes(req: PdfRequest) -> Result<Vec<u8>, String> {
    let prep = prepare_pdf(req).await;
    compile_prepared_pdf(prep).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[tokio::test]
    async fn compiles_chinese_and_hylo_syntax_to_svg_and_pdf() {
        let md = r#"---
title: Hylo 排版测试
date: 2026-12-13
tags: [设计, PDF]
---

# 第一章 概述

这是一段包含 ==高亮内容==、[[其他笔记|自定义别名]] 和 #读书 的正文，混合 English words 与 `inline_code`。

## 表格与代码

| 模块 | 职责 | 状态 |
| :--- | :---: | ---: |
| Typst | 排版引擎 | 完成 |
| SVG | 实时预览 | 完成 |

```rust
fn main() {
    println!("Hello, #Hylo $100 *bold*");
}
```

> 引用一段文字，检查特殊字符 # $ * _ [ ] @ < > 不会导致编译报错。

- [x] 支持矢量 PDF
- [ ] 支持自动目录

## 思维导图

```mindmap
# Hylo PDF 导出
## 排版引擎
- Typst 0.15 进程内编译
- 自动中英混排与标点挤压
## 特色元素
- 三线表与代码高亮
- 纯矢量思维导图
- 本地与远程图片缓存
```
"#;
        for template in ["clean", "book", "technical"] {
            let req = PdfRequest {
                markdown: md.to_string(),
                title: Some("Fallback".into()),
                options: PdfOptions {
                    template: template.into(),
                    toc: template == "technical",
                    ..Default::default()
                },
                assets: HashMap::new(),
                asset_keys: HashMap::new(),
                embeds: HashMap::new(),
            };
            let preview = render_preview(req.clone()).await.expect("preview should compile");
            assert!(preview.page_count >= 1);
            assert!(preview.pages[0].contains("<svg"));

            let pdf_bytes = render_pdf_bytes(req).await.expect("pdf should compile");
            assert!(pdf_bytes.starts_with(b"%PDF-"));
            assert!(pdf_bytes.len() > 1024);
            if let Ok(dir) = std::env::var("HYLO_PDF_DUMP_DIR") {
                let _ = std::fs::create_dir_all(&dir);
                let _ = std::fs::write(format!("{dir}/sample-{template}.pdf"), &pdf_bytes);
            }
        }
    }

    #[test]
    fn dedupes_leading_h1_and_omits_smart_quotes_in_cover() {
        let md = "# 标题测试\n\n第一段。\n\n- 项一\n\n- 项二\n\n> 引用文字\n";
        let loaded = HashSet::new();
        let url_map = HashMap::new();
        let ctx = ConvertContext {
            loaded_assets: &loaded,
            asset_url_to_key: &url_map,
            embeds: &HashMap::new(),
            fallback_title: "标题测试",
            cover_enabled: true,
            template: "clean",
            rule_as_pagebreak: false,
            mindmap_start_idx: 0,
        };
        let converted = markdown_to_typst(md, &ctx);
        assert_eq!(converted.meta.title, "标题测试");
        assert!(!converted.body.contains("= 标题测试"));
        assert!(converted.body.contains("#hylo-quote["));
        assert!(!converted.body.contains("- 项一\n\n- 项二"));

        let preamble = build_preamble(&PdfOptions::default(), &converted.meta);
        assert!(preamble.contains(r#"[#"标题测试"]"#));
        assert!(!preamble.contains(r#"["标题测试"]"#));
    }

    #[tokio::test]
    async fn embeds_data_uri_wiki_image_and_dedupes_h1_after_image() {
        // 1x1 red PNG as base64 data URI.
        let png_uri = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
        let md = "![[cover.png]]\n\n# 电子墨水屏为什么回来了\n\n正文内容。\n";
        let mut assets = HashMap::new();
        assets.insert("wiki:cover.png".into(), png_uri.into());
        let req = PdfRequest {
            markdown: md.into(),
            title: Some("电子墨水屏为什么回来了".into()),
            options: PdfOptions::default(),
            assets,
            asset_keys: HashMap::new(),
            embeds: HashMap::new(),
        };
        let preview = render_preview(req.clone()).await.expect("preview should compile with image");
        assert!(preview.page_count >= 1);
        assert!(preview.pages[0].contains("<image"), "expected embedded image in SVG");
        assert!(!preview.pages[0].contains("cover.png"), "should not fall back to placeholder card");

        let pdf_bytes = render_pdf_bytes(req).await.expect("pdf should compile with image");
        assert!(pdf_bytes.starts_with(b"%PDF-"));
    }

    #[tokio::test]
    async fn skips_invalid_image_bytes_instead_of_failing_typesetting() {
        // Fake data URI claiming to be PNG but actually containing HTML error bytes.
        let fake_png = "data:image/png;base64,PGh0bWw+NDA0PC9odG1sPg==";
        let md = "![broken](https://example.com/fake.png)\n\n正文仍在。\n";
        let mut assets = HashMap::new();
        assets.insert("https://example.com/fake.png".into(), fake_png.into());
        let req = PdfRequest {
            markdown: md.into(),
            title: Some("容错测试".into()),
            options: PdfOptions::default(),
            assets,
            asset_keys: HashMap::new(),
            embeds: HashMap::new(),
        };
        let preview = render_preview(req).await.expect("invalid image bytes must not break PDF");
        assert!(preview.page_count >= 1);
    }

    #[tokio::test]
    async fn tall_portrait_image_stays_on_first_page_and_untitled_note_has_no_fake_title() {
        // 800x1600 tall portrait SVG as base64 data URI.
        let mut assets = HashMap::new();
        let b64 = "PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4MDAiIGhlaWdodD0iMTYwMCIgdmlld0JveD0iMCAwIDgwMCAxNjAwIj48cmVjdCB3aWR0aD0iODAwIiBoZWlnaHQ9IjE2MDAiIGZpbGw9IiM4ODgiLz48L3N2Zz4=";
        assets.insert("wiki:tall.svg".into(), format!("data:image/svg+xml;base64,{b64}"));
        let req = PdfRequest {
            markdown: "![[tall.svg]]\n\n这是一个小红书图片。\n".into(),
            title: None,
            options: PdfOptions::default(),
            assets,
            asset_keys: HashMap::new(),
            embeds: HashMap::new(),
        };
        let preview = render_preview(req).await.expect("tall image should compile");
        assert_eq!(preview.page_count, 1, "tall portrait image should fit on page 1 without blank page");
        assert!(!preview.pages[0].contains("document"), "untitled note must not render fake 'document' title");
    }

    #[tokio::test]
    async fn handles_bare_urls_comments_nested_tasks_rich_headers_and_footnotes() {
        let md = r#"# 边界测试 `code`

裸链接测试：https://app.podwise.ai/dashboard/episodes/9530105?ref=hylo&foo=bar 和 `a // b` 以及普通斜杠 A // B /* C */ 都不应该被注释吃掉[^1]。

第一行中文
紧接第二行中文。

| **加粗表头** | `代码表头` |
| --- | --- |
| 值 1 | 值 2 |

- [x] 父任务
  - 普通子项
  - [ ] 子任务
- [ ] 第二个任务

[![链接图片](https://example.com/a.png)](https://example.com)

[^1]: 这是文末脚注说明。
"#;
        let req = PdfRequest {
            markdown: md.into(),
            title: None,
            options: PdfOptions::default(),
            assets: HashMap::new(),
            asset_keys: HashMap::new(),
            embeds: HashMap::new(),
        };
        let preview = render_preview(req.clone()).await.expect("all edge cases must compile cleanly");
        assert!(preview.page_count >= 1);
        let pdf_bytes = render_pdf_bytes(req).await.expect("edge cases must export to valid PDF");
        assert!(pdf_bytes.starts_with(b"%PDF-"));
    }

    #[tokio::test]
    async fn renders_embed_and_choices_fence_cards() {
        let md = r#"# 围栏卡片测试

```embed
https://example.com/article
```

```choices
- 这个块是单选的
- 点哪行，哪行的字就发回来
- 也可以直接打字跳过它
```
"#;
        let thumb_uri = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
        let mut assets = HashMap::new();
        assets.insert("embed:https://example.com/article".into(), thumb_uri.into());
        let mut embeds = HashMap::new();
        embeds.insert(
            "https://example.com/article".into(),
            EmbedMeta {
                title: "Super-agent 设计探索：迈向更自主的 Agent 系统".into(),
                description: "本文是一篇面向工程实践的架构思路探讨。".into(),
                site_name: "微信公众平台".into(),
                final_url: "https://example.com/article".into(),
            },
        );
        let req = PdfRequest {
            markdown: md.into(),
            title: None,
            options: PdfOptions::default(),
            assets,
            asset_keys: HashMap::new(),
            embeds,
        };
        let preview = render_preview(req.clone()).await.expect("embed & choices must compile");
        assert_eq!(preview.page_count, 1);
        let pdf_bytes = render_pdf_bytes(req).await.expect("embed & choices must export to PDF");
        assert!(pdf_bytes.starts_with(b"%PDF-"));
        if let Ok(dir) = std::env::var("HYLO_PDF_DUMP_DIR") {
            let _ = std::fs::create_dir_all(&dir);
            let _ = std::fs::write(format!("{dir}/sample-cards.pdf"), &pdf_bytes);
        }
    }

    #[test]
    fn handles_nested_lists_rich_h1_ordered_start_and_block_footnotes() {
        let md = r#"# 边界测试 `code`

- 父项
  - 子项 A
  - 子项 B

3. 第三项
4. 第四项

正文[^note]。

[^note]: 第一段脚注。

    第二段脚注。
"#;
        let loaded = HashSet::new();
        let url_map = HashMap::new();
        let ctx = ConvertContext {
            loaded_assets: &loaded,
            asset_url_to_key: &url_map,
            embeds: &HashMap::new(),
            fallback_title: "",
            cover_enabled: true,
            template: "clean",
            rule_as_pagebreak: false,
            mindmap_start_idx: 0,
        };
        let converted = markdown_to_typst(md, &ctx);
        assert_eq!(converted.meta.title, "边界测试 code");
        assert!(!converted.body.contains("= 边界测试"), "rich H1 should dedupe against cover");
        assert!(converted.body.contains("- 父项\n  - 子项 A"), "nested tight list must start on a new line");
        assert!(converted.body.contains("3. 第三项"), "ordered list should preserve custom start");
        assert!(converted.body.contains("#hylo-footnote(\"note\")[第一段脚注。\n\n第二段脚注。]"));
    }
}
