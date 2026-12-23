import type { Request, Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";

import { errorHandler } from "./errorHandler";

function answerTo(error: unknown) {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  errorHandler(error, {} as Request, res as unknown as Response, vi.fn());
  return [res.status.mock.calls[0]?.[0], res.json.mock.calls[0]?.[0]];
}

describe("errorHandler", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps the status of the client errors, with a generic text", () => {
    expect(answerTo(new SyntaxError("JSON"))).toEqual([400, { error: "Requisição inválida." }]);
    expect(answerTo({ status: 413 })).toEqual([413, { error: "Requisição inválida." }]);
    expect(answerTo({ statusCode: 404 })).toEqual([404, { error: "Não encontrado." }]);
  });

  it("logs what is unexpected and never tells the client", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const answer = [500, { error: "Erro interno do servidor." }];
    expect(answerTo(new Error("senha do banco"))).toEqual(answer);
    expect(answerTo({ status: 502 })).toEqual(answer);
    expect(answerTo("texto")).toEqual(answer);
    expect(log).toHaveBeenCalledTimes(3);
  });
});
