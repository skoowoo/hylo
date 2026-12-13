// Parses a Hylo ```mindmap fence (same outline rules as editor/src/cm-live/fence-card/mindmap-tree.js)
// and renders a pure vector SVG matching HyloMarkmap's orthogonal rounded-elbow design.

struct Node {
    text: String,
    children: Vec<Node>,
}

struct LayoutNode {
    lines: Vec<String>,
    depth: usize,
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    subtree_h: f32,
    children: Vec<LayoutNode>,
}

struct MindmapStyle {
    font_family: &'static str,
    bg: &'static str,
    border: &'static str,
    root_bg: &'static str,
    root_fg: &'static str,
    l1_bg: &'static str,
    l1_fg: &'static str,
    leaf_fg: &'static str,
    deep_fg: &'static str,
    link_stroke: &'static str,
}

fn style_for(template: &str) -> MindmapStyle {
    // Follows DESIGN.md: root sits on --surface-2 with --fg ink; nothing in a card is a solid dark block.
    match template {
        "book" => MindmapStyle {
            font_family: "Georgia, Songti SC, STSong, Noto Serif CJK SC, SimSun, serif",
            bg: "#F8F4ED",
            border: "#E8E0D4",
            root_bg: "#E8DFD1",
            root_fg: "#1A140F",
            l1_bg: "#EFE8DC",
            l1_fg: "#2B241D",
            leaf_fg: "#3E342B",
            deep_fg: "#6F6357",
            link_stroke: "#C2B6A6",
        },
        "technical" => MindmapStyle {
            font_family: "Inter, SF Pro Text, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif",
            bg: "#F6F8FA",
            border: "#E1E6EC",
            root_bg: "#E2E8F0",
            root_fg: "#0F172A",
            l1_bg: "#EAEFF5",
            l1_fg: "#1E293B",
            leaf_fg: "#334155",
            deep_fg: "#64748B",
            link_stroke: "#B8C2CF",
        },
        _ => MindmapStyle {
            font_family: "Inter, SF Pro Text, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif",
            bg: "#F5F6F8",
            border: "#E8EAEE",
            root_bg: "#E4E6EB",
            root_fg: "#14161A",
            l1_bg: "#ECEEF2",
            l1_fg: "#1F2329",
            leaf_fg: "#3B4049",
            deep_fg: "#6C7380",
            link_stroke: "#B8BFC9",
        },
    }
}

pub fn render_mindmap_svg(source: &str, template: &str) -> Option<String> {
    let root = parse_outline(source)?;
    let st = style_for(template);

    let mut layout = measure(&root, 0);
    let pad_x = 32.0;
    let pad_y = 26.0;
    place(&mut layout, 0.0, 0.0);

    let (content_w, content_h) = bounds(&layout);
    let width = (content_w + pad_x * 2.0).max(520.0);
    let height = (content_h + pad_y * 2.0).max(120.0);
    // Center the tree inside the full-width card just like HyloMarkmap.fit().
    let offset_x = (width - content_w) * 0.5;
    let offset_y = (height - content_h) * 0.5;
    shift(&mut layout, offset_x, offset_y);

    let mut svg = String::with_capacity(4096);
    svg.push_str(&format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:.1} {height:.1}" width="{width:.1}" height="{height:.1}">"#
    ));
    svg.push_str(&format!(
        r#"<rect x="0.5" y="0.5" width="{:.1}" height="{:.1}" rx="12" fill="{}" stroke="{}" stroke-width="0.8"/>"#,
        width - 1.0,
        height - 1.0,
        st.bg,
        st.border
    ));

    draw_links(&layout, &st, &mut svg);
    draw_nodes(&layout, &st, &mut svg);
    svg.push_str("</svg>");
    Some(svg)
}

