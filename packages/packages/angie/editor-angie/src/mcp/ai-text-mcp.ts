import { getMCPByDomain } from '@elementor/editor-mcp';

import { initUploadMediaTool } from './tools/upload-media/tool';
import { initV3CodeControlTool } from './tools/v3-code-control/tool';
import { initV3KitSiteIdentityTool } from './tools/v3-kit-site-identity/tool';
import { initV3MediaControlTool } from './tools/v3-media-control/tool';
import { initV3MotionEffectsTool } from './tools/v3-motion-effects/tool';
import { initV3TextControlTool } from './tools/v3-text-control/tool';
import { initV3WidgetSnapshotTool } from './tools/v3-widget-snapshot/tool';

const AI_TEXT_MCP_INSTRUCTIONS =
	'Tools for Elementor AI text, code, V3 media, V3 kit site identity, V3 motion effect controls, and V3 widget snapshots (to rebuild a classic widget as an atomic one) in the editor.';

export const initAiTextMcp = (): void => {
	const reg = getMCPByDomain( 'ai', { instructions: AI_TEXT_MCP_INSTRUCTIONS } );
	initV3CodeControlTool( reg );
	initV3KitSiteIdentityTool( reg );
	initV3MediaControlTool( reg );
	initV3MotionEffectsTool( reg );
	initUploadMediaTool( reg );
	initV3TextControlTool( reg );
	initV3WidgetSnapshotTool( reg );
};
