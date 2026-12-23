import { Injectable } from "@angular/core";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Same-origin REST adapter; tokens remain in the caller's memory and are never persisted. */
@Injectable({ providedIn: "root" })
export class CellarApi {
  async request<T>(
    path: string,
    method = "GET",
    body?: unknown,
    token?: string,
  ): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers["Authorization"] = "Bearer " + token;
    const response = await fetch("/api" + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new ApiError(
        response.status,
        payload.detail ||
          payload.message ||
          "Request failed (" + response.status + ").",
      );
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  }
}