fn parse_outline(source: &str) -> Option<Node> {
    struct Entry {
        level: usize,
        indent: isize,
        heading: bool,
        node: Node,
    }

    let mut stack = vec![Entry {
        level: 0,
        indent: -1,
        heading: true,
        node: Node {
            text: String::new(),
            children: Vec::new(),
        },
    }];
    let mut in_fence = false;

    for raw in source.lines() {
        let trimmed = raw.trim();
        if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
            in_fence = !in_fence;
            continue;
        }
        if in_fence || trimmed.is_empty() {
            continue;
        }

        if let Some((lvl, text)) = parse_heading_line(trimmed) {
            while stack.len() > 1 && stack.last().unwrap().level >= lvl {
                let popped = stack.pop().unwrap();
                stack.last_mut().unwrap().node.children.push(popped.node);
            }
            stack.push(Entry {
                level: lvl,
                indent: -1,
                heading: true,
                node: Node {
                    text: strip_inline_md(text),
                    children: Vec::new(),
                },
            });
            continue;
        }

        if let Some((indent, text)) = parse_list_line(raw) {
            while stack.len() > 1
                && !stack.last().unwrap().heading
                && stack.last().unwrap().indent >= indent
            {
                let popped = stack.pop().unwrap();
                stack.last_mut().unwrap().node.children.push(popped.node);
            }
            stack.push(Entry {
                level: 7,
                indent,
                heading: false,
                node: Node {
                    text: strip_inline_md(text),
                    children: Vec::new(),
                },
            });
        }
    }

    while stack.len() > 1 {
        let popped = stack.pop().unwrap();
        stack.last_mut().unwrap().node.children.push(popped.node);
    }

    let mut root = stack.pop()?.node;
    if root.children.is_empty() {
        return None;
    }
    if root.children.len() == 1 {
        return Some(root.children.remove(0));
    }
    root.text = String::new();
    Some(root)
}

fn parse_heading_line(trimmed: &str) -> Option<(usize, &str)> {
    let hashes = trimmed.bytes().take_while(|&b| b == b'#').count();
    if hashes == 0 || hashes > 6 {
        return None;
    }
    let rest = trimmed[hashes..].strip_prefix(' ')?;
    let text = rest.trim().trim_end_matches('#').trim();
    Some((hashes, text))
}

fn parse_list_line(raw: &str) -> Option<(isize, &str)> {
    let mut indent = 0isize;
    let mut byte_idx = 0usize;
    for (idx, ch) in raw.char_indices() {
        match ch {
            ' ' => indent += 1,
            '\t' => indent += 4,
            _ => {
                byte_idx = idx;
                break;
            }
        }
    }
    let rest = &raw[byte_idx..];
    let after_marker = if let Some(r) = rest
        .strip_prefix("- ")
        .or_else(|| rest.strip_prefix("* "))
        .or_else(|| rest.strip_prefix("+ "))
    {
        r
    } else {
        let digits = rest.bytes().take_while(|b| b.is_ascii_digit()).count();
        if digits == 0 {
            return None;
        }
        let after_num = &rest[digits..];
        after_num
            .strip_prefix(". ")
            .or_else(|| after_num.strip_prefix(") "))?
    };

    let text = after_marker
        .strip_prefix("[ ] ")
        .or_else(|| after_marker.strip_prefix("[x] "))
        .or_else(|| after_marker.strip_prefix("[X] "))
        .unwrap_or(after_marker)
        .trim();
    Some((indent, text))
}

fn strip_inline_md(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let chars: Vec<char> = s.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        if chars[i] == '[' {
            if let Some(close) = chars[i + 1..].iter().position(|&c| c == ']') {
                let end_label = i + 1 + close;
                if end_label + 1 < chars.len() && chars[end_label + 1] == '(' {
                    if let Some(close_paren) = chars[end_label + 2..].iter().position(|&c| c == ')') {
                        for &c in &chars[i + 1..end_label] {
                            out.push(c);
                        }
                        i = end_label + 2 + close_paren + 1;
                        continue;
                    }
                }
            }
        }
        if matches!(chars[i], '`' | '*' | '~') {
            i += 1;
            continue;
        }
        out.push(chars[i]);
        i += 1;
    }
    out.trim().to_string()
}

