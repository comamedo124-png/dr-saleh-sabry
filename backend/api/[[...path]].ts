import type { IncomingMessage, ServerResponse } from 'node:http';
import serverless from 'serverless-http';
import { createApp } from '../src/app.factory';

type HttpHandler = ReturnType<typeof serverless>;
let handlerPromise: Promise<HttpHandler> | undefined;

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  if (!handlerPromise) {
    handlerPromise = createApp()
      .then(async (app) => {
        await app.init();
        return serverless(app.getHttpAdapter().getInstance());
      })
      .catch((error: unknown) => {
        handlerPromise = undefined;
        throw error;
      });
  }

  await (await handlerPromise)(request, response);
}
