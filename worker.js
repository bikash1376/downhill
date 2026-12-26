// Runs only when no game file matches. The route is /game* so shared links with ?tracking work; any other page
// caught by it (such as /games) belongs to the main site and is passed straight through.
export default {async fetch(req, env) {
  const u = new URL(req.url), ours = u.pathname === '/game' || u.pathname.startsWith('/game/')
  return !ours && u.hostname === 'useiota.space' ? fetch(req) : env.ASSETS.fetch(req)
}}
