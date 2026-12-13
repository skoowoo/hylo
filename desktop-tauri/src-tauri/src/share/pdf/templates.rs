use super::PdfOptions;
use crate::share::markdown::{escape_string, DocMeta};

struct Palette {
    body_font: &'static str,
    heading_font: &'static str,
    quote_font: &'static str,
    mono_font: &'static str,
    font_size: &'static str,
    leading: &'static str,
    par_spacing: &'static str,
    accent: &'static str,
    ink: &'static str,
    heading_ink: &'static str,
    muted: &'static str,
    quote_ink: &'static str,
    surface: &'static str,
    quote_bg: &'static str,
    border: &'static str,
    mark_bg: &'static str,
    cover_style: &'static str,
    footer_style: &'static str,
    numbered_headings: bool,
    h1_rule: bool,
}

fn palette_for(template: &str) -> Palette {
    match template {
        "book" => Palette {
            // Latin serif first so English & numbers use editorial serif while CJK falls through to Songti.
            body_font: r#"("Georgia", "New Computer Modern", "Palatino", "Songti SC", "STSong", "Source Han Serif SC", "Noto Serif CJK SC", "SimSun")"#,
            heading_font: r#"("Georgia", "New Computer Modern", "Palatino", "Songti SC", "STSong", "Source Han Serif SC", "Noto Serif CJK SC", "SimSun")"#,
            quote_font: r#"("Georgia", "Kaiti SC", "STKaiti", "Songti SC", "Source Han Serif SC", "Noto Serif CJK SC", "SimSun")"#,
            mono_font: r#"("JetBrains Mono", "SF Mono", "Menlo", "Consolas", "PingFang SC", "Microsoft YaHei")"#,
            font_size: "10.6pt",
            leading: "1.18em",
            par_spacing: "1.7em",
            accent: "#8C4A32",
            ink: "#2B241D",
            heading_ink: "#1A140F",
            muted: "#7A6E62",
            quote_ink: "#4A3F35",
            surface: "#F8F5EF",
            quote_bg: "#FAF6F0",
            border: "#E5DDD0",
            mark_bg: "#F2E3B6",
            cover_style: "book",
            footer_style: "book",
            numbered_headings: false,
            h1_rule: true,
        },
        "technical" => Palette {
            body_font: r#"("Inter", "SF Pro Text", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei")"#,
            heading_font: r#"("Inter", "SF Pro Display", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei")"#,
            quote_font: r#"("Inter", "SF Pro Text", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei")"#,
            mono_font: r#"("JetBrains Mono", "SF Mono", "Menlo", "Consolas", "PingFang SC", "Microsoft YaHei")"#,
            font_size: "9.8pt",
            leading: "1.02em",
            par_spacing: "1.45em",
            accent: "#1D4ED8",
            ink: "#24292F",
            heading_ink: "#0F172A",
            muted: "#57606A",
            quote_ink: "#3B434B",
            surface: "#F6F8FA",
            quote_bg: "#F6F8FA",
            border: "#D0D7DE",
            mark_bg: "#FEF08A",
            cover_style: "technical",
            footer_style: "standard",
            numbered_headings: true,
            h1_rule: true,
        },
        _ => Palette {
            // "clean" — modern editorial (generous measure, soft charcoal ink, calm forest accent)
            body_font: r#"("Inter", "SF Pro Text", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei")"#,
            heading_font: r#"("Inter", "SF Pro Display", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei")"#,
            quote_font: r#"("Inter", "SF Pro Text", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei")"#,
            mono_font: r#"("JetBrains Mono", "SF Mono", "Menlo", "Consolas", "PingFang SC", "Microsoft YaHei")"#,
            font_size: "10.3pt",
            leading: "1.12em",
            par_spacing: "1.65em",
            accent: "#2C5E4A",
            ink: "#2B2F36",
            heading_ink: "#14161A",
            muted: "#6C7380",
            quote_ink: "#454B54",
            surface: "#F7F8FA",
            quote_bg: "#F7F8FA",
            border: "#E5E7EB",
            mark_bg: "#EFE2B4",
            cover_style: "clean",
            footer_style: "standard",
            numbered_headings: false,
            h1_rule: false,
        },
    }
}