fn font_size_for(depth: usize) -> f32 {
    match depth {
        0 => 13.8,
        1 => 12.6,
        2 => 12.0,
        _ => 11.2,
    }
}

fn pad_for(depth: usize) -> (f32, f32) {
    match depth {
        0 => (16.0, 8.0),
        1 => (11.0, 5.0),
        _ => (5.0, 2.5),
    }
}

fn measure(node: &Node, depth: usize) -> LayoutNode {
    let fs = font_size_for(depth);
    let (px, py) = pad_for(depth);
    let max_text_w = 220.0;
    let lines = wrap_text(&node.text, fs, max_text_w);
    let line_h = fs * 1.45;
    let is_synthetic = depth == 0 && node.text.is_empty();
    let (w, h) = if is_synthetic {
        (0.0, 0.0)
    } else {
        let text_w = lines
            .iter()
            .map(|l| estimate_width(l, fs))
            .fold(0.0f32, f32::max);
        (
            (text_w + px * 2.0).max(28.0),
            (lines.len().max(1) as f32) * line_h + py * 2.0,
        )
    };

    let children: Vec<LayoutNode> = node.children.iter().map(|c| measure(c, depth + 1)).collect();
    let v_gap = if depth == 0 { 18.0 } else { 9.0 };
    let children_h = if children.is_empty() {
        0.0
    } else {
        children.iter().map(|c| c.subtree_h).sum::<f32>()
            + v_gap * ((children.len() - 1) as f32)
    };
    let subtree_h = h.max(children_h);

    LayoutNode {
        lines,
        depth,
        x: 0.0,
        y: 0.0,
        w,
        h,
        subtree_h,
        children,
    }
}

fn place(node: &mut LayoutNode, x: f32, top_y: f32) {
    node.x = x;
    node.y = top_y + (node.subtree_h - node.h) * 0.5;

    if node.children.is_empty() {
        return;
    }
    let h_gap = if node.w == 0.0 {
        22.0
    } else if node.depth == 0 {
        48.0
    } else {
        44.0
    };
    let v_gap = if node.depth == 0 { 18.0 } else { 9.0 };
    let total_children_h: f32 = node.children.iter().map(|c| c.subtree_h).sum::<f32>()
        + v_gap * ((node.children.len() - 1) as f32);

    let mut cur_y = top_y + (node.subtree_h - total_children_h) * 0.5;
    let child_x = node.x + node.w + h_gap;
    for child in &mut node.children {
        place(child, child_x, cur_y);
        cur_y += child.subtree_h + v_gap;
    }
}

fn shift(node: &mut LayoutNode, dx: f32, dy: f32) {
    node.x += dx;
    node.y += dy;
    for c in &mut node.children {
        shift(c, dx, dy);
    }
}

fn bounds(node: &LayoutNode) -> (f32, f32) {
    let mut mx = node.x + node.w;
    let mut my = node.y + node.h;
    for c in &node.children {
        let (cx, cy) = bounds(c);
        mx = mx.max(cx);
        my = my.max(cy);
    }
    (mx, my)
}

/// Ported directly from editor/src/cm-live/fence-card/mindmap-view.js `elbow()`.
fn elbow(x0: f32, y0: f32, x1: f32, y1: f32, stub: f32) -> String {
    const RADIUS: f32 = 6.0;
    let tx = x0 + stub.min(((x1 - x0) * 0.5).max(0.0));
    let dy = y1 - y0;
    let sy = if dy > 0.0 {
        1.0
    } else if dy < 0.0 {
        -1.0
    } else {
        0.0
    };
    let bend = RADIUS.min(dy.abs() * 0.5);
    let r0 = bend.min(tx - x0).max(0.0);
    let r1 = bend.min(x1 - tx).max(0.0);
    format!(
        "M{x0:.1},{y0:.1}H{:.1}Q{tx:.1},{y0:.1} {tx:.1},{:.1}V{:.1}Q{tx:.1},{y1:.1} {:.1},{y1:.1}H{x1:.1}",
        tx - r0,
        y0 + sy * r0,
        y1 - sy * r1,
        tx + r1
    )
}

