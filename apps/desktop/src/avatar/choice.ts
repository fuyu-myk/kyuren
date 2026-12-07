import { command } from "@/island/channels";

/// A model the user put in the avatars folder: the folder it is in and its file there.
export type Model = { name: string; file: string };

/// What stands for Kyuren: the icosahedron, or an avatar and its model, with why she could not be
/// shown when she could not.
export type Choice = { presence: "orb" | "avatar"; model: Model | null; failure: string | null };

export const ORB: Choice = { presence: "orb", model: null, failure: null };

/// Whether the icosahedron is shown: it stands in for an avatar that could not be drawn.
export function orbShown(choice: Choice): boolean {
  return choice.presence === "orb" || choice.failure !== null;
}

/// The model to draw, unless the icosahedron stands for Kyuren or stands in for her.
export function modelToDraw(choice: Choice): Model | null {
  return orbShown(choice) ? null : choice.model;
}

export async function avatarChoice(): Promise<Choice> {
  return (await command<Choice>("avatar_choice")) ?? ORB;
}

/// Served from the avatars folder by the app's own scheme, each part encoded on its own so a name
/// with spaces or in any script arrives whole.
export function modelUrl(model: Model): string {
  return `kyuren-avatar://localhost/${encodeURIComponent(model.name)}/${encodeURIComponent(model.file)}`;
}
