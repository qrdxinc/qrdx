// A fake of Adobe Express's document sandbox runtime: remembers what the
// add-on exposed to the panel.

export const exposed: { api: unknown } = { api: undefined };

const addOnSandboxSdk = {
  instance: {
    runtime: {
      exposeApi(api: unknown) {
        exposed.api = api;
      },
    },
  },
};

export default addOnSandboxSdk;