/// Builds the Typst preamble (page setup, typography, helpers, optional header & TOC).
pub fn build_preamble(opts: &PdfOptions, meta: &DocMeta) -> String {
    let p = palette_for(&opts.template);
    let paper = "a4";
    // Publication-grade margins keep CJK measure around 34-39 chars per line on A4.
    let (mx, my) = ("2.8cm", "3.0cm");

    let escaped_title = escape_string(&meta.title);
    let header_block = if opts.header_footer {
        let title_expr = if meta.title.is_empty() {
            String::new()
        } else {
            format!(
                r#"block(width: 100%, below: 6pt, inset: (bottom: 5pt), stroke: (bottom: 0.35pt + rgb("{border}")), align(right)[#"{escaped_title}"])"#,
                border = p.border,
                escaped_title = escaped_title,
            )
        };
        let footer_expr = if p.footer_style == "book" {
            r#"align(center)[— #counter(page).display("1") —]"#
        } else {
            r#"align(center)[#counter(page).display("1 / 1", both: true)]"#
        };
        format!(
            r#"  header: context {{
    if counter(page).get().first() > 1 {{
      set text(size: 8pt, fill: rgb("{muted}"), tracking: 0.02em)
      {title_expr}
    }}
  }},
  footer: context {{
    set text(size: 8.2pt, fill: rgb("{muted}"), number-width: "tabular")
    {footer_expr}
  }},"#,
            muted = p.muted,
            title_expr = title_expr,
            footer_expr = footer_expr,
        )
    } else {
        String::from("  header: none,\n  footer: none,")
    };

    let numbered_headings = if p.numbered_headings {
        r#"set heading(numbering: "1.1 ")"#
    } else {
        "set heading(numbering: none)"
    };

    let h1_show = if p.h1_rule {
        format!(
            r##"#show heading.where(level: 1): it => block(
  width: 100%,
  above: 2.8em,
  below: 1.15em,
  sticky: true,
  inset: (bottom: 0.42em),
  stroke: (bottom: 0.55pt + rgb("{border}")),
  text(font: {heading_font}, size: 1.52em, weight: "bold", fill: rgb("{heading_ink}"), it),
)"##,
            border = p.border,
            heading_font = p.heading_font,
            heading_ink = p.heading_ink,
        )
    } else {
        String::from(
            r##"#show heading.where(level: 1): set text(size: 1.52em, weight: "bold")
#show heading.where(level: 1): set block(above: 2.8em, below: 1.1em)"##,
        )
    };

    let mut out = format!(
        r##"#set document(title: "{escaped_title}")
#set page(
  paper: "{paper}",
  margin: (x: {mx}, y: {my}),
{header_block}
)
#set text(
  font: {body_font},
  size: {font_size},
  fill: rgb("{ink}"),
  lang: "zh",
  region: "cn",
  cjk-latin-spacing: auto,
)
#set par(
  justify: true,
  leading: {leading},
  spacing: {par_spacing},
)
#{numbered_headings}

#show strong: set text(fill: rgb("{heading_ink}"), weight: "semibold")

#set list(
  indent: 0.55em,
  body-indent: 0.75em,
  spacing: 1.0em,
  marker: (
    box(baseline: -0.22em, circle(radius: 1.7pt, fill: rgb("{accent}").transparentize(20%))),
    box(baseline: -0.22em, circle(radius: 1.7pt, stroke: 0.7pt + rgb("{muted}"))),
    box(baseline: -0.22em, rect(width: 3pt, height: 3pt, fill: rgb("{muted}"))),
  ),
)
#show list: set block(above: 1.25em, below: 1.5em)
#set enum(
  indent: 0.55em,
  body-indent: 0.75em,
  spacing: 1.0em,
  numbering: n => text(fill: rgb("{muted}"), weight: "medium", number-width: "tabular")[#n.],
)
#show enum: set block(above: 1.25em, below: 1.5em)

