use super::CardsOptions;

struct CardPalette {
    bg: &'static str,
    surface: &'static str,
    fg: &'static str,
    body: &'static str,
    muted: &'static str,
    border: &'static str,
    line: &'static str,
    default_accent: &'static str,
    mark_bg: &'static str,
}

fn palette_for(theme: &str) -> CardPalette {
    match theme {
        "dark" => CardPalette {
            bg: "#202124",
            surface: "#2B2C30",
            fg: "#F4F5F7",
            body: "#DCDEE3",
            muted: "#9A9DA6",
            border: "#36383E",
            line: "#3A3C42",
            default_accent: "#7B86E8",
            mark_bg: "#5A4E22",
        },
        _ => CardPalette {
            bg: "#FFFFFF",
            surface: "#F2F2F4",
            fg: "#17181B",
            body: "#3E3F46",
            muted: "#696B75",
            border: "#E6E7EA",
            line: "#E2E3E7",
            default_accent: "#5E6AD2",
            mark_bg: "#FEF08A",
        },
    }
}

fn sanitize_hex_color(raw: Option<&str>, fallback: &str) -> String {
    let Some(s) = raw.map(str::trim) else {
        return fallback.to_string();
    };
    let hex = s.strip_prefix('#').unwrap_or(s);
    if (hex.len() == 6 || hex.len() == 3) && hex.bytes().all(|b| b.is_ascii_hexdigit()) {
        format!("#{hex}")
    } else {
        fallback.to_string()
    }
}

pub fn hero_height_pt(ratio: &str) -> &'static str {
    match ratio {
        "1:1" => "172pt",
        "16:9" => "142pt",
        _ => "208pt",
    }
}

pub fn build_cards_preamble(opts: &CardsOptions) -> String {
    let p = palette_for(&opts.theme);
    let accent = sanitize_hex_color(opts.accent.as_deref(), p.default_accent);

    // 1pt == 1 logical CSS px on the 396x528 / 396x396 / 560x315 card canvases (3x -> 1188px).
    let (width, height, is_auto) = match opts.ratio.as_str() {
        "1:1" => ("396pt", "396pt", false),
        "16:9" => ("560pt", "315pt", false),
        "auto" => ("396pt", "auto", true),
        _ => ("396pt", "528pt", false),
    };

    let body_font = r#"("Inter", "SF Pro Text", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei")"#;
    let heading_font = r#"("Inter", "SF Pro Display", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei")"#;
    let quote_serif = r#"("Georgia", "New Computer Modern", "Songti SC", "Noto Serif CJK SC", "SimSun")"#;
    let mono_font = r#"("JetBrains Mono", "SF Mono", "Menlo", "Consolas", "PingFang SC", "Microsoft YaHei")"#;

    let v_align_cover = if is_auto { "top" } else { "horizon" };
    let cover_height = if is_auto { "auto" } else { "100%" };

    format!(
        r##"#set page(
  width: {width},
  height: {height},
  fill: rgb("{bg}"),
  margin: (top: 22pt, left: 22pt, right: 22pt, bottom: 46pt),
  footer-descent: 14pt,
  footer: context {{
    let total = counter(page).final().first()
    set text(font: {body_font}, size: 10.5pt, fill: rgb("{muted}"), number-width: "tabular")
    grid(
      columns: (1fr, auto),
      align: (left + horizon, right + horizon),
      grid(
        columns: (auto, auto),
        column-gutter: 5pt,
        align: left + horizon,
        image("/brand/logo.png", width: 16pt, height: 16pt, fit: "contain"),
        text(size: 10pt, tracking: 0.16em, fill: rgb("{muted}").transparentize(35%))[HYLO],
      ),
      if total > 1 {{
        text(size: 10.5pt, fill: rgb("{muted}").transparentize(28%))[#counter(page).display("1 / 1", both: true)]
      }},
    )
  }},
)

#set text(
  font: {body_font},
  size: 15pt,
  fill: rgb("{body}"),
  lang: "zh",
  region: "cn",
  cjk-latin-spacing: auto,
)
#set par(
  justify: false,
  leading: 0.90em,
  spacing: 16pt,
)
#set heading(numbering: none)

#show strong: set text(fill: rgb("{fg}"), weight: "semibold")

