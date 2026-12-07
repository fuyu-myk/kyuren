import { invoke } from "@tauri-apps/api/core";
import { ORB, type Choice, type Model } from "@/avatar/choice";
import { insideTauri } from "@/tauri";

/// The models in ~/.kyuren/avatars, each a folder holding a .pmx.
export function avatarModels(): Promise<Model[]> {
  return insideTauri() ? invoke<Model[]>("avatar_models") : Promise.resolve([]);
}

export function currentPresence(): Promise<Choice> {
  return insideTauri() ? invoke<Choice>("avatar_choice") : Promise.resolve(ORB);
}

/// Refused with the reason when there is no such model.
export function setPresence(presence: Choice["presence"], model: string | null): Promise<Choice> {
  return insideTauri() ? invoke<Choice>("avatar_set", { presence, model }) : Promise.resolve(ORB);
}
