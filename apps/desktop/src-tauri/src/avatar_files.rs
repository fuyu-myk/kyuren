use std::borrow::Cow;
use std::path::{Path, PathBuf};

use percent_encoding::percent_decode_str;
use tauri::http::{Request, Response};
use tauri::UriSchemeContext;

/// The avatar's model and its textures, read from the avatars folder and nowhere else.
pub const SCHEME: &str = "kyuren-avatar";

/// The entry in a folder with this name, or, as a model made on Windows names its textures in
/// whatever case, the one whose name differs only in case.
fn child(dir: &Path, name: &str) -> Option<PathBuf> {
    let exact = dir.join(name);
    if exact.exists() {
        return Some(exact);
    }
    std::fs::read_dir(dir)
        .ok()?
        .filter_map(Result::ok)
        .find(|entry| entry.file_name().to_str().is_some_and(|found| found.eq_ignore_ascii_case(name)))
        .map(|entry| entry.path())
}

/// The file a request names under the avatars folder, or none when it names anything outside it,
/// by its parts or by a link that leads elsewhere.
pub fn resolve(root: &Path, path: &str) -> Option<PathBuf> {
    let root = root.canonicalize().ok()?;
    let mut at = root.clone();
    for part in path.split('/').filter(|part| !part.is_empty()) {
        let decoded = percent_decode_str(part).decode_utf8().ok()?;
        // A model made on Windows names its textures' folders with backslashes, which this
        // scheme, unlike the web's own, passes on as they are.
        for name in decoded.split('\\').filter(|name| !name.is_empty()) {
            if name == "." || name == ".." || name.contains(['/', '\0']) {
                return None;
            }
            at = child(&at, name)?;
        }
    }
    let real = at.canonicalize().ok()?;
    (real.starts_with(&root) && real.is_file()).then_some(real)
}

fn kind_of(path: &Path) -> &'static str {
    let ext = path.extension().and_then(|ext| ext.to_str()).unwrap_or_default().to_ascii_lowercase();
    match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "bmp" | "spa" | "sph" => "image/bmp",
        "gif" => "image/gif",
        "webp" => "image/webp",
        _ => "application/octet-stream",
    }
}

fn refused(status: u16) -> Response<Cow<'static, [u8]>> {
    Response::builder()
        .status(status)
        .body(Cow::Borrowed(b"" as &[u8]))
        .unwrap_or_else(|_| Response::new(Cow::Borrowed(b"" as &[u8])))
}

/// Answered only to the avatar's own window: the reader shows pages from the web, which have no
/// business reading what the user put here.
pub fn served(ctx: UriSchemeContext<'_, tauri::Wry>, request: Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    if ctx.webview_label() != crate::avatar::LABEL {
        return refused(403);
    }
    let Some(file) = resolve(&crate::avatar::avatars_dir(), request.uri().path()) else { return refused(404) };
    match std::fs::read(&file) {
        Ok(bytes) => Response::builder()
            .status(200)
            .header("Content-Type", kind_of(&file))
            // The page's own origin is not this scheme's, and a texture drawn by WebGL must be
            // allowed across them or it is refused.
            .header("Access-Control-Allow-Origin", "*")
            .body(Cow::Owned(bytes))
            .unwrap_or_else(|_| refused(500)),
        Err(_) => refused(404),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn root(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("kyuren-avatar-files-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join("avatars/Leia/textures")).expect("a folder for the test");
        std::fs::write(dir.join("avatars/Leia/model.pmx"), b"pmx").expect("model");
        std::fs::write(dir.join("avatars/Leia/textures/Face.png"), b"png").expect("texture");
        std::fs::write(dir.join("secret.txt"), b"secret").expect("a file outside");
        dir
    }

    #[test]
    fn a_models_files_are_found_by_their_path_its_spaces_and_its_textures_case() {
        let dir = root("found");
        let avatars = dir.join("avatars");
        std::fs::create_dir_all(avatars.join("Leia - Fortunaster")).expect("spaced folder");
        std::fs::write(avatars.join("Leia - Fortunaster/莱亚.pmx"), b"pmx").expect("named model");
        assert!(resolve(&avatars, "/Leia/model.pmx").is_some());
        assert!(resolve(&avatars, "/Leia/TEXTURES/face.PNG").is_some(), "a texture named in another case");
        assert!(resolve(&avatars, "/Leia/textures%5CFace.png").is_some(), "a texture named as on Windows");
        assert!(resolve(&avatars, "/Leia%20-%20Fortunaster/%E8%8E%B1%E4%BA%9A.pmx").is_some());
        assert!(resolve(&avatars, "/Leia/missing.png").is_none());
        assert!(resolve(&avatars, "/Leia/textures").is_none(), "a folder is not a file");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn nothing_outside_the_avatars_folder_is_reached_by_parts_or_by_links() {
        let dir = root("outside");
        let avatars = dir.join("avatars");
        assert!(resolve(&avatars, "/../secret.txt").is_none());
        assert!(resolve(&avatars, "/Leia/%2e%2e/%2e%2e/secret.txt").is_none());
        assert!(resolve(&avatars, "/Leia/..%2F..%2Fsecret.txt").is_none());
        assert!(resolve(&avatars, "/Leia/..%5C..%5Csecret.txt").is_none());
        assert!(resolve(&avatars, "/Leia/textures%5C..%5C..%5C..%5Csecret.txt").is_none());
        std::os::unix::fs::symlink(dir.join("secret.txt"), avatars.join("Leia/link.png")).expect("a link out");
        assert!(resolve(&avatars, "/Leia/link.png").is_none(), "a link that leads out of the folder");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_texture_is_sent_as_the_image_it_is() {
        assert_eq!(kind_of(Path::new("a/Face.PNG")), "image/png");
        assert_eq!(kind_of(Path::new("a/spa.sph")), "image/bmp");
        assert_eq!(kind_of(Path::new("a/model.pmx")), "application/octet-stream");
    }
}