#set list(
  indent: 0.25em,
  body-indent: 0.6em,
  spacing: 9pt,
  marker: (
    box(baseline: -0.22em, circle(radius: 1.9pt, fill: rgb("{muted}"))),
    box(baseline: -0.22em, circle(radius: 1.8pt, stroke: 0.75pt + rgb("{muted}"))),
  ),
)
#show list: set block(above: 12pt, below: 14pt)
#set enum(
  indent: 0.25em,
  body-indent: 0.6em,
  spacing: 9pt,
  numbering: n => text(fill: rgb("{muted}"), number-width: "tabular")[#n.],
)
#show enum: set block(above: 12pt, below: 14pt)

#show heading: set text(font: {heading_font}, fill: rgb("{fg}"), weight: "semibold")
#show heading: set block(sticky: true, above: 16pt, below: 12pt)
#show heading: set par(leading: 0.68em)
#show heading.where(level: 1): set text(size: 19pt, weight: "semibold")
#show heading.where(level: 1): set par(leading: 0.63em)
#show heading.where(level: 2): set text(size: 16.5pt, weight: "semibold")
#show heading.where(level: 3): set text(size: 15.5pt, weight: "semibold")
#show heading.where(level: 4): set text(size: 14pt, weight: "semibold", fill: rgb("{muted}"))

#show link: it => text(fill: rgb("{body}"), it)

#show raw.where(block: false): it => box(
  fill: rgb("{surface}"),
  inset: (x: 4.5pt, y: 1.2pt),
  outset: (y: 1pt),
  radius: 4pt,
  text(font: {mono_font}, size: 0.86em, fill: rgb("{fg}"), it),
)

#show raw.where(block: true): it => block(
  width: 100%,
  above: 12pt,
  below: 14pt,
  fill: rgb("{surface}"),
  stroke: 1pt + rgb("{border}"),
  inset: (x: 12pt, y: 10pt),
  radius: 8pt,
  breakable: true,
  [
    #set par(leading: 0.78em, justify: false)
    #text(font: {mono_font}, size: 12pt, fill: rgb("{fg}"), it)
  ],
)

#set table(
  stroke: (x, y) => (
    top: if y == 0 {{ 1pt + rgb("{fg}") }} else {{ 0.5pt + rgb("{border}") }},
    bottom: 0.75pt + rgb("{border}"),
    left: none,
    right: none,
  ),
  inset: (x: 8pt, y: 6pt),
  fill: (x, y) => if y == 0 {{ rgb("{surface}") }} else {{ none }},
)
#show table: set block(above: 12pt, below: 14pt)
#show table: set text(size: 13pt)
#show table.cell.where(y: 0): set text(weight: "semibold", fill: rgb("{fg}"))

