import { describe, expect, it } from "vitest";

import { formatSettlementTickets } from "./settlement";

describe("formatSettlementTickets", () => {
  it("keeps the distribution order and includes single tickets", () => {
    expect(formatSettlementTickets([
      { username: "조재희", tickets: 4 },
      { username: "김민수", tickets: 2 },
      { username: "이서준", tickets: 1 },
    ])).toBe("조재희*4, 김민수*2, 이서준*1");
  });

  it("returns an empty string when there are no holders", () => {
    expect(formatSettlementTickets([])).toBe("");
  });
});
