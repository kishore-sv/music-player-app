const { createRunOncePlugin, withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const PKG = "with-music-media-notification";

function patchFile(filePath, apply) {
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `[${PKG}] Expected file missing (run install first): ${filePath}`,
    );
  }
  const original = fs.readFileSync(filePath, "utf8");
  const next = apply(original);
  if (next === original) {
    console.warn(`[${PKG}] No changes applied to ${path.basename(filePath)} (already patched?)`);
    return;
  }
  fs.writeFileSync(filePath, next);
}

function patchAudioControlsService(contents) {
  if (contents.includes("ACTION_SKIP_TO_NEXT")) {
    return contents;
  }

  let next = contents.replace(
    "import expo.modules.kotlin.AppContext\n",
    "import com.facebook.react.bridge.Arguments\nimport com.facebook.react.modules.core.DeviceEventManagerModule\nimport expo.modules.kotlin.AppContext\n",
  );

  next = next.replace(
    "  override fun onCreate() {\n    super.onCreate()",
    "  override fun onCreate() {\n    super.onCreate()\n    runningInstance = this",
  );

  next = next.replace(
    "  override fun onDestroy() {\n    super.onDestroy()",
    "  override fun onDestroy() {\n    runningInstance = null\n    super.onDestroy()",
  );

  next = next.replace(
    `        ACTION_SEEK_FORWARD -> currentPlayerRef.seekTo(currentPlayerRef.currentPosition + SEEK_INTERVAL_MS)
        ACTION_SEEK_BACKWARD -> currentPlayerRef.seekTo(currentPlayerRef.currentPosition - SEEK_INTERVAL_MS)
      }`,
    `        ACTION_SEEK_FORWARD -> currentPlayerRef.seekTo(currentPlayerRef.currentPosition + SEEK_INTERVAL_MS)
        ACTION_SEEK_BACKWARD -> currentPlayerRef.seekTo(currentPlayerRef.currentPosition - SEEK_INTERVAL_MS)
        ACTION_SKIP_TO_PREVIOUS -> emitRemoteSkipToJs("previous")
        ACTION_SKIP_TO_NEXT -> emitRemoteSkipToJs("next")
      }`,
  );

  const legacyBlockOld = `    if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.S_V2) {
      val compactViewIndices = mutableListOf<Int>()
      var currentIndex = 0

      if (currentOptions?.showSeekBackward == true) {`;

  const legacyBlockNew = `    if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.S_V2) {
      val compactViewIndices = mutableListOf<Int>()
      var currentIndex = 0

      if (currentOptions?.showSeekBackward != true) {
        builder.addAction(
          NotificationCompat.Action(
            androidx.media3.session.R.drawable.media3_icon_skip_back,
            "Previous",
            buildActionPendingIntent(ACTION_SKIP_TO_PREVIOUS)
          )
        )
        compactViewIndices.add(currentIndex)
        currentIndex++
      }

      if (currentOptions?.showSeekBackward == true) {`;

  next = next.replace(legacyBlockOld, legacyBlockNew);

  next = next.replace(
    `      if (currentOptions?.showSeekForward == true) {
        builder.addAction(
          NotificationCompat.Action(
            androidx.media3.session.R.drawable.media3_icon_skip_forward,
            "Seek Forward",
            buildActionPendingIntent(ACTION_SEEK_FORWARD)
          )
        )
        compactViewIndices.add(currentIndex)
      }

      style.setShowActionsInCompactView(*compactViewIndices.toIntArray())`,
    `      if (currentOptions?.showSeekForward == true) {
        builder.addAction(
          NotificationCompat.Action(
            androidx.media3.session.R.drawable.media3_icon_skip_forward,
            "Seek Forward",
            buildActionPendingIntent(ACTION_SEEK_FORWARD)
          )
        )
        compactViewIndices.add(currentIndex)
      } else {
        builder.addAction(
          NotificationCompat.Action(
            androidx.media3.session.R.drawable.media3_icon_skip_forward,
            "Next",
            buildActionPendingIntent(ACTION_SKIP_TO_NEXT)
          )
        )
        compactViewIndices.add(currentIndex)
      }

      style.setShowActionsInCompactView(*compactViewIndices.toIntArray())`,
  );

  const layoutOld = `    // Add seek backward button if enabled
    if (currentOptions?.showSeekBackward == true) {`;

  const layoutNew = `    if (currentOptions?.showSeekBackward != true) {
      mediaButtons.add(
        CommandButton.Builder(CommandButton.ICON_SKIP_TO_PREVIOUS)
          .setDisplayName("Previous")
          .setEnabled(true)
          .setSessionCommand(SessionCommand(ACTION_SKIP_TO_PREVIOUS, Bundle.EMPTY))
          .setSlots(CommandButton.SLOT_BACK)
          .build()
      )
    }

    // Add seek backward button if enabled
    if (currentOptions?.showSeekBackward == true) {`;

  next = next.replace(layoutOld, layoutNew);

  next = next.replace(
    `    // Add seek forward button if enabled
    if (currentOptions?.showSeekForward == true) {
      mediaButtons.add(
        CommandButton.Builder(CommandButton.ICON_SKIP_FORWARD_10)
          .setDisplayName("Seek Forward")
          .setEnabled(true)
          .setSessionCommand(SessionCommand(ACTION_SEEK_FORWARD, Bundle.EMPTY))
          .setSlots(CommandButton.SLOT_FORWARD)
          .build()
      )
    }

    session.setCustomLayout(mediaButtons)`,
    `    // Add seek forward button if enabled
    if (currentOptions?.showSeekForward == true) {
      mediaButtons.add(
        CommandButton.Builder(CommandButton.ICON_SKIP_FORWARD_10)
          .setDisplayName("Seek Forward")
          .setEnabled(true)
          .setSessionCommand(SessionCommand(ACTION_SEEK_FORWARD, Bundle.EMPTY))
          .setSlots(CommandButton.SLOT_FORWARD)
          .build()
      )
    } else {
      mediaButtons.add(
        CommandButton.Builder(CommandButton.ICON_SKIP_TO_NEXT)
          .setDisplayName("Next")
          .setEnabled(true)
          .setSessionCommand(SessionCommand(ACTION_SKIP_TO_NEXT, Bundle.EMPTY))
          .setSlots(CommandButton.SLOT_FORWARD)
          .build()
      )
    }

    session.setCustomLayout(mediaButtons)`,
  );

  next = next.replace(
    `  companion object {
    private const val CHANNEL_ID = "expo_audio_channel"`,
    `  private fun emitRemoteSkipToJs(direction: String) {
    val reactContext = appContext?.reactContext ?: return
    val params = Arguments.createMap()
    params.putString("direction", direction)
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(REMOTE_SKIP_EVENT, params)
  }

  companion object {
    @Volatile
    private var runningInstance: AudioControlsService? = null

    fun emitRemoteSkip(direction: String) {
      runningInstance?.emitRemoteSkipToJs(direction)
    }

    private const val CHANNEL_ID = "expo_audio_channel"`,
  );

  next = next.replace(
    `    const val ACTION_SEEK_FORWARD = "expo.modules.audio.action.SEEK_FORWARD"
    const val ACTION_SEEK_BACKWARD = "expo.modules.audio.action.SEEK_BACKWARD"

    const val SEEK_INTERVAL_MS = 10000L`,
    `    const val ACTION_SEEK_FORWARD = "expo.modules.audio.action.SEEK_FORWARD"
    const val ACTION_SEEK_BACKWARD = "expo.modules.audio.action.SEEK_BACKWARD"
    const val ACTION_SKIP_TO_PREVIOUS = "expo.modules.audio.action.SKIP_TO_PREVIOUS"
    const val ACTION_SKIP_TO_NEXT = "expo.modules.audio.action.SKIP_TO_NEXT"
    const val REMOTE_SKIP_EVENT = "musicPlayerRemoteSkip"

    const val SEEK_INTERVAL_MS = 10000L`,
  );

  return next;
}

