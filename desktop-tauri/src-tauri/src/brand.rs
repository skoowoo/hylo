use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LogoVariant {
    Classic,
    #[default]
    #[serde(other)]
    Chromatic,
}

impl LogoVariant {
    pub fn parse(id: &str) -> Result<Self, String> {
        match id {
            "classic" => Ok(Self::Classic),
            "chromatic" => Ok(Self::Chromatic),
            _ => Err("invalid logo".into()),
        }
    }
}

pub fn apply(logo: LogoVariant, save: impl FnOnce() -> Result<(), String>) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        use objc2::{AllocAnyThread, MainThreadMarker};
        use objc2_app_kit::{NSApplication, NSImage};
        use objc2_foundation::NSData;

        let main = MainThreadMarker::new().ok_or("logo must be changed on the main thread")?;
        let bytes: &[u8] = match logo {
            LogoVariant::Classic => include_bytes!("../icons/classic.icns"),
            LogoVariant::Chromatic => include_bytes!("../icons/icon.icns"),
        };
        let image = NSImage::initWithData(NSImage::alloc(), &NSData::with_bytes(bytes))
            .ok_or("invalid logo image")?;
        save()?;
        unsafe { NSApplication::sharedApplication(main).setApplicationIconImage(Some(&image)) };
        Ok(())
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (logo, save);
        Err("logo selection is supported on macOS".into())
    }
}
