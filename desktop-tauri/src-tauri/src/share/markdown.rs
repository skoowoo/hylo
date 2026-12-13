use std::collections::{HashMap, HashSet};

use pulldown_cmark::{Alignment, CodeBlockKind, Event, HeadingLevel, Options, Parser, Tag, TagEnd};

use super::mindmap::render_mindmap_svg;
use super::EmbedMeta;

pub struct DocMeta {
    pub title: String,
    pub date: String,
    pub tags: Vec<String>,
}

pub fn escape_string(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        match ch {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => {}
            _ => out.push(ch),
        }
    }
    out
}

pub struct ConvertContext<'a> {
    pub loaded_assets: &'a HashSet<String>,
    pub asset_url_to_key: &'a HashMap<String, String>,
    pub embeds: &'a HashMap<String, EmbedMeta>,
    pub fallback_title: &'a str,
    pub cover_enabled: bool,
    pub template: &'a str,
    pub rule_as_pagebreak: bool,
    pub mindmap_start_idx: usize,
}

pub struct ConvertedDoc {
    pub meta: DocMeta,
    pub body: String,
    pub generated_svgs: HashMap<String, Vec<u8>>,
}

/// Converts Markdown (with Hylo frontmatter, ==highlight==, [[wikilink]], #tag,
/// and fence cards) into Typst markup that never produces syntax errors.
pub fn markdown_to_typst(markdown: &str, ctx: &ConvertContext<'_>) -> ConvertedDoc {
    let (mut meta, body_md) = extract_frontmatter(markdown);

    let mut opts = Options::empty();
    opts.insert(Options::ENABLE_TABLES);
    opts.insert(Options::ENABLE_STRIKETHROUGH);
    opts.insert(Options::ENABLE_TASKLISTS);
    opts.insert(Options::ENABLE_FOOTNOTES);

    if meta.title.is_empty() {
        if let Some(first_h1) = find_first_h1_plain(body_md, opts) {
            meta.title = first_h1;
        } else if !ctx.fallback_title.is_empty() {
            meta.title = ctx.fallback_title.to_string();
        }
    }

    let parser = Parser::new_ext(body_md, opts);
    let mut w = Writer::new(ctx, if ctx.cover_enabled { Some(meta.title.clone()) } else { None });
    for ev in parser {
        w.handle(ev);
    }
    w.flush_text();
    w.emit_footnotes();

    ConvertedDoc {
        meta,
        body: w.out,
        generated_svgs: w.generated_svgs,
    }
}

fn find_first_h1_plain(md: &str, opts: Options) -> Option<String> {
    let mut in_h1 = false;
    let mut buf = String::new();
    for ev in Parser::new_ext(md, opts) {
        match ev {
            Event::Start(Tag::Heading {
                level: HeadingLevel::H1,
                ..
            }) => {
                in_h1 = true;
                buf.clear();
            }
            Event::End(TagEnd::Heading(HeadingLevel::H1)) if in_h1 => {
                let title = buf.trim();
                if !title.is_empty() {
                    return Some(title.to_string());
                }
                in_h1 = false;
            }
            Event::Text(t) | Event::Code(t) if in_h1 => buf.push_str(&t),
            Event::SoftBreak | Event::HardBreak if in_h1 => buf.push(' '),
            _ => {}
        }
    }
    None
}

