import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { ORB, type Choice, type Model } from "@/avatar/choice";
import { avatarModels, currentPresence, setPresence } from "@/avatars";
import { insideTauri } from "@/tauri";

const ICOSAHEDRON = "";

/// What stands for Kyuren when it is called: the icosahedron, or a model the user put in the
/// avatars folder. Models are the user's own and stay on this Mac.
export function Presence() {
  const [models, setModels] = useState<Model[]>([]);
  const [choice, setChoice] = useState<Choice>(ORB);
  const [trouble, setTrouble] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([avatarModels(), currentPresence()])
      .then(([found, now]) => {
        setModels(found);
        setChoice(now);
      })
      .catch((failure: unknown) => setTrouble(String(failure)));
    if (!insideTauri()) return;
    const stop = listen<Choice>("avatar:choice", (event) => setChoice(event.payload));
    return () => void stop.then((unlisten) => unlisten());
  }, []);

  const choose = async (name: string) => {
    setTrouble(null);
    try {
      setChoice(await setPresence(name === ICOSAHEDRON ? "orb" : "avatar", name === ICOSAHEDRON ? null : name));
    } catch (failure) {
      setTrouble(String(failure));
    }
  };

  const shown = choice.presence === "avatar" && choice.model ? choice.model.name : ICOSAHEDRON;
  return (
    <section className="presence">
      <h3>presence</h3>
      <label className="opens-on">
        <span>when called, Kyuren appears as </span>
        <select value={shown} onChange={(event) => void choose(event.target.value)}>
          <option value={ICOSAHEDRON}>the icosahedron</option>
          {models.map((model) => (
            <option key={model.name} value={model.name}>
              {model.name}
            </option>
          ))}
        </select>
      </label>
      {models.length === 0 ? (
        <p className="hint">To appear as an avatar, put a folder holding a .pmx model and its textures in ~/.kyuren/avatars. It stays on this Mac.</p>
      ) : null}
      {choice.failure ? <p className="error">{choice.model?.name} could not be shown, so the icosahedron stands in: {choice.failure}</p> : null}
      {trouble ? <p className="error">{trouble}</p> : null}
    </section>
  );
}
