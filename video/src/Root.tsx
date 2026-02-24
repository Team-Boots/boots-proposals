import { Composition } from "remotion";
import { BootsLaunchVideo } from "./BootsLaunchVideo";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BootsLaunch"
        component={BootsLaunchVideo}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="BootsLaunchSquare"
        component={BootsLaunchVideo}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1080}
      />
    </>
  );
};
