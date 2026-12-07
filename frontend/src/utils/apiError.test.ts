import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { apiErrorMessage } from "./apiError.ts";

/** An axios error carrying the given HTTP response, like a failed httpClient call. */
function axiosErrorWith(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() };
  const response = {
    status,
    data,
    statusText: "",
    headers: {},
    config,
  } as AxiosResponse;
  return new AxiosError(
    "Request failed",
    "ERR_BAD_REQUEST",
    config,
    null,
    response,
  );
}

describe("apiErrorMessage", () => {
  it("joins the messages of a ValidationProblem", () => {
    const error = axiosErrorWith(400, {
      errors: {
        PasswordRequiresDigit: ["Needs a digit."],
        PasswordRequiresUpper: ["Needs an uppercase letter."],
      },
    });
    expect(apiErrorMessage(error, "fallback")).toBe(
      "Needs a digit. Needs an uppercase letter.",
    );
  });

  it('uses a plain-text body (e.g. BadRequest("..."))', () => {
    expect(
      apiErrorMessage(axiosErrorWith(400, "Already queued."), "fallback"),
    ).toBe("Already queued.");
  });

  it("uses ProblemDetails.detail when there are no field errors", () => {
    expect(
      apiErrorMessage(
        axiosErrorWith(500, { detail: "Something broke." }),
        "fallback",
      ),
    ).toBe("Something broke.");
  });

  it("never shows an HTML error page", () => {
    expect(
      apiErrorMessage(
        axiosErrorWith(502, "<html>Bad Gateway</html>"),
        "fallback",
      ),
    ).toBe("fallback");
  });

  it("has a message for 409 Conflict", () => {
    expect(apiErrorMessage(axiosErrorWith(409, {}), "fallback")).toBe(
      "That action is already in progress.",
    );
  });

  it("falls back for errors that are not HTTP responses", () => {
    expect(apiErrorMessage(new Error("network down"), "fallback")).toBe(
      "fallback",
    );
  });
});
