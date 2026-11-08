declare module "jsmediatags/build2/jsmediatags.js" {
  export const read: (
    uri: string,
    handlers: {
      onSuccess: (result: { tags: Record<string, unknown> }) => void;
      onFailure: (error: unknown) => void;
    },
  ) => void;
}