pub fn extract_frontmatter(raw: &str) -> (DocMeta, &str) {
    let mut meta = DocMeta {
        title: String::new(),
        date: String::new(),
        tags: Vec::new(),
    };
    let trimmed = raw.strip_prefix('\u{feff}').unwrap_or(raw);
    let rest = if let Some(r) = trimmed.strip_prefix("---\n") {
        r
    } else if let Some(r) = trimmed.strip_prefix("---\r\n") {
        r
    } else {
        return (meta, raw);
    };

    let mut end_idx = None;
    let mut offset = 0;
    for line in rest.split_inclusive('\n') {
        let stripped = line.trim_end_matches(&['\r', '\n'][..]);
        if stripped == "---" || stripped == "..." {
            end_idx = Some((offset, offset + line.len()));
            break;
        }
        offset += line.len();
    }

    let Some((fm_end, body_start)) = end_idx else {
        return (meta, raw);
    };
    let fm = &rest[..fm_end];
    let mut in_tags_list = false;
    for line in fm.lines() {
        let trimmed_line = line.trim();
        if trimmed_line.is_empty() || trimmed_line.starts_with('#') {
            continue;
        }
        if in_tags_list {
            if let Some(item) = trimmed_line.strip_prefix("- ") {
                let tag = unquote(item.trim());
                if !tag.is_empty() {
                    meta.tags.push(tag);
                }
                continue;
            }
            in_tags_list = false;
        }
        if let Some((k, v)) = trimmed_line.split_once(':') {
            let key = k.trim().to_ascii_lowercase();
            let val = v.trim();
            match key.as_str() {
                "title" => meta.title = unquote(val),
                "date" | "created" | "updated" => {
                    if meta.date.is_empty() {
                        meta.date = unquote(val);
                    }
                }
                "tags" | "tag" => {
                    if val.is_empty() {
                        in_tags_list = true;
                    } else if let Some(inner) = val.strip_prefix('[').and_then(|s| s.strip_suffix(']')) {
                        for part in inner.split(',') {
                            let tag = unquote(part.trim());
                            if !tag.is_empty() {
                                meta.tags.push(tag);
                            }
                        }
                    } else {
                        let tag = unquote(val);
                        if !tag.is_empty() {
                            meta.tags.push(tag);
                        }
                    }
                }
                _ => {}
            }
        }
    }

    (meta, &rest[body_start..])
}

fn unquote(s: &str) -> String {
    let s = s.trim();
    if (s.starts_with('"') && s.ends_with('"') && s.len() >= 2)
        || (s.starts_with('\'') && s.ends_with('\'') && s.len() >= 2)
    {
        s[1..s.len() - 1].to_string()
    } else {
        s.to_string()
    }
}

struct TableState {
    alignments: Vec<Alignment>,
    header_cells: Vec<String>,
    body_cells: Vec<String>,
    in_head: bool,
    cur_cell: String,
    in_cell: bool,
}

struct Writer<'a> {
    ctx: &'a ConvertContext<'a>,
    out: String,
    text_buf: String,
    list_stack: Vec<Option<u64>>,
    pending_list_marker_pos: Option<usize>,
    task_item_stack: Vec<bool>,
    in_code_block: bool,
    code_lang: String,
    code_buf: String,
    in_image: bool,
    image_url: String,
    image_alt: String,
    in_link: bool,
    link_url: String,
    link_buf: String,
    link_had_image: bool,
    table: Option<TableState>,
    heading_level: Option<usize>,
    heading_buf: String,
    heading_plain: String,
    dedupe_h1_title: Option<String>,
    in_blockquote: usize,
    in_footnote: Option<String>,
    footnote_buf: String,
    footnotes: Vec<(String, String)>,
    mindmap_idx: usize,
    generated_svgs: HashMap<String, Vec<u8>>,
}

impl<'a> Writer<'a> {
    fn new(ctx: &'a ConvertContext<'a>, dedupe_h1_title: Option<String>) -> Self {
        Self {
            ctx,
            out: String::with_capacity(4096),
            text_buf: String::new(),
            list_stack: Vec::new(),
            pending_list_marker_pos: None,
            task_item_stack: Vec::new(),
            in_code_block: false,
            code_lang: String::new(),
            code_buf: String::new(),
            in_image: false,
            image_url: String::new(),
            image_alt: String::new(),
            in_link: false,
            link_url: String::new(),
            link_buf: String::new(),
            link_had_image: false,
            table: None,
            heading_level: None,
            heading_buf: String::new(),
            heading_plain: String::new(),
            dedupe_h1_title,
            in_blockquote: 0,
            in_footnote: None,
            footnote_buf: String::new(),
            footnotes: Vec::new(),
            mindmap_idx: ctx.mindmap_start_idx,
            generated_svgs: HashMap::new(),
        }
    }

    fn flush_text(&mut self) {
        if self.text_buf.is_empty() {
            return;
        }
        let buf = std::mem::take(&mut self.text_buf);
        if self.heading_level == Some(1) {
            self.heading_plain.push_str(&buf);
        }
        let rendered = render_inline_text(&buf, self.ctx, self.in_link);
        self.push_str(&rendered);
    }

    fn block_target(&mut self) -> &mut String {
        if self.in_footnote.is_some() {
            &mut self.footnote_buf
        } else {
            &mut self.out
        }
    }

    fn target(&mut self) -> &mut String {
        if self.in_link {
            return &mut self.link_buf;
        }
        if self.heading_level == Some(1) {
            return &mut self.heading_buf;
        }
        if self.table.as_ref().is_some_and(|t| t.in_cell) {
            return &mut self.table.as_mut().unwrap().cur_cell;
        }
        self.block_target()
    }