#show heading: set text(font: {heading_font}, fill: rgb("{heading_ink}"))
#show heading: set block(sticky: true)
#show heading: set par(justify: false, leading: 0.55em)
{h1_show}
#show heading.where(level: 2): set text(size: 1.26em, weight: "bold")
#show heading.where(level: 2): set block(above: 2.6em, below: 1.05em)
#show heading.where(level: 3): set text(size: 1.1em, weight: "semibold")
#show heading.where(level: 3): set block(above: 1.95em, below: 0.8em)
#show heading.where(level: 4): set text(size: 1.0em, weight: "semibold", fill: rgb("{muted}"))
#show heading.where(level: 4): set block(above: 1.5em, below: 0.65em)

#show link: it => text(
  fill: rgb("{accent}"),
  underline(offset: 2.4pt, stroke: 0.45pt + rgb("{accent}").transparentize(48%), it),
)

#show raw.where(block: false): it => box(
  fill: rgb("{surface}"),
  stroke: 0.4pt + rgb("{border}"),
  inset: (x: 3.5pt, y: 1.5pt),
  outset: (y: 1pt),
  radius: 3pt,
  text(font: {mono_font}, size: 0.85em, fill: rgb("{heading_ink}"), it),
)

#show raw.where(block: true): it => block(
  width: 100%,
  above: 1.2em,
  below: 1.2em,
  fill: rgb("{surface}"),
  stroke: 0.55pt + rgb("{border}"),
  inset: (x: 13pt, y: 11pt),
  radius: 5pt,
  breakable: true,
  [
    #if it.lang != none and it.lang != "" [
      #block(width: 100%, below: 0.35em, align(right, text(font: {mono_font}, size: 7.2pt, fill: rgb("{muted}"), upper(it.lang))))
    ]
    #set par(leading: 0.65em, justify: false)
    #text(font: {mono_font}, size: 0.83em, fill: rgb("{heading_ink}"), it)
  ],
)

#set table(
  stroke: (x, y) => (
    top: if y == 0 {{ 1.1pt + rgb("{heading_ink}") }} else if y == 1 {{ 0.65pt + rgb("{border}") }} else {{ 0.35pt + rgb("{border}").transparentize(30%) }},
    bottom: 0.7pt + rgb("{border}"),
    left: none,
    right: none,
  ),
  inset: (x: 10pt, y: 7.5pt),
  fill: (x, y) => if y == 0 {{ rgb("{surface}") }} else {{ none }},
)
#show table: set block(above: 1.25em, below: 1.25em)
#show table: set text(size: 0.92em)
#show table: set par(leading: 0.78em, justify: false)
#show table.cell.where(y: 0): set text(weight: "semibold", fill: rgb("{heading_ink}"))

