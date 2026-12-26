export const gunzip=r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