    fn push_str(&mut self, s: &str) {
        self.target().push_str(s);
    }

    fn handle(&mut self, ev: Event<'_>) {
        if !matches!(ev, Event::Text(_)) {
            self.flush_text();
        }
        match ev {
            Event::Start(tag) => self.start_tag(tag),
            Event::End(tag) => self.end_tag(tag),
            Event::Text(text) => {
                if self.in_code_block {
                    self.code_buf.push_str(&text);
                } else if self.in_image {
                    self.image_alt.push_str(&text);
                } else {
                    self.pending_list_marker_pos = None;
                    self.text_buf.push_str(&text);
                }
            }
            Event::Code(code) => {
                self.pending_list_marker_pos = None;
                if self.in_image {
                    self.image_alt.push_str(&code);
                } else {
                    if self.heading_level == Some(1) {
                        self.heading_plain.push_str(&code);
                    }
                    let snippet = format_inline_raw(&code);
                    self.push_str(&snippet);
                }
            }
            Event::SoftBreak => {
                if self.in_code_block {
                    self.code_buf.push('\n');
                } else if self.in_image {
                    self.image_alt.push(' ');
                } else {
                    // Avoid inserting a stray Latin space between wrapped CJK lines.
                    let ends_cjk = self
                        .target()
                        .chars()
                        .next_back()
                        .map(is_cjk)
                        .unwrap_or(false);
                    if !ends_cjk {
                        self.push_str(" ");
                    }
                }
            }
            Event::HardBreak => {
                if self.in_code_block {
                    self.code_buf.push('\n');
                } else {
                    self.push_str(" \\\n");
                }
            }
            Event::Rule => {
                if self.ctx.rule_as_pagebreak {
                    self.block_target().push_str("\n#pagebreak(weak: true)\n\n");
                } else {
                    self.block_target().push_str("\n#hylo-hr()\n\n");
                }
            }
            Event::TaskListMarker(checked) => {
                // Replace the bullet "- " with a clean indented task row so no redundant bullet shows.
                if let Some(pos) = self.pending_list_marker_pos.take() {
                    self.block_target().truncate(pos);
                    if let Some(top) = self.task_item_stack.last_mut() {
                        *top = true;
                    }
                    let depth = self.list_stack.len().saturating_sub(1);
                    let indent = 0.5 + (depth as f32) * 1.2;
                    let flag = if checked { "true" } else { "false" };
                    self.block_target().push_str(&format!(
                        "#block(above: 0.55em, below: 0.55em, inset: (left: {indent}em))[#hylo-check({flag})#h(0.5em)"
                    ));
                } else {
                    let flag = if checked { "true" } else { "false" };
                    self.push_str(&format!("#hylo-check({flag})#h(0.5em)"));
                }
            }
            Event::Html(_) | Event::InlineHtml(_) => {}
            Event::FootnoteReference(name) => {
                let escaped = escape_typst(&name);
                self.push_str(&format!("#super[[{escaped}]]"));
            }
            Event::InlineMath(m) | Event::DisplayMath(m) => {
                let snippet = format_inline_raw(&m);
                self.push_str(&snippet);
            }
        }
    }