#let hylo-quote(body) = block(
  width: 100%,
  above: 1.55em,
  below: 1.55em,
  fill: rgb("{quote_bg}"),
  inset: (left: 16pt, right: 16pt, top: 12pt, bottom: 12pt),
  radius: (right: 4pt),
  stroke: (left: 2.2pt + rgb("{accent}").transparentize(15%), rest: none),
  [
    #set par(leading: 1.08em, spacing: 1.0em)
    #text(font: {quote_font}, fill: rgb("{quote_ink}"), body)
  ],
)
#let hylo-mark(body) = highlight(fill: rgb("{mark_bg}"), extent: 1.8pt, radius: 2pt, body)
#let hylo-tag(label) = box(
  fill: rgb("{surface}"),
  stroke: 0.45pt + rgb("{border}"),
  inset: (x: 5.5pt, y: 1.8pt),
  outset: (y: 1pt),
  radius: 99pt,
  text(size: 0.79em, fill: rgb("{muted}"), cjk-latin-spacing: none, label),
)
#let hylo-wikilink(label) = underline(offset: 2.4pt, stroke: 0.55pt + rgb("{muted}").transparentize(35%), label)
#let hylo-check(done) = box(
  width: 0.82em,
  height: 0.82em,
  baseline: 0.1em,
  radius: 2pt,
  fill: if done {{ rgb("{accent}") }} else {{ none }},
  stroke: 0.85pt + if done {{ rgb("{accent}") }} else {{ rgb("{muted}") }},
  align(center + horizon, if done {{ text(size: 0.65em, weight: "bold", fill: white)[✓] }} else {{ none }}),
)
#let hylo-hr() = block(
  above: 1.6em,
  below: 1.6em,
  align(center, line(length: 100%, stroke: 0.5pt + rgb("{border}"))),
)
#let hylo-image(path, caption: none) = block(
  width: 100%,
  above: 1.45em,
  below: 1.65em,
  breakable: false,
  align(center)[
    #layout(avail => {{
      let img = image(path)
      let dims = measure(img, width: avail.width)
      let max-h = 15cm
      if dims.height > max-h {{
        box(radius: 4pt, clip: true, image(path, height: max-h, fit: "contain"))
      }} else {{
        box(radius: 4pt, clip: true, img)
      }}
    }})
    #if caption != none [
      #v(0.45em)
      #text(size: 0.85em, fill: rgb("{muted}"), caption)
    ]
  ],
)
#let hylo-mindmap(path) = block(
  width: 100%,
  above: 1.5em,
  below: 1.7em,
  breakable: false,
  align(center, image(path, width: 100%)),
)
#let hylo-footnote(label, body) = block(
  width: 100%,
  above: 0.5em,
  below: 0.5em,
  inset: (left: 1.2em),
  [
    #set text(size: 0.86em, fill: rgb("{muted}"))
    #set par(leading: 0.85em)
    #h(-1.2em)#text(weight: "semibold", fill: rgb("{heading_ink}"))[[#label]] #body
  ],
)
#let hylo-embed(url, title, desc, site, thumb: none) = {{
  show link: it => it
  block(
    width: 100%,
    above: 0.7em,
    below: 0.7em,
    fill: rgb("{surface}"),
    stroke: 0.5pt + rgb("{border}"),
    inset: 10pt,
    radius: 8pt,
    breakable: false,
    link(url, if thumb != none {{
      grid(
        columns: (106pt, 1fr),
        column-gutter: 12pt,
        align: (center + horizon, left + horizon),
        box(width: 106pt, height: 64pt, radius: 5pt, clip: true, image(thumb, width: 106pt, height: 64pt, fit: "cover")),
        [
          #set par(leading: 0.55em, spacing: 0.42em, justify: false)
          #text(size: 0.94em, weight: "semibold", fill: rgb("{heading_ink}"), title)
          #if desc != "" [
            \ #text(size: 0.83em, fill: rgb("{muted}"), desc)
          ]
          #if site != "" [
            \ #text(size: 0.76em, fill: rgb("{muted}").lighten(15%), site)
          ]
        ],
      )
    }} else {{
      [
        #set par(leading: 0.55em, spacing: 0.42em, justify: false)
        #text(size: 0.94em, weight: "semibold", fill: rgb("{heading_ink}"), title)
        #if desc != "" [
          \ #text(size: 0.83em, fill: rgb("{muted}"), desc)
        ]
        #if site != "" [
          \ #text(size: 0.76em, fill: rgb("{muted}").lighten(15%), site)
        ]
      ]
    }}),
  )
}}
#let hylo-embed-row(items) = {{
  show link: it => it
  let n = items.len()
  let cols = if n == 2 {{ (1fr, 1fr) }} else {{ (1fr, 1fr, 1fr) }}
  let card(item, h: auto) = block(
    width: 100%,
    height: h,
    fill: rgb("{surface}"),
    stroke: 0.5pt + rgb("{border}"),
    radius: 8pt,
    clip: true,
    link(item.url, stack(
      dir: ttb,
      if item.thumb != none {{
        image(item.thumb, width: 100%, height: 84pt, fit: "cover")
      }},
      block(width: 100%, inset: (x: 9pt, y: 8pt), grid(
        columns: (1fr,),
        rows: (auto, auto, auto),
        row-gutter: 4pt,
        [
          #set par(leading: 0.55em, spacing: 0pt, justify: false)
          #text(size: 0.9em, weight: "semibold", fill: rgb("{heading_ink}"), item.title)
        ],
        if item.desc != "" [
          #set par(leading: 0.55em, spacing: 0pt, justify: false)
          #text(size: 0.8em, fill: rgb("{muted}"), item.desc)
        ],
        if item.site != "" [
          #text(size: 0.75em, fill: rgb("{muted}").lighten(15%), item.site)
        ],
      )),
    )),
  )
  block(
    width: 100%,
    above: 0.7em,
    below: 0.7em,
    breakable: false,
    layout(avail => {{
      let col-count = if n == 2 {{ 2 }} else {{ 3 }}
      let col-w = (avail.width - 8pt * (col-count - 1)) / col-count
      let max-h = calc.max(..items.map(it => measure(card(it), width: col-w).height))
      grid(
        columns: cols,
        gutter: 8pt,
        ..items.map(it => card(it, h: max-h)),
      )
    }}),
  )
}}
#let hylo-choices(items) = block(
  width: 100%,
  above: 1.0em,
  below: 1.2em,
  fill: rgb("{surface}"),
  stroke: 0.5pt + rgb("{border}"),
  inset: (x: 10pt, y: 4pt),
  radius: 8pt,
  breakable: false,
  stack(
    dir: ttb,
    ..items.enumerate().map(((i, item)) => block(
      width: 100%,
      inset: (x: 4pt, y: 7pt),
      stroke: if i > 0 {{ (top: 0.45pt + rgb("{border}"), rest: none) }} else {{ none }},
      [
        #set par(leading: 0.65em, justify: false)
        #if item.multi {{
          hylo-check(item.checked)
        }} else {{
          text(fill: rgb("{muted}"), size: 0.9em)[›]
        }}
        #h(0.6em)
        #text(size: 0.92em, fill: rgb("{ink}"), item.label)
      ],
    )),
  ),
)
#let hylo-card(title, body) = block(
  width: 100%,
  above: 1.15em,
  below: 1.15em,
  fill: rgb("{surface}"),
  stroke: 0.55pt + rgb("{border}"),
  inset: (x: 13pt, y: 10pt),
  radius: 6pt,
  breakable: false,
  [
    #if title != "" [ #text(weight: "semibold", size: 0.86em, tracking: 0.04em, fill: rgb("{accent}"), title) #v(0.4em) ]
    #set par(leading: 0.85em)
    #text(size: 0.9em, fill: rgb("{muted}"), body)
  ],
)
"##,
        escaped_title = escaped_title,
        paper = paper,
        mx = mx,
        my = my,
        header_block = header_block,
        body_font = p.body_font,
        font_size = p.font_size,
        ink = p.ink,
        leading = p.leading,
        par_spacing = p.par_spacing,
        numbered_headings = numbered_headings,
        heading_ink = p.heading_ink,
        accent = p.accent,
        muted = p.muted,
        heading_font = p.heading_font,
        h1_show = h1_show,
        surface = p.surface,
        border = p.border,
        mono_font = p.mono_font,
        quote_bg = p.quote_bg,
        quote_font = p.quote_font,
        quote_ink = p.quote_ink,
        mark_bg = p.mark_bg,
    );

    if opts.cover && (!meta.title.is_empty() || !meta.date.is_empty() || !meta.tags.is_empty()) {
        out.push_str(&build_cover(&p, meta));
    }

    if opts.toc {
        out.push_str(&format!(
            r##"
#block(
  width: 100%,
  above: 0.4em,
  below: 1.8em,
  fill: rgb("{surface}"),
  stroke: 0.5pt + rgb("{border}"),
  inset: (x: 15pt, y: 12pt),
  radius: 6pt,
)[
  #show heading: it => block(above: 0pt, below: 0.7em, text(size: 0.92em, weight: "semibold", tracking: 0.06em, fill: rgb("{muted}"), it.body))
  #set text(size: 0.92em)
  #outline(indent: 1.4em)
]
"##,
            surface = p.surface,
            border = p.border,
            muted = p.muted,
        ));
    }

    out
}

