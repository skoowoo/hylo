use std::sync::OnceLock;

use typst_kit::fonts::{self, FontStore};

static FONTS: OnceLock<FontStore> = OnceLock::new();

pub fn global_fonts() -> &'static FontStore {
    FONTS.get_or_init(|| {
        let mut store = FontStore::new();
        store.extend(fonts::system());
        store.extend(fonts::embedded());
        store
    })
}
