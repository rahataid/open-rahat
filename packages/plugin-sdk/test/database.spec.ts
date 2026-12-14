import type * as Sdk from "../src/database";

// A plugin built outside the workspace can bring its own copy of the SDK.
describe("PluginDatabase", () => {
  it("is the same injection token in every copy of the SDK", () => {
    const load = () => {
      let token: unknown;
      jest.isolateModules(() => {
        token = jest.requireActual<typeof Sdk>("../src/database").PluginDatabase;
      });
      return token;
    };
    expect(load()).toBe(load());
  });
});