fn build_cover(p: &Palette, meta: &DocMeta) -> String {
    let mut meta_parts = Vec::new();
    if !meta.date.is_empty() {
        meta_parts.push(format!("#\"{}\"", escape_string(&meta.date)));
    }
    for tag in &meta.tags {
        let label = if tag.starts_with('#') {
            tag.clone()
        } else {
            format!("#{tag}")
        };
        meta_parts.push(format!("#hylo-tag(\"{}\")", escape_string(&label)));
    }
    let meta_row = meta_parts.join(" #h(0.55em) ");

    match p.cover_style {
        "book" => {
            let mut s = String::from("\n#block(below: 2.6em)[\n  #align(center)[\n");
            s.push_str(&format!(
                "    #rotate(45deg, rect(width: 5pt, height: 5pt, fill: rgb(\"{accent}\").transparentize(20%)))\n    #v(0.8em)\n",
                accent = p.accent
            ));
            if !meta.title.is_empty() {
                s.push_str(&format!(
                    "    #par(leading: 0.48em, justify: false)[#text(font: {heading_font}, size: 2.1em, weight: \"bold\", fill: rgb(\"{heading_ink}\"))[#\"{title}\"]]\n",
                    heading_font = p.heading_font,
                    heading_ink = p.heading_ink,
                    title = escape_string(&meta.title),
                ));
            }
            if !meta_row.is_empty() {
                s.push_str(&format!(
                    "    #v(0.7em)\n    #set text(size: 0.86em, fill: rgb(\"{muted}\"))\n    {meta_row}\n",
                    muted = p.muted,
                ));
            }
            s.push_str(&format!(
                "    #v(1.1em)\n    #line(length: 44pt, stroke: 0.8pt + rgb(\"{accent}\").transparentize(35%))\n  ]\n]\n",
                accent = p.accent
            ));
            s
        }
        "technical" => {
            let mut s = String::from("\n#block(below: 2.2em)[\n");
            if !meta.title.is_empty() {
                s.push_str(&format!(
                    "  #par(leading: 0.45em, justify: false)[#text(font: {heading_font}, size: 2.0em, weight: \"bold\", fill: rgb(\"{heading_ink}\"))[#\"{title}\"]]\n",
                    heading_font = p.heading_font,
                    heading_ink = p.heading_ink,
                    title = escape_string(&meta.title),
                ));
            }
            if !meta_row.is_empty() {
                s.push_str(&format!(
                    "  #v(0.6em)\n  #set text(size: 0.86em, fill: rgb(\"{muted}\"))\n  {meta_row}\n",
                    muted = p.muted,
                ));
            }
            s.push_str(&format!(
                "  #v(1.0em)\n  #stack(dir: ltr, line(length: 42pt, stroke: 1.8pt + rgb(\"{accent}\")), line(length: 100% - 42pt, stroke: 0.55pt + rgb(\"{border}\")))\n]\n",
                accent = p.accent,
                border = p.border,
            ));
            s
        }
        _ => {
            // "clean"
            let mut s = String::from("\n#block(below: 2.4em)[\n");
            s.push_str(&format!(
                "  #line(length: 26pt, stroke: 2.2pt + rgb(\"{accent}\"))\n  #v(0.75em)\n",
                accent = p.accent
            ));
            if !meta.title.is_empty() {
                s.push_str(&format!(
                    "  #par(leading: 0.46em, justify: false)[#text(font: {heading_font}, size: 2.05em, weight: \"bold\", fill: rgb(\"{heading_ink}\"))[#\"{title}\"]]\n",
                    heading_font = p.heading_font,
                    heading_ink = p.heading_ink,
                    title = escape_string(&meta.title),
                ));
            }
            if !meta_row.is_empty() {
                s.push_str(&format!(
                    "  #v(0.65em)\n  #set text(size: 0.86em, fill: rgb(\"{muted}\"))\n  {meta_row}\n",
                    muted = p.muted,
                ));
            }
            s.push_str(&format!(
                "  #v(1.1em)\n  #line(length: 100%, stroke: 0.5pt + rgb(\"{border}\"))\n]\n",
                border = p.border,
            ));
            s
        }
    }
}
