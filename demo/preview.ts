import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

export default (pi: ExtensionAPI): void => {
  pi.on('session_start', (_event, ctx) => {
    ctx.ui.setEditorText('/backup');
  });
};
