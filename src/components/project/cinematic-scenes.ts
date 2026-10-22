export type CinematicScene = {
  src: string;
  title: string;
  category: string;
};

/** Keep the cover first, then visit distinct spaces from this residence only. */
export function selectCinematicScenes(
  cover: string,
  name: string,
  photos: CinematicScene[],
): CinematicScene[] {
  const scenes = [{ src: cover, title: name, category: "Architecture" }];
  for (const category of ["Amenities", "Rooms", "Views"]) {
    const photo = photos.find((item) => item.category === category && !scenes.some((scene) => scene.src === item.src));
    if (photo) scenes.push(photo);
  }
  for (const photo of photos) {
    if (scenes.length >= 4) break;
    if (photo.category !== "Architecture" && !scenes.some((scene) => scene.src === photo.src)) scenes.push(photo);
  }
  return scenes;
}
