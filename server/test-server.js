import { assertTestConfiguration, startTestApi } from './test-support.js';

const port = Number(process.env.PORT || 3001);
assertTestConfiguration();
const { server } = await startTestApi(port);

function stop(signal) {
  server.kill(signal);
}
process.once('SIGINT', () => stop('SIGINT'));
process.once('SIGTERM', () => stop('SIGTERM'));
server.once('exit', (code) => { process.exitCode = code ?? 0; });
