import { Composition } from "remotion";
import { Stories, STORIES_FRAMES } from "./Stories";
import { Reels, REELS_FRAMES } from "./Reels";

// Cada <Composition> é um vídeo. Abra com "npm run studio" para ver e mexer.
export const Root = () => (
  <>
    <Composition id="Stories" component={Stories} durationInFrames={STORIES_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Reels" component={Reels} durationInFrames={REELS_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
