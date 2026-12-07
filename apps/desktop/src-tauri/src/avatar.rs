use std::error::Error;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use objc2_app_kit::NSScreen;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};
use tauri_nspanel::{tauri_panel, CollectionBehavior, ManagerExt, StyleMask, WebviewWindowExt};

tauri_panel! {
    panel!(AvatarPanel {
        config: {
            can_become_key_window: false,
            can_become_main_window: false,
            is_floating_panel: true
        }
    })
}

pub const LABEL: &str = "avatar";

/// One above the island, so what she holds of it is seen in front of it.
const LEVEL: i64 = 24 + 4;

const ORB: &str = "orb";
const AVATAR: &str = "avatar";

/// What stands for Kyuren, as set: the icosahedron unless an avatar was chosen.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct Avatar {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub presence: Option<String>,
    /// The folder under the avatars folder whose model is used.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,
}

/// A model the user put in the avatars folder: the folder it is in and its file there.
#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct Model {
    pub name: String,
    pub file: String,
}

/// What stands for Kyuren now, the model when it is an avatar, and why it could not be shown when
/// it could not, in which case the icosahedron stands in for it.
#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct Choice {
    pub presence: &'static str,
    pub model: Option<Model>,
    pub failure: Option<String>,
}

/// The model that failed to show, by name, and why.
static FAILED: Mutex<Option<(String, String)>> = Mutex::new(None);

/// Enough of a reason to act on; the rest is the renderer's own detail.
const REASON: usize = 300;

pub fn avatars_dir() -> PathBuf {
    crate::settings::kyuren_home().join("avatars")
}

fn is_model(path: &Path) -> bool {
    path.is_file() && path.extension().and_then(|ext| ext.to_str()).is_some_and(|ext| ext.eq_ignore_ascii_case("pmx"))
}

/// Each folder in the avatars folder with a model at its top, by name. Only the top is looked at,
/// so the copies an editor saves into folders beside it are not taken for the model.
pub fn models_in(dir: &Path) -> Vec<Model> {
    let Ok(entries) = std::fs::read_dir(dir) else { return Vec::new() };
    let mut found: Vec<Model> = entries
        .filter_map(Result::ok)
        // A folder that is a link to somewhere else is passed over: its files would be refused.
        .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_dir()))
        .filter_map(|entry| {
            let name = entry.file_name().to_str()?.to_string();
            if name.starts_with('.') {
                return None;
            }
            let mut files: Vec<String> = std::fs::read_dir(entry.path())
                .ok()?
                .filter_map(Result::ok)
                .filter(|file| is_model(&file.path()))
                .filter_map(|file| file.file_name().to_str().map(str::to_string))
                .collect();
            files.sort();
            files.into_iter().next().map(|file| Model { name, file })
        })
        .collect();
    found.sort_by(|a, b| a.name.cmp(&b.name));
    found
}

/// An avatar only when one was chosen and there is a model for it; the model named, or the first
/// there is when the one named has gone.
pub fn choice_from(set: &Avatar, models: &[Model]) -> Choice {
    let orb = Choice { presence: ORB, model: None, failure: None };
    if set.presence.as_deref() != Some(AVATAR) {
        return orb;
    }
    let named = set.model.as_deref().and_then(|name| models.iter().find(|one| one.name == name));
    match named.or_else(|| models.first()) {
        Some(model) => Choice { presence: AVATAR, model: Some(model.clone()), failure: None },
        None => orb,
    }
}

fn current() -> Choice {
    let choice = choice_from(&crate::settings::read_settings().avatar, &models_in(&avatars_dir()));
    let failed = FAILED.lock().ok().and_then(|held| held.clone());
    match (&choice.model, failed) {
        (Some(model), Some((name, reason))) if model.name == name => Choice { failure: Some(reason), ..choice },
        _ => choice,
    }
}

fn tell(app: &AppHandle, choice: &Choice) {
    if let Err(failure) = app.emit("avatar:choice", choice) {
        eprintln!("kyuren avatar: {failure}");
    }
}

#[tauri::command]
pub fn avatar_choice() -> Choice {
    current()
}

#[tauri::command]
pub fn avatar_models() -> Vec<Model> {
    models_in(&avatars_dir())
}

