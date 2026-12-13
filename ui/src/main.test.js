import { describe, expect, it } from "vitest";
import * as ui from "@lib";

describe("application foundation", () => {
  it("exposes the shared UI helpers", () => {
    expect(ui.createElement).toBeTypeOf("function");
    expect(ui.listen).toBeTypeOf("function");
    expect(ui.createCleanupScope).toBeTypeOf("function");
  });
});
