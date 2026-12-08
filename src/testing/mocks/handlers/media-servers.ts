import { HttpResponse, http } from 'msw';
import { v4 as uuidv4 } from 'uuid';

import type {
  MediaServerCreate,
  MediaServerDTO,
  MediaServerUpdate,
} from '@/types/api';

import { networkDelay } from '../utils';

const api = (path: string) => `*${path}`;

let mediaServers: MediaServerDTO[] = [];

export const mediaServersHandlers = [
  http.get(api('/media-servers'), async () => {
    await networkDelay();
    return HttpResponse.json(mediaServers);
  }),

  http.get(api('/media-servers/:mediaServerId'), async ({ params }) => {
    await networkDelay();
    const server = mediaServers.find(
      (s) => s.media_server_id === String(params.mediaServerId),
    );
    if (!server) {
      return HttpResponse.json(
        { detail: 'Media server not found' },
        { status: 404 },
      );
    }
    return HttpResponse.json(server);
  }),

  http.post(api('/media-servers'), async ({ request }) => {
    await networkDelay();
    const body = (await request.json()) as MediaServerCreate;
    const now = new Date().toISOString();
    const created: MediaServerDTO = {
      media_server_id: uuidv4(),
      name: body.name,
      type: body.type,
      host: body.host,
      rtsp_port: body.rtsp_port ?? null,
      http_port: body.http_port ?? null,
      webrtc_port: body.webrtc_port ?? null,
      username: body.username ?? null,
      created_at: now,
      updated_at: now,
    };
    mediaServers.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.patch(
    api('/media-servers/:mediaServerId'),
    async ({ params, request }) => {
      await networkDelay();
      const id = String(params.mediaServerId);
      const body = (await request.json()) as MediaServerUpdate;
      const idx = mediaServers.findIndex((s) => s.media_server_id === id);
      if (idx === -1) {
        return HttpResponse.json(
          { detail: 'Media server not found' },
          { status: 404 },
        );
      }
      const existing = mediaServers[idx];
      const updated: MediaServerDTO = {
        ...existing,
        name: body.name ?? existing.name,
        type: body.type ?? existing.type,
        host: body.host ?? existing.host,
        rtsp_port:
          body.rtsp_port !== undefined ? body.rtsp_port : existing.rtsp_port,
        http_port:
          body.http_port !== undefined ? body.http_port : existing.http_port,
        webrtc_port:
          body.webrtc_port !== undefined
            ? body.webrtc_port
            : existing.webrtc_port,
        username:
          body.username !== undefined ? body.username : existing.username,
        updated_at: new Date().toISOString(),
      };
      mediaServers[idx] = updated;
      return HttpResponse.json(updated);
    },
  ),

  http.delete(api('/media-servers/:mediaServerId'), async ({ params }) => {
    await networkDelay();
    const id = String(params.mediaServerId);
    mediaServers = mediaServers.filter((s) => s.media_server_id !== id);
    return new HttpResponse(null, { status: 204 });
  }),
];