    fn start_tag(&mut self, tag: Tag<'_>) {
        match tag {
            Tag::Paragraph => {
                if self.table.is_none() && self.list_stack.is_empty() && !self.block_target().ends_with('\n') {
                    self.block_target().push('\n');
                }
            }
            Tag::Heading { level, .. } => {
                let n = match level {
                    HeadingLevel::H1 => 1,
                    HeadingLevel::H2 => 2,
                    HeadingLevel::H3 => 3,
                    HeadingLevel::H4 => 4,
                    HeadingLevel::H5 => 5,
                    HeadingLevel::H6 => 6,
                };
                self.heading_level = Some(n);
                if n == 1 {
                    self.heading_buf.clear();
                    self.heading_plain.clear();
                } else {
                    let dst = self.block_target();
                    dst.push('\n');
                    for _ in 0..n {
                        dst.push('=');
                    }
                    dst.push(' ');
                }
            }
            Tag::BlockQuote(_) => {
                self.in_blockquote += 1;
                self.block_target().push_str("\n#hylo-quote[\n");
            }
            Tag::CodeBlock(kind) => {
                self.in_code_block = true;
                self.code_buf.clear();
                self.code_lang = match kind {
                    CodeBlockKind::Fenced(lang) => lang
                        .split_whitespace()
                        .next()
                        .unwrap_or("")
                        .trim()
                        .to_ascii_lowercase(),
                    CodeBlockKind::Indented => String::new(),
                };
            }
            Tag::List(start) => {
                if self.list_stack.is_empty() || !self.block_target().ends_with('\n') {
                    self.block_target().push('\n');
                }
                self.list_stack.push(start);
            }
            Tag::Item => {
                self.task_item_stack.push(false);
                let marker_pos = self.block_target().len();
                self.pending_list_marker_pos = Some(marker_pos);
                let depth = self.list_stack.len().saturating_sub(1);
                let marker = match self.list_stack.last_mut() {
                    Some(Some(start)) if *start != 1 => {
                        let n = *start;
                        *start = 1;
                        format!("{n}. ")
                    }
                    Some(Some(_)) => "+ ".to_string(),
                    _ => "- ".to_string(),
                };
                let dst = self.block_target();
                for _ in 0..depth {
                    dst.push_str("  ");
                }
                dst.push_str(&marker);
            }
            Tag::Emphasis => self.push_str("#emph["),
            Tag::Strong => self.push_str("#strong["),
            Tag::Strikethrough => self.push_str("#strike["),
            Tag::Link { dest_url, .. } => {
                self.in_link = true;
                self.link_url = dest_url.to_string();
                self.link_buf.clear();
                self.link_had_image = false;
            }
            Tag::Image { dest_url, .. } => {
                self.in_image = true;
                self.image_url = dest_url.to_string();
                self.image_alt.clear();
            }
            Tag::FootnoteDefinition(name) => {
                self.in_footnote = Some(name.to_string());
                self.footnote_buf.clear();
            }
            Tag::Table(alignments) => {
                self.table = Some(TableState {
                    alignments,
                    header_cells: Vec::new(),
                    body_cells: Vec::new(),
                    in_head: false,
                    cur_cell: String::new(),
                    in_cell: false,
                });
            }
            Tag::TableHead => {
                if let Some(tbl) = self.table.as_mut() {
                    tbl.in_head = true;
                }
            }
            Tag::TableRow => {}
            Tag::TableCell => {
                if let Some(tbl) = self.table.as_mut() {
                    tbl.cur_cell.clear();
                    tbl.in_cell = true;
                }
            }
            _ => {}
        }
    }

    fn end_tag(&mut self, tag: TagEnd) {
        match tag {
            TagEnd::Paragraph => {
                if self.table.is_none() {
                    if self.list_stack.is_empty() {
                        self.block_target().push_str("\n\n");
                    } else {
                        self.block_target().push('\n');
                    }
                }
            }
            TagEnd::Heading(_) => {
                let lvl = self.heading_level.take();
                if lvl == Some(1) {
                    let plain = std::mem::take(&mut self.heading_plain);
                    let rendered = std::mem::take(&mut self.heading_buf);
                    let dup = self
                        .dedupe_h1_title
                        .as_deref()
                        .map(|t| !t.is_empty() && t.trim() == plain.trim())
                        .unwrap_or(false);
                    if dup {
                        self.dedupe_h1_title = None;
                    } else {
                        let dst = self.block_target();
                        dst.push_str("\n= ");
                        dst.push_str(&rendered);
                        dst.push_str("\n\n");
                    }
                } else {
                    self.block_target().push_str("\n\n");
                }
            }
            TagEnd::BlockQuote(_) => {
                self.in_blockquote = self.in_blockquote.saturating_sub(1);
                self.block_target().push_str("\n]\n\n");
            }
            TagEnd::CodeBlock => {
                self.in_code_block = false;
                let lang = std::mem::take(&mut self.code_lang);
                let code = std::mem::take(&mut self.code_buf);
                self.emit_code_block(&lang, &code);
            }
            TagEnd::List(_) => {
                self.list_stack.pop();
                if self.list_stack.is_empty() {
                    self.block_target().push('\n');
                }
            }
            TagEnd::Item => {
                let was_task = self.task_item_stack.pop().unwrap_or(false);
                if was_task {
                    self.block_target().push_str("]\n");
                } else if !self.block_target().ends_with('\n') {
                    self.block_target().push('\n');
                }
            }
            TagEnd::Emphasis | TagEnd::Strong | TagEnd::Strikethrough => {
                self.push_str("]");
            }
            TagEnd::Link => {
                self.in_link = false;
                let url = std::mem::take(&mut self.link_url);
                let label = std::mem::take(&mut self.link_buf);
                let had_img = self.link_had_image;
                self.link_had_image = false;
                if had_img {
                    // Block figures cannot sit inside an inline #link; emit the image directly.
                    self.push_str(&label);
                } else if url.starts_with("http://")
                    || url.starts_with("https://")
                    || url.starts_with("mailto:")
                {
                    let display = if label.trim().is_empty() {
                        format_breakable_url(&url)
                    } else {
                        label
                    };
                    self.push_str(&format!("#link(\"{}\")[{}]", escape_string(&url), display));
                } else {
                    self.push_str(&label);
                }
            }
            TagEnd::Image => {
                self.in_image = false;
                if self.in_link {
                    self.link_had_image = true;
                }
                let url = std::mem::take(&mut self.image_url);
                let alt = std::mem::take(&mut self.image_alt);
                self.emit_image(&url, &alt);
            }
            TagEnd::FootnoteDefinition => {
                if let Some(name) = self.in_footnote.take() {
                    let body = std::mem::take(&mut self.footnote_buf).trim().to_string();
                    if !body.is_empty() {
                        self.footnotes.push((name, body));
                    }
                }
            }
            TagEnd::TableHead => {
                if let Some(tbl) = self.table.as_mut() {
                    tbl.in_head = false;
                }
            }
            TagEnd::TableCell => {
                if let Some(tbl) = self.table.as_mut() {
                    tbl.in_cell = false;
                    let cell = std::mem::take(&mut tbl.cur_cell);
                    if tbl.in_head {
                        tbl.header_cells.push(cell);
                    } else {
                        tbl.body_cells.push(cell);
                    }
                }
            }
            TagEnd::Table => {
                if let Some(tbl) = self.table.take() {
                    self.emit_table(tbl);
                }
            }
            _ => {}
        }
    }

