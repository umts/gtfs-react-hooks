import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { createElement, useEffect } from "react";

export function fetchResponse(body, status = 200) {
  const bytes = typeof body === "string" ? new TextEncoder().encode(body) : new Uint8Array(body);
  return {
    status,
    arrayBuffer: () => Promise.resolve(bytes.buffer),
  };
}

function Provider({ children, client }) {
  useEffect(() => () => client.clear(), [client]);
  return createElement(QueryClientProvider, { client }, children);
}

export default function renderHookWithQueryClient(render, options = {}) {
  const client = new QueryClient();
  return renderHook((props) => ({ ...render(props) }), {
    ...options,
    wrapper: ({ children }) => createElement(Provider, { client }, children),
  });
}