#let hylo-quote(body) = block(
  width: 100%,
  above: 12pt,
  below: 14pt,
  inset: (left: 12pt, top: 2pt, bottom: 2pt),
  stroke: (left: 2.5pt + rgb("{accent}"), rest: none),
  text(fill: rgb("{muted}"), body),
)
#let hylo-mark(body) = highlight(fill: rgb("{mark_bg}"), extent: 1pt, radius: 4pt, body)
#let hylo-tag(label) = box(
  fill: rgb("{surface}"),
  stroke: 0.75pt + rgb("{border}"),
  inset: (x: 6pt, y: 1.5pt),
  outset: (y: 1pt),
  radius: 99pt,
  text(size: 0.8em, fill: rgb("{muted}"), cjk-latin-spacing: none, label),
)
#let hylo-wikilink(label) = label
#let hylo-check(done) = box(
  width: 0.82em,
  height: 0.82em,
  baseline: 0.1em,
  radius: 2.5pt,
  fill: if done {{ rgb("{accent}") }} else {{ none }},
  stroke: 0.9pt + if done {{ rgb("{accent}") }} else {{ rgb("{muted}") }},
  align(center + horizon, if done {{ text(size: 0.65em, weight: "bold", fill: white)[✓] }} else {{ none }}),
)
#let hylo-hr() = block(
  above: 8pt,
  below: 8pt,
  line(length: 100%, stroke: 0.75pt + rgb("{line}")),
)
#let hylo-media-cell(path, w: 100%, h: 100%) = box(
  width: w,
  height: h,
  radius: 4pt,
  clip: true,
  fill: rgb("{surface}"),
  stroke: 0.75pt + rgb("{line}"),
  image(path, width: 100%, height: 100%, fit: "cover"),
)
#let hylo-media-hero(path, height, caption: none) = block(
  width: 100%,
  above: 0pt,
  below: 10pt,
  breakable: false,
  [
    #pad(x: -22pt, top: -22pt, bottom: 0pt, box(
      width: 100%,
      height: height,
      clip: true,
      fill: rgb("{surface}"),
      stroke: (bottom: 0.75pt + rgb("{line}"), rest: none),
      image(path, width: 100%, height: 100%, fit: "cover"),
    ))
    #if caption != none [
      #v(6pt)
      #text(size: 11pt, fill: rgb("{muted}"), caption)
    ]
  ],
)
#let hylo-media-inline(path, caption: none) = block(
  width: 100%,
  above: 0pt,
  below: 10pt,
  breakable: false,
  [
    #hylo-media-cell(path, h: 182pt)
    #if caption != none [
      #v(6pt)
      #text(size: 11pt, fill: rgb("{muted}"), caption)
    ]
  ],
)
#let hylo-media-gallery(path, caption: none) = block(
  width: 100%,
  height: 100%,
  above: 0pt,
  below: 0pt,
  breakable: false,
  if caption != none {{
    grid(
      columns: (1fr,),
      rows: (1fr, auto),
      row-gutter: 6pt,
      hylo-media-cell(path),
      text(size: 11pt, fill: rgb("{muted}"), caption),
    )
  }} else {{
    hylo-media-cell(path)
  }},
)
#let hylo-media-grid(paths, gallery: false) = {{
  let n = paths.len()
  let h = if gallery {{ 100% }} else {{ auto }}
  block(
    width: 100%,
    height: h,
    above: 0pt,
    below: if gallery {{ 0pt }} else {{ 10pt }},
    breakable: false,
    if n == 2 {{
      grid(
        columns: (1fr, 1fr),
        rows: if gallery {{ (1fr,) }} else {{ (168pt,) }},
        gutter: 5pt,
        hylo-media-cell(paths.at(0)),
        hylo-media-cell(paths.at(1)),
      )
    }} else if n == 3 {{
      grid(
        columns: (1fr, 1fr),
        rows: if gallery {{ (1.25fr, 1fr) }} else {{ (116pt, 92pt) }},
        gutter: 5pt,
        grid.cell(colspan: 2, hylo-media-cell(paths.at(0))),
        hylo-media-cell(paths.at(1)),
        hylo-media-cell(paths.at(2)),
      )
    }} else {{
      grid(
        columns: (1fr, 1fr),
        rows: if gallery {{ (1fr, 1fr) }} else {{ (98pt, 98pt) }},
        gutter: 5pt,
        hylo-media-cell(paths.at(0)),
        hylo-media-cell(paths.at(1)),
        hylo-media-cell(paths.at(2)),
        hylo-media-cell(paths.at(3)),
      )
    }},
  )
}}
#let hylo-image(path, caption: none) = hylo-media-inline(path, caption: caption)
#let hylo-mindmap(path) = block(
  width: 100%,
  above: 0pt,
  below: 10pt,
  breakable: false,
  align(center, image(path, width: 100%)),
)
#let hylo-footnote(label, body) = block(
  width: 100%,
  above: 4pt,
  below: 4pt,
  inset: (left: 1.1em),
  [
    #set text(size: 12pt, fill: rgb("{muted}"))
    #h(-1.1em)#text(weight: "semibold", fill: rgb("{fg}"))[[#label]] #body
  ],
)
#let hylo-embed(url, title, desc, site, thumb: none) = {{
  show link: it => it
  block(
    width: 100%,
    above: 12pt,
    below: 14pt,
    fill: rgb("{surface}"),
    inset: (top: 10pt, right: 12pt, bottom: 10pt, left: 10pt),
    radius: 10pt,
    breakable: false,
    link(url, if thumb != none {{
      grid(
        columns: (106pt, 1fr),
        column-gutter: 12pt,
        align: (center + horizon, left + horizon),
        box(width: 106pt, height: 84pt, radius: 6pt, clip: true, image(thumb, width: 106pt, height: 84pt, fit: "cover")),
        grid(
          columns: (1fr,),
          rows: (auto, auto, auto),
          row-gutter: 5pt,
          [
            #set par(leading: 0.65em, spacing: 0pt)
            #text(size: 13pt, weight: "semibold", fill: rgb("{fg}"), title)
          ],
          if desc != "" [
            #set par(leading: 0.62em, spacing: 0pt)
            #text(size: 12pt, fill: rgb("{muted}"), desc)
          ],
          if site != "" [
            #text(size: 12pt, fill: rgb("{muted}"), site)
          ],
        ),
      )
    }} else {{
      block(width: 100%, [
        #set par(leading: 0.62em, spacing: 5pt)
        #text(size: 13pt, weight: "semibold", fill: rgb("{fg}"), title)
        #if desc != "" [ \ #text(size: 12pt, fill: rgb("{muted}"), desc) ]
        #if site != "" [ \ #text(size: 12pt, fill: rgb("{muted}"), site) ]
      ])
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
    radius: 10pt,
    clip: true,
    link(item.url, stack(
      dir: ttb,
      if item.thumb != none {{
        image(item.thumb, width: 100%, height: 92pt, fit: "cover")
      }},
      block(width: 100%, inset: (x: 10pt, y: 9pt), grid(
        columns: (1fr,),
        rows: (auto, auto, auto),
        row-gutter: 4pt,
        [
          #set par(leading: 0.6em, spacing: 0pt)
          #text(size: 12.5pt, weight: "semibold", fill: rgb("{fg}"), item.title)
        ],
        if item.desc != "" [
          #set par(leading: 0.58em, spacing: 0pt)
          #text(size: 11pt, fill: rgb("{muted}"), item.desc)
        ],
        if item.site != "" [
          #text(size: 11pt, fill: rgb("{muted}"), item.site)
        ],
      )),
    )),
  )
  block(
    width: 100%,
    above: 12pt,
    below: 14pt,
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
  above: 12pt,
  below: 14pt,
  fill: rgb("{surface}"),
  stroke: 0.75pt + rgb("{border}"),
  inset: (x: 10pt, y: 4pt),
  radius: 8pt,
  breakable: false,
  stack(
    dir: ttb,
    ..items.enumerate().map(((i, item)) => block(
      width: 100%,
      inset: (x: 3pt, y: 6pt),
      stroke: if i > 0 {{ (top: 0.5pt + rgb("{border}"), rest: none) }} else {{ none }},
      [
        #if item.multi {{ hylo-check(item.checked) }} else {{ text(fill: rgb("{muted}"), size: 13.5pt)[›] }}
        #h(0.5em)
        #text(size: 13.5pt, fill: rgb("{body}"), item.label)
      ],
    )),
  ),
)
#let hylo-card(title, body) = block(
  width: 100%,
  above: 12pt,
  below: 14pt,
  fill: rgb("{surface}"),
  stroke: 0.75pt + rgb("{border}"),
  inset: (x: 12pt, y: 10pt),
  radius: 8pt,
  breakable: false,
  [
    #if title != "" [ #text(weight: "semibold", size: 12pt, tracking: 0.04em, fill: rgb("{accent}"), title) #v(4pt) ]
    #text(size: 13pt, fill: rgb("{muted}"), body)
  ],
)
#let hylo-card-cover(body) = block(
  width: 100%,
  height: {cover_height},
  align(left + {v_align_cover})[
    #show heading.where(level: 1): set text(size: 24pt, weight: "semibold")
    #show heading.where(level: 1): set par(leading: 0.58em)
    #body
  ],
)
#let hylo-card-quote(body) = block(
  width: 100%,
  height: {cover_height},
  align(left + {v_align_cover})[
    #text(font: {quote_serif}, size: 48pt, fill: rgb("{accent}").transparentize(55%))[“]
    #v(-14pt)
    #set text(size: 17pt, fill: rgb("{fg}"))
    #set par(leading: 0.88em)
    #body
  ],
)
#let hylo-card-empty(msg) = text(size: 13pt, style: "italic", fill: rgb("{muted}"), msg)
"##,
        width = width,
        height = height,
        bg = p.bg,
        body_font = body_font,
        muted = p.muted,
        body = p.body,
        fg = p.fg,
        heading_font = heading_font,
        accent = accent,
        surface = p.surface,
        mono_font = mono_font,
        border = p.border,
        line = p.line,
        mark_bg = p.mark_bg,
        cover_height = cover_height,
        v_align_cover = v_align_cover,
        quote_serif = quote_serif,
    )
}