function patchAudioMediaSessionCallback(contents) {
  if (contents.includes("ACTION_SKIP_TO_NEXT")) {
    return contents;
  }

  let next = contents.replace(
    `            .add(SessionCommand(AudioControlsService.ACTION_SEEK_BACKWARD, Bundle.EMPTY))
            .add(SessionCommand(AudioControlsService.ACTION_SEEK_FORWARD, Bundle.EMPTY))
            .build()`,
    `            .add(SessionCommand(AudioControlsService.ACTION_SEEK_BACKWARD, Bundle.EMPTY))
            .add(SessionCommand(AudioControlsService.ACTION_SEEK_FORWARD, Bundle.EMPTY))
            .add(SessionCommand(AudioControlsService.ACTION_SKIP_TO_PREVIOUS, Bundle.EMPTY))
            .add(SessionCommand(AudioControlsService.ACTION_SKIP_TO_NEXT, Bundle.EMPTY))
            .build()`,
  );

  next = next.replace(
    `      AudioControlsService.ACTION_SEEK_BACKWARD -> {
        session.player.seekTo(session.player.currentPosition - AudioControlsService.SEEK_INTERVAL_MS)
      }
    }`,
    `      AudioControlsService.ACTION_SEEK_BACKWARD -> {
        session.player.seekTo(session.player.currentPosition - AudioControlsService.SEEK_INTERVAL_MS)
      }
      AudioControlsService.ACTION_SKIP_TO_PREVIOUS -> {
        AudioControlsService.emitRemoteSkip("previous")
      }
      AudioControlsService.ACTION_SKIP_TO_NEXT -> {
        AudioControlsService.emitRemoteSkip("next")
      }
    }`,
  );

  return next;
}

function withMusicMediaNotification(config) {
  return withDangerousMod(config, [
    "android",
    async (cfg) => {
      const root = cfg.modRequest.projectRoot;
      const servicePath = path.join(
        root,
        "node_modules/expo-audio/android/src/main/java/expo/modules/audio/service/AudioControlsService.kt",
      );
      const callbackPath = path.join(
        root,
        "node_modules/expo-audio/android/src/main/java/expo/modules/audio/service/AudioMediaSessionCallback.kt",
      );

      patchFile(servicePath, patchAudioControlsService);
      patchFile(callbackPath, patchAudioMediaSessionCallback);

      return cfg;
    },
  ]);
}

module.exports = createRunOncePlugin(
  withMusicMediaNotification,
  PKG,
  "1.0.0",
);