fn draw_links(node: &LayoutNode, st: &MindmapStyle, svg: &mut String) {
    let has_box = node.w > 0.0;
    let x0 = if has_box { node.x + node.w } else { node.x };
    let y0 = node.y + node.h * 0.5;
    let stub = if has_box { 22.0 } else { 0.0 };

    for child in &node.children {
        let x1 = child.x;
        let y1 = child.y + child.h * 0.5;
        let d = elbow(x0, y0, x1, y1, stub);
        svg.push_str(&format!(
            r#"<path d="{d}" fill="none" stroke="{}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>"#,
            st.link_stroke
        ));
        draw_links(child, st, svg);
    }
}

fn draw_nodes(node: &LayoutNode, st: &MindmapStyle, svg: &mut String) {
    if node.w > 0.0 {
        let fs = font_size_for(node.depth);
        let (px, py) = pad_for(node.depth);
        let line_h = fs * 1.45;

        match node.depth {
            0 => {
                svg.push_str(&format!(
                    r#"<rect x="{:.1}" y="{:.1}" width="{:.1}" height="{:.1}" rx="6" fill="{}"/>"#,
                    node.x, node.y, node.w, node.h, st.root_bg
                ));
            }
            1 => {
                svg.push_str(&format!(
                    r#"<rect x="{:.1}" y="{:.1}" width="{:.1}" height="{:.1}" rx="6" fill="{}"/>"#,
                    node.x, node.y, node.w, node.h, st.l1_bg
                ));
            }
            _ => {}
        }

        let (fill, weight) = match node.depth {
            0 => (st.root_fg, "600"),
            1 => (st.l1_fg, "500"),
            2 => (st.leaf_fg, "400"),
            _ => (st.deep_fg, "400"),
        };

        let centered = node.depth <= 1;
        for (i, line) in node.lines.iter().enumerate() {
            let ty = node.y + py + (i as f32 + 0.5) * line_h;
            if centered {
                let tx = node.x + node.w * 0.5;
                svg.push_str(&format!(
                    r#"<text x="{tx:.1}" y="{ty:.1}" text-anchor="middle" dominant-baseline="central" font-family="{}" font-size="{fs:.1}" font-weight="{weight}" fill="{fill}">{}</text>"#,
                    st.font_family,
                    escape_xml(line)
                ));
            } else {
                let tx = node.x + px;
                svg.push_str(&format!(
                    r#"<text x="{tx:.1}" y="{ty:.1}" dominant-baseline="central" font-family="{}" font-size="{fs:.1}" font-weight="{weight}" fill="{fill}">{}</text>"#,
                    st.font_family,
                    escape_xml(line)
                ));
            }
        }
    }

    for child in &node.children {
        draw_nodes(child, st, svg);
    }
}

fn char_width(c: char, fs: f32) -> f32 {
    if c.is_ascii() {
        if c.is_ascii_uppercase() {
            fs * 0.68
        } else if c == ' ' || c == 'i' || c == 'l' || c == '.' || c == ',' {
            fs * 0.34
        } else {
            fs * 0.56
        }
    } else {
        fs * 1.02
    }
}

fn estimate_width(s: &str, fs: f32) -> f32 {
    s.chars().map(|c| char_width(c, fs)).sum()
}

fn wrap_text(text: &str, fs: f32, max_w: f32) -> Vec<String> {
    if text.is_empty() {
        return vec![String::new()];
    }
    let mut lines = Vec::new();
    let mut cur = String::new();
    let mut cur_w = 0.0f32;

    for ch in text.chars() {
        let cw = char_width(ch, fs);
        if !cur.is_empty() && cur_w + cw > max_w {
            lines.push(cur.trim_end().to_string());
            cur = String::new();
            cur_w = 0.0;
            if ch == ' ' {
                continue;
            }
        }
        cur.push(ch);
        cur_w += cw;
    }
    if !cur.is_empty() {
        lines.push(cur.trim_end().to_string());
    }
    if lines.is_empty() {
        lines.push(String::new());
    }
    lines
}

fn escape_xml(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}
