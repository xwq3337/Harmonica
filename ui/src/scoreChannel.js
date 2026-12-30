// Scope messages to one player and its own previews. Recording indices change
// when a take is saved or removed, so selections travel by identity.
export const songId = song => song.id ?? song.title;

export function scoreChannel(name, { select, library, request }) {
  const channel = new BroadcastChannel(name);
  channel.onmessage = ({ data }) => {
    if (data.type === "select") select(data.id);
    if (data.type === "library") library?.(data);
    if (data.type === "request") request?.();
  };
  if (library) channel.postMessage({ type: "request" });
  return {
    select: song => channel.postMessage({ type: "select", id: songId(song) }),
    publish: (index, takes) => channel.postMessage({ type: "library", index, takes }),
    close: () => channel.close(),
  };
}
