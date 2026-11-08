/**
 * Minimal react-native-fs shim for jsmediatags (uses expo-file-system).
 */
const FileSystem = require("expo-file-system/legacy");

function normalizeUri(path) {
  if (!path || typeof path !== "string") return path;
  if (path.startsWith("file://") || path.startsWith("content://")) {
    return path;
  }
  if (path.startsWith("/")) {
    return `file://${path}`;
  }
  return path;
}

module.exports = {
  stat(path) {
    const uri = normalizeUri(path);
    return FileSystem.getInfoAsync(uri, { size: true }).then((info) => {
      if (!info.exists) {
        throw new Error(`File not found: ${path}`);
      }
      return {
        size: info.size ?? 0,
        isFile: () => true,
        isDirectory: () => false,
      };
    });
  },

  read(path, length, position, options) {
    const uri = normalizeUri(path);
    if (options?.encoding === "base64") {
      return FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
        position,
        length,
      });
    }
    return FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.UTF8,
      position,
      length,
    });
  },
};
