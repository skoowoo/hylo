use std::collections::HashMap;
use std::sync::OnceLock;

use typst::diag::{FileError, FileResult};
use typst::foundations::{Bytes, Datetime, Duration};
use typst::syntax::{FileId, RootedPath, VirtualPath, VirtualRoot};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Library, LibraryExt, World};

use super::fonts::global_fonts;

static LIBRARY: OnceLock<LazyHash<Library>> = OnceLock::new();

fn global_library() -> &'static LazyHash<Library> {
    LIBRARY.get_or_init(|| LazyHash::new(Library::default()))
}

fn project_file_id(path: &str) -> Option<FileId> {
    let vpath = VirtualPath::new(path.trim_start_matches('/')).ok()?;
    Some(RootedPath::new(VirtualRoot::Project, vpath).intern())
}

pub struct HyloWorld {
    main: Source,
    files: HashMap<FileId, Bytes>,
    now: Option<Datetime>,
}

use typst::syntax::Source;

impl HyloWorld {
    pub fn new(source: String, binary_files: HashMap<String, Vec<u8>>) -> Self {
        let main_id = project_file_id("main.typ").expect("valid main.typ path");
        let main = Source::new(main_id, source);

        let mut files = HashMap::with_capacity(binary_files.len());
        for (path, data) in binary_files {
            if let Some(id) = project_file_id(&path) {
                files.insert(id, Bytes::new(data));
            }
        }

        Self {
            main,
            files,
            now: current_utc_date(),
        }
    }
}

impl World for HyloWorld {
    fn library(&self) -> &LazyHash<Library> {
        global_library()
    }

    fn book(&self) -> &LazyHash<FontBook> {
        global_fonts().book()
    }

    fn main(&self) -> FileId {
        self.main.id()
    }

    fn source(&self, id: FileId) -> FileResult<Source> {
        if id == self.main.id() {
            Ok(self.main.clone())
        } else {
            Err(FileError::NotFound(id.vpath().get_without_slash().into()))
        }
    }

    fn file(&self, id: FileId) -> FileResult<Bytes> {
        self.files
            .get(&id)
            .cloned()
            .ok_or_else(|| FileError::NotFound(id.vpath().get_without_slash().into()))
    }

    fn font(&self, index: usize) -> Option<Font> {
        global_fonts().font(index)
    }

    fn today(&self, _offset: Option<Duration>) -> Option<Datetime> {
        self.now
    }
}

fn current_utc_date() -> Option<Datetime> {
    use std::time::{SystemTime, UNIX_EPOCH};
    let secs = SystemTime::now().duration_since(UNIX_EPOCH).ok()?.as_secs();
    let days = (secs / 86_400) as i64;
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u8;
    let m = (if mp < 10 { mp + 3 } else { mp - 9 }) as u8;
    let year = (if m <= 2 { y + 1 } else { y }) as i32;
    Datetime::from_ymd(year, m, d)
}