    fn emit_code_block(&mut self, lang: &str, code: &str) {
        if lang == "mindmap" {
            let key = format!("mindmap-{}.svg", self.mindmap_idx);
            self.mindmap_idx += 1;
            if let Some(svg) = render_mindmap_svg(code, self.ctx.template) {
                self.generated_svgs
                    .insert(format!("cards/{key}"), svg.into_bytes());
                self.block_target()
                    .push_str(&format!("\n#hylo-mindmap(\"/cards/{key}\")\n\n"));
                return;
            }
        }
        if lang == "embed" {
            self.emit_embed_block(code);
            return;
        }
        if lang == "choices" {
            self.emit_choices_block(code);
            return;
        }
        if matches!(lang, "receipt" | "proposal" | "sources") {
            let body = escape_typst(code.trim());
            let title = lang.to_uppercase();
            self.block_target().push_str(&format!(
                "\n#hylo-card(\"{title}\")[{body}]\n\n"
            ));
            return;
        }
        let fence = backtick_fence(code);
        let dst = self.block_target();
        dst.push('\n');
        dst.push_str(&fence);
        if !lang.is_empty() && lang.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '+' || c == '#') {
            dst.push_str(lang);
        }
        dst.push('\n');
        dst.push_str(code);
        if !code.ends_with('\n') {
            dst.push('\n');
        }
        dst.push_str(&fence);
        dst.push_str("\n\n");
    }

    fn emit_embed_block(&mut self, code: &str) {
        let urls: Vec<&str> = code
            .lines()
            .map(str::trim)
            .filter(|l| l.starts_with("http://") || l.starts_with("https://"))
            .collect();
        if urls.is_empty() {
            return;
        }
        let mut entries = Vec::with_capacity(urls.len());
        for raw_url in urls {
            let meta = self.ctx.embeds.get(raw_url);
            let href = meta
                .map(|m| m.final_url.as_str())
                .filter(|s| s.starts_with("http://") || s.starts_with("https://"))
                .unwrap_or(raw_url);
            let host = extract_host(href);
            let title = meta
                .map(|m| m.title.trim())
                .filter(|s| !s.is_empty())
                .unwrap_or(raw_url);
            let desc = meta
                .map(|m| truncate_chars(m.description.trim(), 96))
                .unwrap_or_default();
            let site = meta
                .map(|m| m.site_name.trim())
                .filter(|s| !s.is_empty())
                .unwrap_or(host);
            let thumb_key = format!("embed:{raw_url}");
            let thumb = self
                .ctx
                .asset_url_to_key
                .get(&thumb_key)
                .filter(|k| self.ctx.loaded_assets.contains(*k))
                .map(|k| format!("/assets/{k}"));
            entries.push((href, title, desc, site, thumb));
        }

        let mut snippet = String::from("\n");
        let row_size = if entries.len() == 4 { 2 } else { 3 };
        for row in entries.chunks(row_size) {
            if row.len() == 1 {
                let (href, title, desc, site, thumb) = &row[0];
                let thumb_arg = thumb
                    .as_deref()
                    .map(|p| format!(", thumb: \"{}\"", escape_string(p)))
                    .unwrap_or_default();
                snippet.push_str(&format!(
                    "#hylo-embed(\"{}\", \"{}\", \"{}\", \"{}\"{})\n",
                    escape_string(href),
                    escape_string(title),
                    escape_string(desc),
                    escape_string(site),
                    thumb_arg,
                ));
            } else {
                snippet.push_str("#hylo-embed-row((\n");
                for (href, title, desc, site, thumb) in row {
                    let thumb_val = thumb
                        .as_deref()
                        .map(|p| format!("\"{}\"", escape_string(p)))
                        .unwrap_or_else(|| "none".to_string());
                    snippet.push_str(&format!(
                        "  (url: \"{}\", title: \"{}\", desc: \"{}\", site: \"{}\", thumb: {}),\n",
                        escape_string(href),
                        escape_string(title),
                        escape_string(desc),
                        escape_string(site),
                        thumb_val,
                    ));
                }
                snippet.push_str("))\n");
            }
        }
        snippet.push('\n');
        self.block_target().push_str(&snippet);
    }

    fn emit_choices_block(&mut self, code: &str) {
        let mut items = Vec::new();
        for line in code.lines() {
            let t = line.trim();
            if t.is_empty() {
                continue;
            }
            let rest = t
                .strip_prefix("- ")
                .or_else(|| t.strip_prefix("* "))
                .unwrap_or(t)
                .trim();
            if let Some(label) = rest.strip_prefix("[ ] ") {
                items.push((true, false, label.trim()));
            } else if let Some(label) = rest.strip_prefix("[x] ").or_else(|| rest.strip_prefix("[X] ")) {
                items.push((true, true, label.trim()));
            } else if !rest.is_empty() {
                items.push((false, false, rest));
            }
        }
        if items.is_empty() {
            return;
        }
        let dst = self.block_target();
        dst.push_str("\n#hylo-choices((\n");
        for (multi, checked, label) in items {
            dst.push_str(&format!(
                "  (multi: {multi}, checked: {checked}, label: \"{}\"),\n",
                escape_string(label)
            ));
        }
        dst.push_str("))\n\n");
    }

    fn emit_image(&mut self, url: &str, alt: &str) {
        if let Some(key) = self.ctx.asset_url_to_key.get(url) {
            if self.ctx.loaded_assets.contains(key) {
                if let Some(caption) = meaningful_caption(alt) {
                    self.push_str(&format!(
                        "\n#hylo-image(\"/assets/{key}\", caption: \"{}\")\n",
                        escape_string(caption)
                    ));
                } else {
                    self.push_str(&format!("\n#hylo-image(\"/assets/{key}\")\n"));
                }
            }
        }
        // Silently omit failed/invalid/tracker images instead of cluttering the PDF with error cards.
    }

    fn emit_table(&mut self, tbl: TableState) {
        let cols = tbl.alignments.len().max(tbl.header_cells.len()).max(1);
        let align_list: Vec<&str> = (0..cols)
            .map(|i| match tbl.alignments.get(i).copied().unwrap_or(Alignment::None) {
                Alignment::Center => "center",
                Alignment::Right => "right",
                _ => "left",
            })
            .collect();

        let col_spec = if cols <= 5 {
            format!("({})", vec!["1fr"; cols].join(", "))
        } else {
            cols.to_string()
        };

        let dst = self.block_target();
        dst.push_str(&format!(
            "\n#table(\n  columns: {col_spec},\n  align: ({}),\n",
            align_list.join(", ")
        ));
        if !tbl.header_cells.is_empty() {
            dst.push_str("  table.header(\n");
            for cell in &tbl.header_cells {
                dst.push_str(&format!("    [{}],\n", cell.trim()));
            }
            dst.push_str("  ),\n");
        }
        for cell in &tbl.body_cells {
            dst.push_str(&format!("  [{}],\n", cell.trim()));
        }
        dst.push_str(")\n\n");
    }

    fn emit_footnotes(&mut self) {
        if self.footnotes.is_empty() {
            return;
        }
        let list = std::mem::take(&mut self.footnotes);
        self.out.push_str("\n#hylo-hr()\n");
        for (name, body) in list {
            self.out.push_str(&format!(
                "#hylo-footnote(\"{}\")[{}]\n",
                escape_string(&name),
                body
            ));
        }
    }
}

