import * as TaskManager from "expo-task-manager";

export const BACKGROUND_AUDIO_TASK = "BACKGROUND_AUDIO_TASK";

TaskManager.defineTask(BACKGROUND_AUDIO_TASK, async () => {
  return undefined;
});
