import { describe, expect, it } from "vitest";
import { SessionDuplicateIndex } from "./session";

describe("SessionDuplicateIndex", () => {
  it("counts matching comments across batches without recounting rescans", () => {
    const index = new SessionDuplicateIndex();
    const text = "This is a long repeated comment that passes the minimum text floor.";
    expect(index.observe("one", text)).toBeNull();
    expect(index.observe("one", text)).toBeNull();
    expect(index.observe("two", text)?.count).toBe(2);
    expect(index.observe("two", text)?.count).toBe(2);
    expect(index.observe("three", text)?.strength).toBe("moderate");
  });

  it("moves a reused comment ID to its new fingerprint", () => {
    const index = new SessionDuplicateIndex();
    const one = "This is the first sufficiently long repeated comment.";
    const two = "This is the second sufficiently long repeated comment.";
    index.observe("a", one);
    index.observe("b", one);
    expect(index.observe("b", two)).toBeNull();
    expect(index.observe("c", one)?.count).toBe(2);
  });

  it("does not track short phrases or overlong comments", () => {
    const index = new SessionDuplicateIndex();
    expect(index.observe("a", "First")).toBeNull();
    expect(index.observe("b", "First")).toBeNull();
    expect(index.observe("c", "x".repeat(2_001))).toBeNull();
  });

  it("bounds retained comment IDs", () => {
    const index = new SessionDuplicateIndex(2);
    index.observe("a", "A sufficiently long repeated phrase for test one.");
    index.observe("b", "A sufficiently long repeated phrase for test one.");
    index.observe("c", "A sufficiently long repeated phrase for test two.");
    expect(index.observe("d", "A sufficiently long repeated phrase for test two.")?.count).toBe(2);
  });

  it("does not merge identical text with different external link hosts", () => {
    const index = new SessionDuplicateIndex();
    const text = "A sufficiently long comment containing the exact same wording and a link.";
    expect(index.observe("one", text, "first.example")).toBeNull();
    expect(index.observe("two", text, "second.example")).toBeNull();
    expect(index.observe("three", text, "first.example")?.count).toBe(2);
  });

  it("clears session state", () => {
    const index = new SessionDuplicateIndex();
    const text = "A sufficiently long repeated phrase for test one.";
    index.observe("a", text);
    index.observe("b", text);
    index.clear();
    expect(index.observe("c", text)).toBeNull();
  });
});