fn backtick_fence(code: &str) -> String {
    let mut max_run = 0usize;
    let mut cur = 0usize;
    for b in code.bytes() {
        if b == b'`' {
            cur += 1;
            max_run = max_run.max(cur);
        } else {
            cur = 0;
        }
    }
    "`".repeat(max_run.max(2) + 1)
}

fn format_inline_raw(code: &str) -> String {
    format!("#raw(\"{}\")", escape_string(code))
}

/// Renders plain inline text with Hylo extensions:
/// - `![[image]]` -> embedded image if loaded
/// - `[[target|alias]]` / `[[target]]` -> styled wikilink text
/// - `==text==` -> highlight
/// - `https://...` / `http://...` -> clickable breakable link (outside existing links)
/// - `#tag` -> tag pill (at word boundary)
fn render_inline_text(text: &str, ctx: &ConvertContext<'_>, in_link: bool) -> String {
    let mut out = String::with_capacity(text.len());
    let bytes = text.as_bytes();
    let mut i = 0;
    let mut plain_start = 0;

    while i < bytes.len() {
        // Bare http(s):// URL -> clickable link with soft wrap points (avoids `//` Typst comment).
        if !in_link && (text[i..].starts_with("https://") || text[i..].starts_with("http://")) {
            let boundary = i == 0
                || text[..i]
                    .chars()
                    .next_back()
                    .map(|c| c.is_whitespace() || matches!(c, '(' | '[' | '（' | '【' | '：' | ':'))
                    .unwrap_or(true);
            if boundary {
                let rest = &text[i..];
                let mut url_len = rest
                    .char_indices()
                    .take_while(|(_, c)| {
                        !c.is_whitespace()
                            && !matches!(c, '<' | '>' | '"' | '）' | '】' | '，' | '。' | '；')
                    })
                    .last()
                    .map(|(idx, c)| idx + c.len_utf8())
                    .unwrap_or(0);
                while url_len > 0 {
                    let last = rest[..url_len].chars().next_back().unwrap();
                    if matches!(last, '.' | ',' | ';' | '!' | '?' | ')' | ']') {
                        url_len -= last.len_utf8();
                    } else {
                        break;
                    }
                }
                if url_len > 8 {
                    if i > plain_start {
                        out.push_str(&escape_typst(&text[plain_start..i]));
                    }
                    let url = &rest[..url_len];
                    out.push_str(&format!(
                        "#link(\"{}\")[{}]",
                        escape_string(url),
                        format_breakable_url(url)
                    ));
                    i += url_len;
                    plain_start = i;
                    continue;
                }
            }
        }

        // ![[wiki-image]]
        if text[i..].starts_with("![[") {
            if let Some(rel_end) = text[i + 3..].find("]]") {
                if i > plain_start {
                    out.push_str(&escape_typst(&text[plain_start..i]));
                }
                let inner = text[i + 3..i + 3 + rel_end].trim();
                let target = inner.split('|').next().unwrap_or(inner).trim();
                let wiki_key = format!("wiki:{target}");
                if let Some(key) = ctx.asset_url_to_key.get(&wiki_key) {
                    if ctx.loaded_assets.contains(key) {
                        out.push_str(&format!("\n#hylo-image(\"/assets/{key}\")\n"));
                    }
                }
                i = i + 3 + rel_end + 2;
                plain_start = i;
                continue;
            }
        }

        // [[target|alias]] or [[target]]
        if text[i..].starts_with("[[") {
            if let Some(rel_end) = text[i + 2..].find("]]") {
                if i > plain_start {
                    out.push_str(&escape_typst(&text[plain_start..i]));
                }
                let inner = &text[i + 2..i + 2 + rel_end];
                let display = inner
                    .split_once('|')
                    .map(|(_, alias)| alias)
                    .unwrap_or(inner)
                    .trim();
                out.push_str(&format!("#hylo-wikilink[{}]", escape_typst(display)));
                i = i + 2 + rel_end + 2;
                plain_start = i;
                continue;
            }
        }

        // ==highlight==
        if text[i..].starts_with("==") {
            if let Some(rel_end) = text[i + 2..].find("==") {
                if rel_end > 0 {
                    if i > plain_start {
                        out.push_str(&escape_typst(&text[plain_start..i]));
                    }
                    let inner = &text[i + 2..i + 2 + rel_end];
                    out.push_str(&format!("#hylo-mark[{}]", escape_typst(inner)));
                    i = i + 2 + rel_end + 2;
                    plain_start = i;
                    continue;
                }
            }
        }

        // #tag at start or after whitespace
        if bytes[i] == b'#' {
            let boundary = i == 0
                || text[..i]
                    .chars()
                    .next_back()
                    .map(|c| c.is_whitespace() || matches!(c, '(' | '[' | '（' | '【' | '，' | '。'))
                    .unwrap_or(true);
            if boundary {
                let rest = &text[i + 1..];
                let tag_len = rest
                    .char_indices()
                    .take_while(|(_, c)| {
                        !c.is_whitespace()
                            && !matches!(
                                c,
                                '#' | ',' | '.' | '!' | '?' | ';' | ':' | ')' | ']' | '，' | '。' | '！' | '？' | '；' | '：' | '）' | '】'
                            )
                    })
                    .last()
                    .map(|(idx, c)| idx + c.len_utf8())
                    .unwrap_or(0);
                if tag_len > 0 && !rest[..tag_len].chars().all(|c| c.is_ascii_digit()) {
                    if i > plain_start {
                        out.push_str(&escape_typst(&text[plain_start..i]));
                    }
                    let tag_text = &text[i..i + 1 + tag_len];
                    out.push_str(&format!("#hylo-tag(\"{}\")", escape_string(tag_text)));
                    i += 1 + tag_len;
                    plain_start = i;
                    continue;
                }
            }
        }

        let ch_len = text[i..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
        i += ch_len;
    }

    if plain_start < text.len() {
        out.push_str(&escape_typst(&text[plain_start..]));
    }
    out
}

pub fn escape_typst(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        match ch {
            '\\' | '#' | '$' | '*' | '_' | '@' | '<' | '>' | '[' | ']' | '`' | '~' | '/' => {
                out.push('\\');
                out.push(ch);
            }
            _ => out.push(ch),
        }
    }
    out
}