/// Chosen in settings and told to every window, so the island and the avatar change together.
#[tauri::command]
pub fn avatar_set(app: AppHandle, presence: String, model: Option<String>) -> Result<Choice, String> {
    if presence != ORB && presence != AVATAR {
        return Err(format!("{presence} is neither the orb nor an avatar"));
    }
    let models = models_in(&avatars_dir());
    if presence == AVATAR {
        if models.is_empty() {
            return Err("there is no model yet: put a folder holding a .pmx model in ~/.kyuren/avatars".into());
        }
        if let Some(name) = model.as_deref() {
            if !models.iter().any(|one| one.name == name) {
                return Err(format!("there is no model called {name} in ~/.kyuren/avatars"));
            }
        }
    }
    crate::settings::update_settings(|settings| settings.avatar = Avatar { presence: Some(presence), model })?;
    if let Ok(mut held) = FAILED.lock() {
        *held = None;
    }
    let choice = current();
    tell(&app, &choice);
    Ok(choice)
}

/// Whether a failure told of the named model is the current one's: a load still finishing when
/// another model was chosen says nothing about the new one.
fn blames(choice: &Choice, model: &str) -> bool {
    choice.model.as_ref().is_some_and(|current| current.name == model)
}

/// Said by the avatar's window when her model would not load or draw, so the icosahedron stands in
/// and settings can say why.
#[tauri::command]
pub fn avatar_failed(app: AppHandle, model: String, reason: String) {
    if !blames(&current(), &model) {
        return;
    }
    let reason: String = reason.chars().take(REASON).collect();
    eprintln!("kyuren avatar: {model} failed: {reason}");
    if let Ok(mut held) = FAILED.lock() {
        *held = Some((model, reason));
    }
    tell(&app, &current());
}