/// Inserts zero-width spaces after URL delimiters so long links wrap cleanly in justified paragraphs.
fn format_breakable_url(url: &str) -> String {
    let mut out = String::with_capacity(url.len() + 16);
    for ch in url.chars() {
        match ch {
            '\\' | '#' | '$' | '*' | '_' | '@' | '<' | '>' | '[' | ']' | '`' | '~' | '/' => {
                out.push('\\');
                out.push(ch);
            }
            _ => out.push(ch),
        }
        if matches!(ch, '/' | '-' | '?' | '&' | '=' | '.') {
            out.push('\u{200b}');
        }
    }
    out
}

fn extract_host(url: &str) -> &str {
    let without_scheme = url
        .strip_prefix("https://")
        .or_else(|| url.strip_prefix("http://"))
        .unwrap_or(url);
    let host = without_scheme.split('/').next().unwrap_or(without_scheme);
    host.strip_prefix("www.").unwrap_or(host)
}

fn truncate_chars(s: &str, max_chars: usize) -> String {
    let compact: String = s.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut chars = compact.chars();
    let taken: String = chars.by_ref().take(max_chars).collect();
    if chars.next().is_some() {
        format!("{taken}…")
    } else {
        taken
    }
}

fn meaningful_caption(alt: &str) -> Option<&str> {
    let trimmed = alt.trim();
    if trimmed.is_empty() {
        return None;
    }
    let lower = trimmed.to_ascii_lowercase();
    if matches!(
        lower.as_str(),
        "image" | "img" | "pic" | "picture" | "photo" | "diagram" | "figure" | "cover"
            | "图片" | "插图" | "配图" | "封面"
    ) {
        return None;
    }
    if lower.ends_with(".png")
        || lower.ends_with(".jpg")
        || lower.ends_with(".jpeg")
        || lower.ends_with(".gif")
        || lower.ends_with(".webp")
        || lower.ends_with(".svg")
    {
        return None;
    }
    Some(trimmed)
}

fn is_cjk(c: char) -> bool {
    matches!(
        c as u32,
        0x3000..=0x303F
            | 0x3400..=0x4DBF
            | 0x4E00..=0x9FFF
            | 0xF900..=0xFAFF
            | 0xFF00..=0xFFEF
    )
}