/// The part of the screen clear of the menu bar and the Dock, in the panel's own points from its
/// top left: where she rests.
#[derive(Serialize, Clone, Copy, Debug, Default, PartialEq)]
pub struct Clear {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

static CLEAR: Mutex<Clear> = Mutex::new(Clear { x: 0.0, y: 0.0, width: 0.0, height: 0.0 });

/// macOS measures both from the bottom left of the whole desktop.
pub fn clear_of(frame: (f64, f64, f64, f64), visible: (f64, f64, f64, f64)) -> Clear {
    let (x, y, _, height) = frame;
    let (vx, vy, vwidth, vheight) = visible;
    Clear { x: vx - x, y: (y + height) - (vy + vheight), width: vwidth, height: vheight }
}

/// The left edge of the island's panel in this one's points: the island's shape is told from there.
static ISLAND_LEFT: Mutex<f64> = Mutex::new(0.0);

/// A shape on the island's panel, in this panel's points; none while the island is not shown.
#[derive(Serialize, Clone, Copy, Debug, PartialEq)]
pub struct Shape {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

/// Both panels' tops are the screen's.
pub fn shifted(island_left: f64, x: f64, y: f64, width: f64, height: f64) -> Option<Shape> {
    (width > 0.0 && height > 0.0).then_some(Shape { x: island_left + x, y, width, height })
}

/// Told to her window as the island grows and folds, so she holds onto its edge as she pulls it.
pub fn island_moved(app: &AppHandle, x: f64, y: f64, width: f64, height: f64) {
    let left = ISLAND_LEFT.lock().map(|held| *held).unwrap_or_default();
    let Some(shape) = shifted(left, x, y, width, height) else { return };
    if let Err(failure) = app.emit_to(LABEL, "avatar:island", shape) {
        eprintln!("kyuren avatar: {failure}");
    }
}

/// Said by her window as she gets hold of the island: it waits in a peek until she pulls it open.
#[tauri::command]
pub fn avatar_pull(app: AppHandle) {
    if let Err(failure) = app.emit_to(crate::island::LABEL, "island:pulled", ()) {
        eprintln!("kyuren avatar: {failure}");
    }
}

/// The whole of the screen the island is on, so she can be anywhere on it; nothing on it catches
/// a click. The island's panel is somewhere along its top.
pub fn place(app: &AppHandle, screen: &NSScreen, island_left: f64) {
    if let Ok(mut held) = ISLAND_LEFT.lock() {
        *held = island_left;
    }
    let Ok(panel) = app.get_webview_panel(LABEL) else { return };
    let frame = screen.frame();
    panel.as_panel().setFrame_display(frame, true);
    let visible = screen.visibleFrame();
    let clear = clear_of(
        (frame.origin.x, frame.origin.y, frame.size.width, frame.size.height),
        (visible.origin.x, visible.origin.y, visible.size.width, visible.size.height),
    );
    if let Ok(mut held) = CLEAR.lock() {
        *held = clear;
    }
    if let Err(failure) = app.emit_to(LABEL, "avatar:screen", clear) {
        eprintln!("kyuren avatar: {failure}");
    }
}

#[tauri::command]
pub fn avatar_screen() -> Clear {
    CLEAR.lock().map(|held| *held).unwrap_or_default()
}

pub fn install(app: &AppHandle) -> Result<(), Box<dyn Error>> {
    let window = app.get_webview_window(LABEL).ok_or("the avatar window is not declared")?;
    let panel = window.to_panel::<AvatarPanel>()?;
    panel.set_level(LEVEL);
    panel.set_style_mask(StyleMask::empty().nonactivating_panel().into());
    panel.set_collection_behavior(
        CollectionBehavior::new()
            .can_join_all_spaces()
            .stationary()
            .full_screen_auxiliary()
            .ignores_cycle()
            .into(),
    );
    panel.set_has_shadow(false);
    panel.set_ignores_mouse_events(true);
    // Ordered on screen once and kept there, as the island is, nothing drawn until she is shown.
    panel.show();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("kyuren-avatars-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("a folder for the test");
        dir
    }

    fn model(name: &str, file: &str) -> Model {
        Model { name: name.into(), file: file.into() }
    }

    #[test]
    fn a_model_is_a_folder_with_a_pmx_at_its_top_and_nothing_else_counts() {
        let dir = folder("found");
        std::fs::create_dir_all(dir.join("Leia/textures")).expect("model folder");
        std::fs::create_dir_all(dir.join("Leia/AotuSave")).expect("autosave folder");
        std::fs::write(dir.join("Leia/model.PMX"), b"pmx").expect("model");
        std::fs::write(dir.join("Leia/AotuSave/model.autosave.pmx"), b"pmx").expect("autosave");
        std::fs::create_dir_all(dir.join("Empty")).expect("empty folder");
        std::fs::create_dir_all(dir.join(".hidden")).expect("hidden folder");
        std::fs::write(dir.join(".hidden/model.pmx"), b"pmx").expect("hidden model");
        std::fs::write(dir.join("loose.pmx"), b"pmx").expect("loose model");
        assert_eq!(models_in(&dir), vec![model("Leia", "model.PMX")]);
        assert!(models_in(&dir.join("missing")).is_empty());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn where_she_rests_is_measured_from_the_top_left_clear_of_the_menu_bar_and_the_dock() {
        let clear = clear_of((0.0, 0.0, 1512.0, 982.0), (0.0, 70.0, 1512.0, 875.0));
        assert_eq!(clear, Clear { x: 0.0, y: 37.0, width: 1512.0, height: 875.0 });
        let right = clear_of((1512.0, -200.0, 1920.0, 1080.0), (1512.0, -200.0, 1920.0, 1055.0));
        assert_eq!(right, Clear { x: 0.0, y: 25.0, width: 1920.0, height: 1055.0 });
    }

    #[test]
    fn the_orb_stands_unless_an_avatar_was_chosen_and_there_is_one() {
        let models = vec![model("A", "a.pmx"), model("B", "b.pmx")];
        let set = |presence: Option<&str>, name: Option<&str>| Avatar { presence: presence.map(Into::into), model: name.map(Into::into) };
        assert_eq!(choice_from(&set(None, None), &models).presence, ORB);
        assert_eq!(choice_from(&set(Some(ORB), Some("B")), &models), Choice { presence: ORB, model: None, failure: None });
        assert_eq!(choice_from(&set(Some(AVATAR), Some("B")), &models).model, Some(model("B", "b.pmx")));
        assert_eq!(choice_from(&set(Some(AVATAR), Some("gone")), &models).model, Some(model("A", "a.pmx")));
        assert_eq!(choice_from(&set(Some(AVATAR), None), &[]), Choice { presence: ORB, model: None, failure: None });
    }

    #[test]
    fn a_failure_is_put_down_only_to_the_model_that_failed() {
        let leia = Choice { presence: AVATAR, model: Some(model("Leia", "leia.pmx")), failure: None };
        assert!(blames(&leia, "Leia"));
        assert!(!blames(&leia, "Other"), "a load of a model chosen before");
        assert!(!blames(&Choice { presence: ORB, model: None, failure: None }, "Leia"));
    }

    #[test]
    fn the_islands_shape_is_told_from_her_panels_top_left_and_not_at_all_while_hidden() {
        assert_eq!(shifted(316.0, 248.0, 0.0, 384.0, 38.0), Some(Shape { x: 564.0, y: 0.0, width: 384.0, height: 38.0 }));
        assert_eq!(shifted(316.0, 0.0, 0.0, 0.0, 0.0), None);
    }
}
